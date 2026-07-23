// Banda horizontal infinita (Fase 19, estilo ApeChain). No es una sección
// del flujo principal (CLAUDE.md §4, ver el comentario original de este
// stub): se anida como remate dentro de Curiosidades (Trivia.jsx), justo
// antes del Footer.
import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { PLANETS } from '../../data/planets'
import './InfiniteBand.css'

// Velocidad constante del loop, independiente del ancho de pantalla: la
// duration del tween se recalcula a partir del ancho real medido (ver
// buildTween), no es un valor fijo.
const PIXELS_PER_SECOND = 70
const HOVER_DURATION = 0.3
const CONTAINER_SLOW_SCALE = 0.3

export function InfiniteBand() {
  const trackRef = useRef(null)
  const tweenRef = useRef(null)
  const hoverLayerRefs = useRef({})
  const dotRefs = useRef({})

  // Loop infinito real: el track contiene DOS copias idénticas del set de
  // 8 planetas seguidas; animar xPercent de 0 a -50 desplaza exactamente
  // una copia completa, así que cuando el loop reinicia (repeat: -1) la
  // copia 2 ya está exactamente donde estaba la copia 1 -> sin salto
  // visible. xPercent (no translateX en px) porque es relativo al ancho
  // propio del track, así que -50% siempre es "media vuelta" sin importar
  // cuánto mida en píxeles.
  useEffect(() => {
    const buildTween = () => {
      const track = trackRef.current
      if (!track) return
      tweenRef.current?.kill()
      const halfWidth = track.scrollWidth / 2
      const duration = halfWidth / PIXELS_PER_SECOND
      gsap.set(track, { xPercent: 0 })
      tweenRef.current = gsap.to(track, {
        xPercent: -50,
        duration,
        ease: 'none',
        repeat: -1,
      })
    }

    buildTween()
    window.addEventListener('resize', buildTween)
    return () => {
      window.removeEventListener('resize', buildTween)
      tweenRef.current?.kill()
    }
  }, [])

  // Estado inicial de las capas de color-hover: escondidas debajo (mismo
  // criterio que el morph de Carousel3D/SunMoon, fijado explícito por
  // gsap.set en vez de confiar en el transform de CSS).
  useEffect(() => {
    Object.values(hoverLayerRefs.current).forEach((el) => {
      if (el) gsap.set(el, { yPercent: 100 })
    })
  }, [])

  // Hover general del contenedor: ralentiza (timeScale), nunca pausa del
  // todo -el ticker se sigue sintiendo "vivo" mientras se lee un nombre-.
  const handleContainerEnter = () => tweenRef.current?.timeScale(CONTAINER_SLOW_SCALE)
  const handleContainerLeave = () => tweenRef.current?.timeScale(1)

  // Hover de un nombre puntual: máscara de color (capa hover sube y
  // reemplaza a la base) + su propia miniatura circular crece, mismo
  // evento.
  const handleNameEnter = (key) => {
    gsap.to(hoverLayerRefs.current[key], { yPercent: 0, duration: HOVER_DURATION, ease: 'power3.out' })
    gsap.to(dotRefs.current[key], { scale: 1.15, duration: HOVER_DURATION, ease: 'power3.out' })
  }

  const handleNameLeave = (key) => {
    gsap.to(hoverLayerRefs.current[key], { yPercent: 100, duration: HOVER_DURATION, ease: 'power3.out' })
    gsap.to(dotRefs.current[key], { scale: 1, duration: HOVER_DURATION, ease: 'power3.out' })
  }

  return (
    <div className="infinite-band" onMouseEnter={handleContainerEnter} onMouseLeave={handleContainerLeave}>
      <div className="infinite-band-track" ref={trackRef}>
        {[0, 1].map((copy) => (
          <div className="infinite-band-set" key={copy} aria-hidden={copy === 1}>
            {PLANETS.map((planet) => {
              const key = `${copy}-${planet.id}`
              return (
                <div className="infinite-band-item" key={key}>
                  <span
                    className="infinite-band-name"
                    onMouseEnter={() => handleNameEnter(key)}
                    onMouseLeave={() => handleNameLeave(key)}
                  >
                    <span className="infinite-band-name-layer infinite-band-name-base">{planet.name.toUpperCase()}</span>
                    <span
                      className="infinite-band-name-layer infinite-band-name-hover"
                      ref={(el) => (hoverLayerRefs.current[key] = el)}
                      style={{ color: planet.colorPrimary }}
                    >
                      {planet.name.toUpperCase()}
                    </span>
                  </span>
                  <span
                    className="infinite-band-dot"
                    ref={(el) => (dotRefs.current[key] = el)}
                    style={{ background: planet.colorPrimary, boxShadow: `0 0 12px ${planet.colorGlow}` }}
                  />
                  <span className="infinite-band-separator">•</span>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
