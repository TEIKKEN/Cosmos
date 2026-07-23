// Fase 34: monta a los hijos recién cuando están por entrar en viewport
// (IntersectionObserver, rootMargin generoso) en vez de al montar la app
// entera. Pensado específicamente para las escenas con un <Canvas> de R3F
// que corre un loop de render CONTINUO (useFrame) mientras esté montado,
// visible o no -SolarSystem, SunMoon, Footer (ver App.jsx): las 3 arrancaban
// su WebGL context + rAF loop desde el primer render de la app, aunque
// estuvieran a miles de px fuera de pantalla. Un Lighthouse mobile
// (throttled) sobre el estado previo a esta fase midió Total Blocking Time
// de 1.8s en la carga inicial -varias escenas 3D compitiendo por el hilo
// principal a la vez, ninguna todavía visible para el usuario-.
//
// React.lazy() (ver App.jsx) YA saca el código de estas escenas del bundle
// principal, pero JSX incondicional dentro de <Suspense> dispara el
// import() -y por lo tanto el montaje- desde el primer render, no recién al
// acercarse en el scroll: es una mejora de bundle-splitting, no de timing de
// montaje. Este componente sí resuelve el timing: mientras no dispara el
// observer, ni siquiera se llama a la función del componente hijo -sin
// hooks, sin Canvas, sin textura, sin loop de render-.
//
// Nunca se desmonta una vez montado: rootMargin ya garantiza que el montaje
// ocurre ANTES de que la sección sea visible, con margen de sobra sobre el
// propio ScrollTrigger interno de cada escena (start: 'top 80%', once:true)
// -así que esto nunca le pisa el timing a esa animación de entrada, que
// sigue disparando normalmente una vez montada la escena real-.
import { useEffect, useRef, useState } from 'react'

const DEFAULT_ROOT_MARGIN = '600px 0px'

export function DeferredMount({ children, id, rootMargin = DEFAULT_ROOT_MARGIN, minHeight = '100vh' }) {
  const [shouldMount, setShouldMount] = useState(false)
  const sentinelRef = useRef(null)

  useEffect(() => {
    if (shouldMount) return undefined
    const el = sentinelRef.current
    // Sin soporte de IntersectionObserver (muy improbable, pero sin costo
    // evitarlo): monta directo en vez de dejar la sección vacía para
    // siempre.
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldMount(true)
      return undefined
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldMount(true)
          observer.disconnect()
        }
      },
      { rootMargin },
    )
    observer.observe(el)

    return () => observer.disconnect()
  }, [shouldMount, rootMargin])

  if (shouldMount) return children

  // min-height calca el de la sección real (todas usan 100vh, ver sus CSS)
  // para que el alto de página no salte cuando el montaje real la
  // reemplaza. `id`: mismo motivo que en SectionFallback.jsx -Nav.jsx salta
  // a secciones vía getElementById, así que el placeholder necesita cargar
  // el id de la sección real mientras todavía no montó.
  return <div ref={sentinelRef} id={id} style={{ minHeight }} aria-hidden="true" />
}
