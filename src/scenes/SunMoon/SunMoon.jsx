// Sección Sol y Luna (Fase 17): layout tipo Hero (esfera 3D protagonista +
// panel de info al lado), pero independiente del carrusel/PLANETS -toggle
// propio de 2 valores, sin Zustand (CLAUDE.md §8 solo exige store global
// para el planeta activo, no para cada estado local de una sección).
//
// Primera esfera con textura real del proyecto (map vía useTexture, drei):
// el resto de esferas (Carrusel, PlanetInfo, SolarSystem) siguen siendo
// placeholders de color sólido -CLAUDE.md §9- a la espera de esa fase para
// TODOS los planetas; acá solo aplica a Sol/Luna porque sus texturas ya
// llegaron adelantadas (sun.jpg/moon.jpg en src/assets/textures/).
import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useAudioStore } from '../../theme/useAudioStore'
import { useDeviceStore } from '../../theme/useDeviceStore'
import { SUN_MOON } from '../../data/celestialExtras'
import { TRANSITION_DURATION, TRANSITION_EASE } from '../../theme/ThemeProvider'
import {
  SPHERE_RADIUS,
  SPHERE_SEGMENTS,
  SPHERE_SEGMENTS_LOW,
  CAMERA_POSITION,
  OUT_X,
  EXIT_SCALE,
  EXIT_ROTATION_Y,
  TL_DURATION,
  TL_DURATION_LOW,
  TL_EASE,
  MORPH_RATIO,
  IDLE_ROTATION_SPEED,
  SUN_SCALE_MOBILE,
  SUN_SCALE_DESKTOP,
  SUN_MOON_DESKTOP_BREAKPOINT,
  SUNMOON_THEMES,
  SUNMOON_CSS_VARS,
} from './sunMoonLayout'
import './SunMoon.css'

gsap.registerPlugin(ScrollTrigger)

const SUN = SUN_MOON.find((body) => body.id === 'sun')
const MOON = SUN_MOON.find((body) => body.id === 'moon')

// Fase 47: el scale "activo" del Sol (Fase 32) ya no es un valor único fijo
// -depende del breakpoint (ver sunMoonLayout.js)-, así que FULL_SCALE pasa a
// calcularse dentro del componente a partir del estado `sunScale`, en vez de
// vivir como constante de módulo.
function getSunScale() {
  if (typeof window === 'undefined') return SUN_SCALE_MOBILE
  return window.innerWidth > SUN_MOON_DESKTOP_BREAKPOINT ? SUN_SCALE_DESKTOP : SUN_SCALE_MOBILE
}

// Fase 27: CAMERA_POSITION/FOV se calibraron para el aspect ratio ancho del
// layout de escritorio (panel de esfera + info lado a lado, sunMoonLayout.js
// Fase 17). A ≤860px .sun-moon-canvas-wrapper apila y queda casi cuadrado o
// más alto que ancho (aspect < 1): con un FOV fijo (vertical) el frustum
// horizontal se angosta junto con el aspect, y la esfera -que entraba con
// margen en desktop- queda recortada a los costados. En vez de tocar
// SPHERE_RADIUS/CAMERA_POSITION (compartidos con el resto de la Fase 17:
// posición de salida OUT_X, escala EXIT_SCALE...), se aleja la cámara en Z
// SOLO cuando el aspect real del canvas lo exige, recalculado cada frame vía
// useThree -Canvas ya redimensiona su propio tamaño en cada resize, así que
// no hace falta un listener de resize aparte-.
const SUN_MOON_FOV_DEG = 45
const SUN_MOON_FIT_MARGIN = 1.15
// Fase 32 (corregido tras revisión visual): margen MÁS AJUSTADO que el de la
// Luna a propósito -si el Sol usara el mismo margen (1.15), esta misma
// función lo compensaría alejando la cámara casi en la misma proporción en
// que crece SUN_SCALE, y el aumento de escala terminaría sin verse en
// pantalla (el cociente radio/z que determina el tamaño EN PANTALLA queda
// atado solo al margen, no al radio real, en cuanto el "fit" se vuelve la
// restricción activa, caso que ya ocurre siempre que el Sol está activo)-.
// PERO un margen por debajo de 1 (0.92 en el primer intento) hace que la
// esfera exceda a propósito el frustum vertical: el canvas/contenedor miden
// exactamente lo que deben (confirmado con getBoundingClientRect, no es un
// bug de tamaño de contenedor ni de resize del Canvas), lo que se recorta es
// la esfera CONTRA el borde recto del frustum -arriba y abajo, nunca a los
// lados, porque en aspect ratios anchos la restricción de encuadre es solo
// vertical-, y a esa distancia de cámara tan corta el corte se ve como un
// borde recto de cuadrado en vez de curva de círculo. Nunca por debajo de 1.
const SUN_FIT_MARGIN = 1.05

// Fase 39: bug encontrado durante la depuración -confirmado con Playwright,
// capturando un frame a mitad de la transición Sol->Luna- de que esta
// función leía `activeBody` (un booleano de React que la timeline flipea de
// golpe en t=0 vía tl.call, antes de que el tween de escala arranque) en vez
// del tamaño REAL y actual de cada esfera. Eso hacía que la cámara saltara
// en seco a la distancia requerida por el cuerpo ENTRANTE apenas empezaba la
// transición, mientras el cuerpo SALIENTE (con su escala vieja, todavía
// grande si era el Sol) seguía ocupando su tamaño casi completo en pantalla
// -de ahí el "algo se acerca de golpe" en Sol->Luna (la cámara salta a la
// distancia mucho más corta que le alcanza a la Luna, mientras el Sol -recién
// empezando a achicarse- todavía ocupa casi todo el cuadro) y la esfera del
// Sol cortada contra el frustum en ese mismo instante (capturado en pantalla:
// bordes planos arriba/abajo, no un círculo). Luna->Sol no mostraba el
// problema porque ahí la cámara se aleja de golpe -mucho menos perceptible
// que un acercamiento brusco, y no corta nada por estar alejándose-.
//
// Corrección: en vez de un valor discreto por `activeBody`, se toma el
// MÁXIMO de la distancia requerida por AMBOS cuerpos, calculada a partir de
// su escala real (`mesh.scale.x`, que GSAP ya anima continuamente en la
// misma timeline) en cada frame -nunca un booleano-. Así la cámara sigue
// exactamente el tamaño visual real de lo que hay en pantalla en todo
// momento: al inicio de Sol->Luna el Sol sigue grande, así que la distancia
// requerida por el Sol todavía domina el máximo y la cámara NO salta más
// cerca hasta que el Sol de verdad se haya achicado lo suficiente. Mismos
// SUN_FIT_MARGIN/SUN_MOON_FIT_MARGIN de antes, sin tocar sus valores.
// Función plana aparte (no una closure anidada dentro de useFrame que además
// lee refs recibidas por props): recibe `camera` como argumento en vez de
// cerrarlo desde afuera, para que el mutado quede aislado en una función que
// solo depende de sus parámetros -el linter (react-hooks/immutability) trata
// distinto un valor de hook mutado a través de un parámetro que uno mutado
// dentro de una closure que también lee otros refs, y solo la segunda forma
// disparaba un error adicional de "may indirectly reassign" sobre todo el
// callback (además del ya preexistente y aceptado, específico de esta misma
// línea desde la Fase 27).
function applyCameraFit(camera, size, sunScale, moonScale) {
  const sunRequiredRadius = SPHERE_RADIUS * sunScale * SUN_FIT_MARGIN
  const moonRequiredRadius = SPHERE_RADIUS * moonScale * SUN_MOON_FIT_MARGIN
  const effectiveRequiredRadius = Math.max(sunRequiredRadius, moonRequiredRadius)

  const aspect = size.width / size.height
  const halfVerticalExtent = Math.tan((SUN_MOON_FOV_DEG * Math.PI) / 360)
  const requiredZ =
    aspect >= 1
      ? effectiveRequiredRadius / halfVerticalExtent
      : effectiveRequiredRadius / (halfVerticalExtent * aspect)
  const nextZ = Math.max(CAMERA_POSITION[2], requiredZ)
  if (camera.position.z !== nextZ) {
    camera.position.z = nextZ
    camera.updateProjectionMatrix()
  }
}

function CameraFit({ sunMeshRef, moonMeshRef }) {
  const { camera, size } = useThree()
  useFrame(() => {
    const sunScale = sunMeshRef.current?.scale.x ?? getSunScale()
    const moonScale = moonMeshRef.current?.scale.x ?? 1
    applyCameraFit(camera, size, sunScale, moonScale)
  })
  return null
}

const FIELD_EXTRACTORS = {
  name: (body) => body.name,
  type: (body) => body.type,
  distance: (body) => body.distanceFromEarth,
  fact: (body) => body.funFact,
}

const STAT_EXTRACTORS = [
  (body) => body.temperature,
  (body) => body.diameter,
  (body) => body.rotationPeriod,
]

// Fase 50 (Android viejo): en gama baja, textura 512px en vez de 2K
// (menos que decodificar/subir a la GPU) y `meshBasicMaterial` en vez de
// `meshStandardMaterial` -sin PBR, la GPU no recalcula lighting por
// fragmento en cada cuadro para estas 2 esferas, el costo dominante medido
// del render en reposo bajo throttling-. El Sol pierde su `emissiveMap`/
// `emissiveIntensity` en este camino (meshBasicMaterial no tiene emissive),
// así que el look "sobreexpuesto" de la Fase 32 se apoya solo en el halo CSS
// `.sun-moon-flare` -ya existía como capa independiente, sigue funcionando
// igual sin el emissive 3D-. Menos segmentos de esfera (SPHERE_SEGMENTS_LOW)
// recorta a la vez vértices y fragmentos a sombrear, imperceptible a este
// tamaño en pantalla.
function Sphere({ meshRef, body, isSun, isLowEnd }) {
  const texture = useTexture(isLowEnd ? body.textureLow : body.texture)
  const segments = isLowEnd ? SPHERE_SEGMENTS_LOW : SPHERE_SEGMENTS

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[SPHERE_RADIUS, segments, segments]} />
      {isLowEnd ? (
        <meshBasicMaterial map={texture} toneMapped={false} transparent />
      ) : isSun ? (
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={5.5}
          toneMapped={false}
          transparent
        />
      ) : (
        <meshStandardMaterial map={texture} roughness={0.9} transparent />
      )}
    </mesh>
  )
}

// Idle: ambos cuerpos giran despacio y sin parar (CLAUDE.md §2, "nunca
// estático") salvo mientras la timeline de toggle los está animando -si no,
// pelearía cada frame contra el tween de rotation.y de la Fase 17-.
function IdleSpin({ meshRef, isTransitioningRef }) {
  useFrame((_, delta) => {
    if (isTransitioningRef.current || !meshRef.current) return
    meshRef.current.rotation.y += IDLE_ROTATION_SPEED * delta
  })
  return null
}

// Posiciones iniciales de las esferas (Sol al centro, Luna estacionada a la
// derecha): tiene que vivir DENTRO de <Canvas>, no en un useEffect del
// componente padre -R3F asigna los refs de mesh durante su propio commit,
// que corre después del efecto del padre; leerlos desde afuera en el mismo
// tick del montaje da null-.
// Fase 47: lee el breakpoint directo con `getSunScale()` en vez de recibir
// el scale como prop -este efecto solo debe correr UNA VEZ al montar
// (posiciones/escalas iniciales), igual que antes de esta fase; un resize
// posterior que cruce el breakpoint lo corrige el efecto dedicado en
// SunMoon() (ver `useEffect` de `isDesktop` más abajo), no este.
function SceneInit({ sunMeshRef, moonMeshRef }) {
  useEffect(() => {
    const sunScale = getSunScale()
    gsap.set(sunMeshRef.current.position, { x: 0 })
    gsap.set(sunMeshRef.current.scale, { x: sunScale, y: sunScale, z: sunScale })
    gsap.set(sunMeshRef.current.material, { opacity: 1 })

    gsap.set(moonMeshRef.current.position, { x: OUT_X })
    gsap.set(moonMeshRef.current.scale, { x: EXIT_SCALE, y: EXIT_SCALE, z: EXIT_SCALE })
    gsap.set(moonMeshRef.current.material, { opacity: 0 })
  }, [sunMeshRef, moonMeshRef])

  return null
}

function MorphField({ field, initialBody, layerRefSetter, className }) {
  return (
    <div className={`sunmoon-morph ${className}`}>
      <span className="sunmoon-morph-layer" ref={layerRefSetter(field, 0)}>
        {FIELD_EXTRACTORS[field](initialBody)}
      </span>
      <span className="sunmoon-morph-layer" ref={layerRefSetter(field, 1)} aria-hidden="true" />
    </div>
  )
}

export function SunMoon() {
  const sectionRef = useRef(null)
  const sunMeshRef = useRef(null)
  const moonMeshRef = useRef(null)
  const statRefs = useRef([])
  const isTransitioningRef = useRef(false)
  const bleedTopRef = useRef(null)
  const bleedBottomRef = useRef(null)

  const fieldRefs = useRef({
    name: { layers: [null, null], front: 'A' },
    type: { layers: [null, null], front: 'A' },
    distance: { layers: [null, null], front: 'A' },
    fact: { layers: [null, null], front: 'A' },
  })

  const setFieldLayerRef = (field, index) => (el) => {
    fieldRefs.current[field].layers[index] = el
  }

  const [activeBody, setActiveBody] = useState('sun')
  const activeData = activeBody === 'sun' ? SUN : MOON

  // Fase 50 (Android viejo): única lectura de la señal de gama baja para
  // toda la sección -alimenta material/textura/segmentos de esfera (Sphere,
  // más abajo), duración de la transición, y si el crossfade de color local
  // se anima o se aplica de una sola vez (ver el useEffect de paleta más
  // abajo). isLowEndDevice se calcula una única vez a nivel de módulo
  // (useDeviceStore.js), nunca cambia durante la sesión.
  const isLowEndDevice = useDeviceStore((state) => state.isLowEndDevice)
  const transitionDuration = isLowEndDevice ? TL_DURATION_LOW : TL_DURATION

  // Fase 49: loop de audio Sol/Luna, gateado a si la sección está
  // efectivamente en viewport -a diferencia del ambiente espacial (global,
  // suena en todo el sitio mientras isMuted sea false), este es un efecto
  // LOCAL de esta sección, mismo criterio que su paleta de color local (más
  // abajo, "no toca document.documentElement").
  const [isInView, setIsInView] = useState(false)
  const isAudioMuted = useAudioStore((state) => state.isMuted)
  const crossfadeToBody = useAudioStore((state) => state.crossfadeToBody)
  const stopBodyLoop = useAudioStore((state) => state.stopBodyLoop)

  // Fase 50: mismo patrón que Hero.jsx (Fase 42) -DeferredMount (Fase 34)
  // solo gatea el MONTAJE inicial y nunca desmonta, así que sin esto el
  // <Canvas> de Sol/Luna (2 esferas + CameraFit, ambos con `useFrame`
  // continuo) seguiría renderizando para siempre una vez montado, aunque el
  // usuario haya vuelto a scrollear lejos hacia arriba. Deliberadamente
  // SEPARADO del `isInView` de audio de arriba (Fase 49, umbral 80%/20% de
  // ScrollTrigger, afinado para que el loop de sonido solo suene con la
  // sección realmente en pantalla) -acá interesa lo opuesto, un margen bien
  // generoso (600px, igual que Hero) para apagar recién bastante DESPUÉS de
  // salir de pantalla, nunca justo en el borde-: cada señal sirve a un
  // criterio distinto, no tiene sentido compartir una sola.
  //
  // Fase 50: el hallazgo real de esta fase, medido con Playwright bajo
  // throttling de CPU -no asumido-: con secciones de 100vh de alto y este
  // mismo margen de 600px replicado en SolarSystem.jsx, el rango de scroll
  // en el que AMBOS <Canvas> (Sistema Solar y esta sección) quedan
  // `isNearViewport=true` a la vez mide más de un viewport completo -y cubre
  // justo el tramo en el que el usuario ve y togglea Sol/Luna-. Con 2
  // WebGL contexts renderizando en simultáneo bajo throttling 6x, el toggle
  // Sol->Luna midió 50.6ms de frame promedio (243ms de pico); en el mismo
  // punto de scroll pero con SolarSystem ya fuera de su ventana de 600px, el
  // mismo toggle midió 32-34ms promedio (150ms de pico) -una mejora real de
  // ~35% solo por no competir con la otra escena-. En gama baja se acorta a
  // 150px (todavía deja margen de precarga real, pero ya no se solapa con la
  // sección vecina completa) -en desktop/gama alta el margen generoso de
  // 600px queda intacto, es lo que ya se había afinado en la Fase 42/50.
  const [isNearViewport, setIsNearViewport] = useState(true)
  useEffect(() => {
    const section = sectionRef.current
    if (!section) return undefined
    const margin = isLowEndDevice ? '150px 0px 150px 0px' : '600px 0px 600px 0px'
    const observer = new IntersectionObserver(([entry]) => setIsNearViewport(entry.isIntersecting), {
      rootMargin: margin,
    })
    observer.observe(section)
    return () => observer.disconnect()
  }, [isLowEndDevice])

  // Posiciones iniciales de las capas de texto: fijadas una sola vez, mismo
  // criterio que el mount effect del caption del carrusel (Fase 10).
  useEffect(() => {
    Object.values(fieldRefs.current).forEach(({ layers }) => {
      gsap.set(layers[0], { yPercent: 0, autoAlpha: 1 })
      gsap.set(layers[1], { yPercent: 100, autoAlpha: 0 })
    })
  }, [])

  // Entrada por scroll (fade), mismo criterio que las secciones vecinas: un
  // ScrollTrigger que revela una sola vez al entrar en viewport (Comparator,
  // Fase 15), no un salto seco entre secciones (CLAUDE.md §2).
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        sectionRef.current,
        { opacity: 0, y: 40 },
        {
          opacity: 1,
          y: 0,
          duration: 1,
          ease: 'power2.out',
          scrollTrigger: { trigger: sectionRef.current, start: 'top 80%', once: true },
        },
      )
    }, sectionRef)
    return () => ctx.revert()
  }, [])

  // Fase 49: entra/sale de viewport -umbral generoso (80%/20%, no pin) solo
  // para saber si el loop de audio debe sonar en absoluto; la animación
  // visual de entrada de arriba ya tiene su propio trigger (`once: true`),
  // independiente de este.
  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top 80%',
      end: 'bottom 20%',
      onEnter: () => setIsInView(true),
      onEnterBack: () => setIsInView(true),
      onLeave: () => setIsInView(false),
      onLeaveBack: () => setIsInView(false),
    })
    return () => trigger.kill()
  }, [])

  // Fase 49: único punto que dispara el crossfade Sol/Luna -reacciona a
  // `activeBody` (cambia en `toggleBody` vía `tl.call` a t=0, mismo momento
  // en que arranca la timeline visual), a si la sección está en viewport y a
  // `isMuted`. Deliberadamente NO se llama a `crossfadeToBody` a mano desde
  // `toggleBody` -eso duplicaría la llamada con esta reacción a `activeBody`
  // y competiría por el mismo fade-. Misma duración que la timeline visual
  // (`transitionDuration`, Fase 50: más corta en gama baja) para que color y
  // audio transicionen parejo en cualquier dispositivo.
  useEffect(() => {
    if (isInView && !isAudioMuted) {
      crossfadeToBody(activeBody, transitionDuration * 1000)
    } else {
      stopBodyLoop()
    }
  }, [isInView, isAudioMuted, activeBody, crossfadeToBody, stopBodyLoop, transitionDuration])

  // Fase 24: color-bleed ligado al scroll. SunMoon es la ÚNICA sección con un
  // choque de color real -- --sunmoon-bg/glow son hardcodeados (sunMoonLayout.js),
  // desacoplados de var(--color-bg) que comparten SolarSystem/Trivia a los
  // lados-. En vez de que el cambio ocurra recién con la sección 100% en
  // viewport, dos franjas independientes de var(--color-bg) (el color del
  // vecino) se desvanecen con scrub mientras se atraviesa cada borde, así el
  // color "sangra" gradualmente en vez de cortar. Completamente aparte del
  // tween de --sunmoon-bg de más abajo (ese solo corre en el toggle Sol/Luna,
  // nunca con el scroll) para no pelear con él.
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        bleedTopRef.current,
        { opacity: 1 },
        { opacity: 0, ease: 'none', scrollTrigger: { trigger: sectionRef.current, start: 'top 85%', end: 'top 15%', scrub: true } },
      )
      gsap.fromTo(
        bleedBottomRef.current,
        { opacity: 0 },
        { opacity: 1, ease: 'none', scrollTrigger: { trigger: sectionRef.current, start: 'bottom 85%', end: 'bottom 15%', scrub: true } },
      )
    }, sectionRef)
    return () => ctx.revert()
  }, [])

  // Paleta LOCAL de la sección (Fase 17): mismo patrón de ThemeProvider
  // -proxy object + gsap.to + onUpdate-, pero el target es el propio
  // section ref, nunca document.documentElement. Disparado por el cambio de
  // activeBody (que la timeline de toggleBody setea a t=0 vía tl.call),
  // igual que el ThemeProvider global queda solapado con la timeline del
  // carrusel en vez de encadenado después de ella (comentario Fase 13 en
  // Carousel3D.jsx).
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return undefined
    const theme = SUNMOON_THEMES[activeBody]

    // Fase 50 (Android viejo): en gama baja este tween se salta por
    // completo -no una duración más corta, directamente instantáneo-. Medido
    // con Playwright: el onUpdate de acá corre `el.style.setProperty` en
    // CADA cuadro del toggle, forzando un recálculo de estilo sobre toda la
    // sección en simultáneo con las ~20 propiedades 3D/DOM que ya mueve la
    // timeline visual (toggleBody, más abajo) -uno de los aportes medidos al
    // costo por cuadro de la transición-. El color sigue cambiando en el
    // toggle, solo que de golpe en vez de interpolado; con todo lo demás ya
    // reducido (materiales, texturas, geometría, duración), esto es lo único
    // de este efecto que se podía quitar sin perder la transición en sí.
    if (isLowEndDevice) {
      SUNMOON_CSS_VARS.forEach(([cssVar, key]) => el.style.setProperty(cssVar, theme[key]))
      return undefined
    }

    const proxy = {}
    SUNMOON_CSS_VARS.forEach(([cssVar, key]) => {
      proxy[key] = getComputedStyle(el).getPropertyValue(cssVar).trim() || theme[key]
    })

    const tween = gsap.to(proxy, {
      ...SUNMOON_CSS_VARS.reduce((target, [, key]) => {
        target[key] = theme[key]
        return target
      }, {}),
      duration: TRANSITION_DURATION,
      ease: TRANSITION_EASE,
      onUpdate: () => {
        SUNMOON_CSS_VARS.forEach(([cssVar, key]) => el.style.setProperty(cssVar, proxy[key]))
      },
    })

    return () => tween.kill()
  }, [activeBody, isLowEndDevice])

  // Fase 47: corrige en vivo el scale del Sol si el usuario redimensiona la
  // ventana CRUZANDO el breakpoint mientras el Sol ya está mostrándose en
  // reposo (sin toggle de por medio, que ya resuelve el valor correcto por
  // su cuenta vía `getSunScale()` en `toggleBody`). `matchMedia` en vez de
  // un listener de `resize` -se dispara solo al cruzar el breakpoint, no en
  // cada píxel de redimensión-. Nunca corre mientras hay una transición en
  // curso (`isTransitioningRef`): la propia timeline de esa transición ya
  // deja el scale final correcto al terminar, y pisarlo a mitad de camino
  // rompería la animación en curso.
  useEffect(() => {
    const mql = window.matchMedia(`(min-width: ${SUN_MOON_DESKTOP_BREAKPOINT + 1}px)`)
    const handleBreakpointChange = () => {
      if (isTransitioningRef.current || activeBody !== 'sun' || !sunMeshRef.current) return
      const scale = getSunScale()
      gsap.set(sunMeshRef.current.scale, { x: scale, y: scale, z: scale })
    }
    mql.addEventListener('change', handleBreakpointChange)
    return () => mql.removeEventListener('change', handleBreakpointChange)
  }, [activeBody])

  const toggleBody = (next) => {
    if (next === activeBody || isTransitioningRef.current) return
    isTransitioningRef.current = true

    const outgoingRef = activeBody === 'sun' ? sunMeshRef : moonMeshRef
    const incomingRef = next === 'sun' ? sunMeshRef : moonMeshRef
    const nextData = next === 'sun' ? SUN : MOON

    // Fase 32: EXIT_SCALE sigue siendo el ratio de siempre, pero ahora
    // relativo al scale ACTIVO de cada cuerpo (FULL_SCALE) en vez de 1 fijo
    // -así el Sol exit-ea/entra proporcional a su propio tamaño, y la Luna
    // (FULL_SCALE.moon === 1) da exactamente los mismos números que antes.
    // Fase 47: FULL_SCALE.sun se resuelve con `getSunScale()` en cada
    // llamada -nunca una constante de módulo-, así que siempre usa el valor
    // correcto para el ancho de pantalla ACTUAL, sin importar si cambió
    // desde el último toggle.
    const fullScale = { sun: getSunScale(), moon: 1 }
    const outgoingFullScale = fullScale[activeBody]
    const incomingFullScale = fullScale[next]
    const outgoingExitScale = outgoingFullScale * EXIT_SCALE

    // Fase 50: `transitionDuration` (TL_DURATION_LOW en gama baja) reemplaza
    // la constante fija -menos cuadros que sostener durante el toggle, ver
    // sunMoonLayout.js-. `morphDuration` mantiene la misma proporción
    // (MORPH_RATIO) que antes tenía MORPH_DURATION respecto a TL_DURATION.
    const morphDuration = transitionDuration * MORPH_RATIO

    const tl = gsap.timeline({
      defaults: { duration: transitionDuration, ease: TL_EASE },
      onComplete: () => {
        Object.values(fieldRefs.current).forEach((state) => {
          state.front = state.front === 'A' ? 'B' : 'A'
        })
        isTransitioningRef.current = false
      },
    })

    tl.call(() => setActiveBody(next), null, 0)

    // Cuerpo saliente: se aleja hacia -X, se achica y rota levemente
    // mientras se desvanece.
    tl.to(outgoingRef.current.position, { x: -OUT_X }, 0)
    tl.to(outgoingRef.current.scale, { x: outgoingExitScale, y: outgoingExitScale, z: outgoingExitScale }, '<')
    tl.to(outgoingRef.current.rotation, { y: `+=${EXIT_ROTATION_Y}` }, '<')
    tl.to(outgoingRef.current.material, { opacity: 0 }, '<')

    // Cuerpo entrante: secuencia inversa, llega desde +X (el lado opuesto).
    tl.to(incomingRef.current.position, { x: 0 }, '<')
    tl.to(incomingRef.current.scale, { x: incomingFullScale, y: incomingFullScale, z: incomingFullScale }, '<')
    tl.to(incomingRef.current.rotation, { y: `-=${EXIT_ROTATION_Y}` }, '<')
    tl.to(incomingRef.current.material, { opacity: 1 }, '<')

    // Morph de texto (mismo patrón que Carousel3D, Fase 10): loop genérico
    // sobre los 4 campos en vez de repetir el bloque 4 veces a mano. Anclado
    // a t=0 explícito -no "<"-: encadenar con "<" contra el bloque de
    // arriba lo dejaría pegado al último tween de las esferas en vez de
    // correr en paralelo con TODO el bloque desde el inicio.
    Object.entries(fieldRefs.current).forEach(([field, state], i) => {
      const frontIsA = state.front === 'A'
      const frontLayer = frontIsA ? state.layers[0] : state.layers[1]
      const backLayer = frontIsA ? state.layers[1] : state.layers[0]
      if (backLayer) backLayer.textContent = FIELD_EXTRACTORS[field](nextData)
      gsap.set(frontLayer, { yPercent: 0, autoAlpha: 1 })
      gsap.set(backLayer, { yPercent: 100, autoAlpha: 1 })
      tl.to(frontLayer, { yPercent: -100, autoAlpha: 0, duration: morphDuration }, i === 0 ? 0 : '<')
      tl.to(backLayer, { yPercent: 0, autoAlpha: 1, duration: morphDuration }, '<')
    })

    // Chips secundarios (temperatura/diámetro/rotación): cross-fade simple,
    // texto cambiado a mitad de camino mientras están invisibles -mismo
    // criterio que el boxShadow "discreto a mitad de camino" del carrusel-.
    // También anclado a t=0 explícito, por la misma razón que el morph.
    const statFadeOut = morphDuration * 0.4
    tl.to(statRefs.current, { opacity: 0, duration: statFadeOut }, 0)
    tl.call(
      () => {
        statRefs.current.forEach((el, i) => {
          if (el) el.textContent = STAT_EXTRACTORS[i](nextData)
        })
      },
      null,
      statFadeOut,
    )
    tl.to(statRefs.current, { opacity: 1, duration: statFadeOut }, statFadeOut + 0.02)

    // Deja al saliente pre-posicionado a +X (ya invisible) para su próxima
    // entrada: con solo 2 cuerpos alternando, siempre entra desde la
    // derecha y sale por la izquierda, nunca hace falta lógica de lado
    // "según dirección". Posición absoluta explícita (transitionDuration, el
    // final del bloque de esferas) para no quedar enganchado a mitad del "<"
    // de ningún otro bloque.
    tl.set(outgoingRef.current.position, { x: OUT_X }, transitionDuration)
  }

  return (
    <section className="sun-moon" id="sun-moon" ref={sectionRef} data-active-body={activeBody}>
      <div className="sun-moon-bleed sun-moon-bleed-top" ref={bleedTopRef} aria-hidden="true" />
      <div className="sun-moon-bleed sun-moon-bleed-bottom" ref={bleedBottomRef} aria-hidden="true" />
      <div className="sun-moon-canvas-wrapper">
        {/* Fase 32: halo CSS detrás del canvas -mismo patrón que el
            .carousel-focus-glow del Carrusel 3D-, no un postprocessing pass
            nuevo (@react-three/postprocessing no está instalado y CLAUDE.md
            §5/6 fija el stack de dependencias). Solo se hace visible con el
            Sol activo (ver SunMoon.css), así que la Luna queda sin ningún
            cambio visual. */}
        <div className="sun-moon-flare" aria-hidden="true" />
        <Canvas
          camera={{ position: CAMERA_POSITION, fov: SUN_MOON_FOV_DEG }}
          frameloop={isNearViewport ? 'always' : 'never'}
        >
          <ambientLight intensity={0.25} />
          <pointLight position={[3, 2, 4]} intensity={45} color="#DCE6FF" />
          <Sphere meshRef={sunMeshRef} body={SUN} isSun isLowEnd={isLowEndDevice} />
          <Sphere meshRef={moonMeshRef} body={MOON} isSun={false} isLowEnd={isLowEndDevice} />
          <IdleSpin meshRef={sunMeshRef} isTransitioningRef={isTransitioningRef} />
          <IdleSpin meshRef={moonMeshRef} isTransitioningRef={isTransitioningRef} />
          <SceneInit sunMeshRef={sunMeshRef} moonMeshRef={moonMeshRef} />
          <CameraFit sunMeshRef={sunMeshRef} moonMeshRef={moonMeshRef} />
        </Canvas>
      </div>

      <div className="sun-moon-info">
        <div className="sun-moon-toggle" role="tablist" aria-label="Elegir Sol o Luna">
          <button
            type="button"
            role="tab"
            className={`sun-moon-toggle-btn${activeBody === 'sun' ? ' is-active' : ''}`}
            aria-selected={activeBody === 'sun'}
            onClick={() => toggleBody('sun')}
            data-cursor="hover"
          >
            Sol
          </button>
          <button
            type="button"
            role="tab"
            className={`sun-moon-toggle-btn${activeBody === 'moon' ? ' is-active' : ''}`}
            aria-selected={activeBody === 'moon'}
            onClick={() => toggleBody('moon')}
            data-cursor="hover"
          >
            Luna
          </button>
        </div>

        <MorphField field="type" initialBody={activeData} layerRefSetter={setFieldLayerRef} className="sunmoon-eyebrow" />
        <MorphField field="name" initialBody={activeData} layerRefSetter={setFieldLayerRef} className="sunmoon-name" />
        <MorphField field="distance" initialBody={activeData} layerRefSetter={setFieldLayerRef} className="sunmoon-distance" />

        <div className="sunmoon-stats">
          <div className="sunmoon-stat">
            <span className="sunmoon-stat-label">Temperatura</span>
            <span className="sunmoon-stat-value" ref={(el) => (statRefs.current[0] = el)}>
              {STAT_EXTRACTORS[0](activeData)}
            </span>
          </div>
          <div className="sunmoon-stat">
            <span className="sunmoon-stat-label">Diámetro</span>
            <span className="sunmoon-stat-value" ref={(el) => (statRefs.current[1] = el)}>
              {STAT_EXTRACTORS[1](activeData)}
            </span>
          </div>
          <div className="sunmoon-stat">
            <span className="sunmoon-stat-label">Período de rotación</span>
            <span className="sunmoon-stat-value" ref={(el) => (statRefs.current[2] = el)}>
              {STAT_EXTRACTORS[2](activeData)}
            </span>
          </div>
        </div>

        <MorphField field="fact" initialBody={activeData} layerRefSetter={setFieldLayerRef} className="sunmoon-fact" />
      </div>
    </section>
  )
}
