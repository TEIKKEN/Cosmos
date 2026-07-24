// Fase 29: reestructuración completa. Reemplaza el enfoque de profundidad
// falsa de las Fases 6-11 (translateZ, rotateY de gran ángulo, timeline de
// 9 pasos en Carousel3D.jsx/carouselLayout.js, ya eliminado) por un
// carrusel horizontal infinito de un solo plano visual, arrastrable con
// mouse/touch. Se reutiliza: el store de Zustand (setActivePlanet),
// data/planets.js y la textura real de la Fase 22 (ver PlanetCard.jsx).
//
// Fase 43: el auto-drift continuo (Fases 29-42, un tween de GSAP con
// repeat:-1 que movía el track solo) se ELIMINÓ POR COMPLETO, no se hizo
// más lento -pedido explícito del usuario, que además reportó bugs de
// arrastre-. Causa real del bug, confirmada con Playwright antes de tocar
// código (drag real vía page.mouse, no dispatchEvent sintético -GSAP
// Draggable ignora eventos sintéticos, ya documentado en la auditoría
// responsive de la Fase 41-): si el usuario soltaba un arrastre y esperaba >=2s
// (RESUME_DELAY de entonces) antes de empezar uno nuevo, el temporizador de
// reanudación podía disparar DURANTE la ventana entre el nuevo pointerdown
// y el cruce del umbral de 9px (mientras el mouse ya estaba presionado pero
// el arrastre real todavía no se había "confirmado") -en ese instante,
// `buildAutoTween` hacía un `gsap.set(track, {x: fromX})` síncrono
// (saltando el track a la posición del arrastre ANTERIOR) mientras
// `Draggable` seguía escribiendo `x` en vivo por el arrastre EN CURSO: dos
// sistemas peleando por la misma transformación en el mismo frame. Ahora
// que no existe ningún tween de auto-drift ni temporizador de reanudación,
// esa clase de conflicto es estructuralmente imposible -Draggable es la
// ÚNICA cosa que escribe `x` en cualquier momento-. El carrusel ahora
// avanza solo por drag/swipe o por click en el dock de miniaturas
// (`CarouselDock`, Fase 37) -nunca solo.
//
// Fase 47: se eliminó el indicador de puntos propio del carrusel (Fase 43,
// `CarouselIndicator.jsx`) -duplicaba al selector persistente global
// (`PlanetRail`, Fase 28), dos elementos mostrando la misma información sin
// comunicarse entre sí-. En su lugar, el track se sincroniza en las dos
// direcciones con `activePlanetId` del store: seleccionar un planeta desde
// CUALQUIER punto de la app (rail, SolarSystem, el propio dock) mueve el
// track hasta esa tarjeta; arrastrar/clickear una tarjeta sigue actualizando
// el store como ya hacía. `lastSyncedPlanetIdRef` evita el loop -solo se
// anima el track hacia `activePlanetId` cuando ese cambio NO se originó acá
// mismo-.
import { useLayoutEffect, useRef, useState } from 'react'
import { MoveHorizontal } from 'lucide-react'
import gsap from 'gsap'
import { Draggable } from 'gsap/Draggable'
import { PLANETS } from '../../data/planets'
import { useThemeStore } from '../../theme/useThemeStore'
import { useAudioStore } from '../../theme/useAudioStore'
import { PlanetCard } from './PlanetCard'
import { CarouselIndicator } from './CarouselIndicator'
import './Carousel3D.css'

// Fase 51: `CarouselDock.jsx` (Fase 37, miniaturas con textura por planeta)
// se reemplazó por `CarouselIndicator.jsx` -fila de puntos convencional,
// sin `background-image` por ítem- pedido explícitamente por rendimiento y
// porque como indicador de posición costaba leerse de un vistazo. Mismo
// contrato de props (`focusedPlanetId`/`onSelect`), cero cambios en la
// lógica de abajo.

gsap.registerPlugin(Draggable)

const N = PLANETS.length
// 3 copias del set completo (mismo patrón que InfiniteBand.jsx, Fase 19):
// ya no hay loop automático (Fase 43, ver nota de cabecera más abajo), pero
// el arrastre manual puede llevar el track más lejos en cualquier dirección
// antes de soltar -la copia extra da margen para que nunca se vea espacio
// vacío-.
const COPIES = 3
const TOTAL = N * COPIES

// Duración de la animación de snap al soltar un arrastre real, o al hacer
// click en una miniatura del dock/indicador -nunca un salto en seco (mismo
// criterio de "toda transición es una maniobra", CLAUDE.md §2).
const SNAP_DURATION = 0.45

// Distancia de puntero (no de tarjeta) que separa un click de un arrastre.
// Generoso a propósito (revisión post-Fase 29): con un umbral chico, un
// click con el más mínimo temblor de mano se malinterpretaba como el
// arranque de un arrastre.
const CLICK_MOVE_THRESHOLD = 9

// Fase 29 (revisión): glow radial de fondo detrás de la tarjeta enfocada,
// con el colorGlow de ESE planeta (no el tema global de la página -esto es
// ambiente local de la sección, CLAUDE.md §2 solo pide que TODA la interfaz
// reaccione al planeta activo, no que cada sección use el mismo color a la
// vez que sus vecinas). Fase 43: opacidad subida (0.22 -> 0.4) -pedido
// explícito de "subir la intensidad del glow ambiental de fondo", la
// sección se percibía plana-.
const FOCUS_GLOW_OPACITY = 0.4
const FOCUS_GLOW_DURATION = 0.6

const CARD_LIST = []
for (let copyIndex = 0; copyIndex < COPIES; copyIndex += 1) {
  PLANETS.forEach((planet, planetIndex) => {
    CARD_LIST.push({ planet, copyIndex, flatIndex: copyIndex * N + planetIndex })
  })
}

// Rotación propia de cada globo (spin del planeta, Carousel.css): duración
// aleatoria una sola vez por tarjeta al montar, mismo criterio que el idle
// bobbing de las fases anteriores (createIdleTiming) -evita que las 3
// copias del mismo planeta giren en perfecto sincronismo.
function createSpinDurations() {
  return CARD_LIST.map(() => 16 + Math.random() * 8)
}

export function Carousel3D() {
  const sceneRef = useRef(null)
  const trackRef = useRef(null)
  const cardRefs = useRef([])
  const glowARef = useRef(null)
  const glowBRef = useRef(null)
  const glowFrontRef = useRef('A')
  const singleSetWidthRef = useRef(0)
  const containerWidthRef = useRef(0)
  const pointerStartRef = useRef(null)
  const draggedFlagRef = useRef(false)
  // Fase 47: último planeta que ESTE carrusel ya escribió en el store (por
  // drag, click de tarjeta/dock o teclado). Mientras `activePlanetId`
  // coincida con esta ref, el efecto de sincronización externa no tiene
  // nada que hacer -así un cambio que se originó acá mismo no se anima una
  // segunda vez ni dispara un loop.
  const lastSyncedPlanetIdRef = useRef(null)

  const [spinDurations] = useState(createSpinDurations)
  const [focusedPlanetId, setFocusedPlanetId] = useState(PLANETS[0].id)
  const activePlanetId = useThemeStore((state) => state.activePlanetId)
  const setActivePlanet = useThemeStore((state) => state.setActivePlanet)

  // Centra el track sobre la tarjeta de `planetId` (copia del medio, destino
  // estable, Fase 43) y opcionalmente anima el recorrido -nunca un salto en
  // seco salvo que se pida explícitamente (posicionamiento inicial al
  // montar). Único punto que calcula esta posición: lo usan el click de
  // dock, el efecto de sincronización externa y el montaje inicial.
  const moveTrackToPlanet = (planetId, { animate = true } = {}) => {
    const track = trackRef.current
    const width = singleSetWidthRef.current
    const containerWidth = containerWidthRef.current
    if (!track || !width || !containerWidth) return false
    const pitch = width / N
    const planetIndex = PLANETS.findIndex((p) => p.id === planetId)
    if (planetIndex === -1) return false
    const flatIndex = N + planetIndex
    const targetX = containerWidth / 2 - flatIndex * pitch - pitch / 2
    if (animate) {
      gsap.to(track, { x: targetX, duration: SNAP_DURATION, ease: 'power2.inOut', overwrite: true })
    } else {
      gsap.set(track, { x: targetX })
    }
    return true
  }

  // Marca el planeta como "ya sincronizado por este carrusel" y recién
  // entonces escribe en el store -en ese orden, para que si el store dispara
  // el efecto de sincronización externa en el mismo tick, la ref ya
  // coincida y ese efecto no haga nada.
  const selectPlanet = (planetId) => {
    lastSyncedPlanetIdRef.current = planetId
    setActivePlanet(planetId)
  }

  useLayoutEffect(() => {
    const scene = sceneRef.current
    const track = trackRef.current
    if (!scene || !track) return undefined

    // Fase 43: sin auto-drift, el track arranca fijo -antes `buildAutoTween(0)`
    // hacía este `gsap.set` como efecto colateral de construir el tween
    // automático; acá es la única razón de ser de `measure()` en el montaje.
    // Fase 47: el destino inicial ya no es siempre Mercurio -se lee el
    // `activePlanetId` real del store al momento de montar (`getState()`,
    // no el valor reactivo del hook, porque este efecto corre una sola vez)
    // para que una selección hecha antes de llegar a esta sección -desde el
    // rail o desde Sistema Solar- ya se vea reflejada apenas el carrusel
    // aparece, sin un salto animado de más.
    function measure() {
      singleSetWidthRef.current = track.scrollWidth / COPIES
      containerWidthRef.current = scene.clientWidth
    }

    measure()
    const initialPlanetId = useThemeStore.getState().activePlanetId
    moveTrackToPlanet(initialPlanetId, { animate: false })
    lastSyncedPlanetIdRef.current = initialPlanetId

    function handleResize() {
      measure()
    }
    window.addEventListener('resize', handleResize)

    // Arrastre: Draggable es ahora la ÚNICA cosa que escribe `x` en
    // cualquier momento (Fase 43, ver comentario de cabecera del archivo) --
    // ya no hay un tween de auto-drift con el que pelear por la propiedad.
    const [draggable] = Draggable.create(track, {
      type: 'x',
      trigger: track,
      zIndexBoost: false,
    })

    // Resalte de la tarjeta más cercana al centro (Fase 29): se calcula por
    // aritmética a partir de la x actual del track y el pitch medido -no
    // con getBoundingClientRect por tarjeta, que serían TOTAL lecturas de
    // layout por frame para algo que ya sabemos por construcción.
    let lastFocused = -1
    function updateFocusGlow(planet) {
      const frontIsA = glowFrontRef.current === 'A'
      const frontEl = frontIsA ? glowARef.current : glowBRef.current
      const backEl = frontIsA ? glowBRef.current : glowARef.current
      if (!backEl) return
      backEl.style.background = `radial-gradient(circle, ${planet.colorGlow} 0%, transparent 70%)`
      gsap.to(backEl, { opacity: FOCUS_GLOW_OPACITY, duration: FOCUS_GLOW_DURATION, ease: 'power2.out' })
      gsap.to(frontEl, { opacity: 0, duration: FOCUS_GLOW_DURATION, ease: 'power2.out' })
      glowFrontRef.current = frontIsA ? 'B' : 'A'
    }

    function tick() {
      const width = singleSetWidthRef.current
      if (!width) return
      const pitch = width / N
      const trackX = gsap.getProperty(track, 'x')
      const center = containerWidthRef.current / 2
      let bestIndex = 0
      let bestDist = Infinity
      for (let i = 0; i < TOTAL; i += 1) {
        const cardCenter = trackX + i * pitch + pitch / 2
        const dist = Math.abs(cardCenter - center)
        if (dist < bestDist) {
          bestDist = dist
          bestIndex = i
        }
      }
      if (bestIndex !== lastFocused) {
        const prevEl = cardRefs.current[lastFocused]
        const nextEl = cardRefs.current[bestIndex]
        prevEl?.classList.remove('is-focused')
        prevEl?.setAttribute('aria-hidden', 'true')
        if (prevEl) prevEl.tabIndex = -1
        nextEl?.classList.add('is-focused')
        nextEl?.setAttribute('aria-hidden', 'false')
        if (nextEl) nextEl.tabIndex = 0
        // Fase 49: whoosh acá, no en selectPlanet/moveTrackToPlanet -este es
        // el único punto que detecta un cambio real de PROTAGONISTA sin
        // importar la causa (drag, click de tarjeta/dock, o sincronización
        // externa desde el rail/SolarSystem, Fase 47/48), y se salta la
        // asignación inicial de foco al montar (`lastFocused === -1`, todavía
        // no hay ningún "cambio" real desde la perspectiva del usuario).
        if (lastFocused !== -1) useAudioStore.getState().playWhoosh()
        lastFocused = bestIndex
        updateFocusGlow(CARD_LIST[bestIndex].planet)
        setFocusedPlanetId(CARD_LIST[bestIndex].planet.id)
      }
    }
    gsap.ticker.add(tick)

    return () => {
      window.removeEventListener('resize', handleResize)
      draggable.kill()
      gsap.ticker.remove(tick)
    }
  }, [])

  // Fase 47: sincronización externa -> carrusel. Corre en cada cambio de
  // `activePlanetId` (rail persistente, click en un planeta de Sistema
  // Solar, o cualquier otro `setActivePlanet` futuro). Si el planeta ya es
  // el que ESTE carrusel acaba de escribir (`selectPlanet`), no hace nada
  // -evita el loop y evita re-animar un movimiento que el propio drag/click
  // ya resolvió-. Declarado como `useLayoutEffect` (no `useEffect`) para que
  // corra en el mismo commit que el efecto de montaje de arriba: al montar,
  // la ref ya quedó sincronizada por ese efecto, así que esta pasada inicial
  // no dispara ninguna animación de más.
  useLayoutEffect(() => {
    if (activePlanetId === lastSyncedPlanetIdRef.current) return
    const moved = moveTrackToPlanet(activePlanetId, { animate: true })
    if (moved) lastSyncedPlanetIdRef.current = activePlanetId
  }, [activePlanetId])

  // Distingue click de arrastre por la distancia recorrida por el puntero
  // entre down y up (Fase 29, sin cambios de mecánica en la Fase 43) -el
  // mismo umbral decide si el click de una tarjeta selecciona un planeta o
  // si en cambio fue un arrastre real. Recién al CRUZAR el umbral (no en el
  // pointerdown) se confirma el arrastre.
  const handlePointerDown = (event) => {
    pointerStartRef.current = { x: event.clientX, y: event.clientY }
    draggedFlagRef.current = false
  }

  const handlePointerMove = (event) => {
    if (!pointerStartRef.current || draggedFlagRef.current) return
    const dx = event.clientX - pointerStartRef.current.x
    const dy = event.clientY - pointerStartRef.current.y
    if (Math.hypot(dx, dy) <= CLICK_MOVE_THRESHOLD) return
    draggedFlagRef.current = true
  }

  // Al soltar un arrastre real, normaliza `x` a un rango canónico
  // (equivalente visualmente por la repetición del contenido, para que no
  // crezca sin límite tras muchos arrastres) y anima (gsap.to, nunca en
  // seco) hasta el borde de tarjeta más cercano -a pantalla completa, dejar
  // el track a mitad de camino entre dos planetas se vería roto-. Redondear
  // a la tarjeta más cercana ya produce el "umbral" de la Fase 37 sin
  // lógica de distancia aparte: arrastrar menos de medio ancho de pantalla
  // vuelve a la tarjeta actual, más de medio ancho avanza a la siguiente.
  // Fase 43: ya no reprograma nada -sin auto-drift, no hay nada que
  // reanudar tras soltar-.
  const handlePointerUp = () => {
    pointerStartRef.current = null
    if (!draggedFlagRef.current) return

    const track = trackRef.current
    const width = singleSetWidthRef.current
    if (!track || !width) return
    const pitch = width / N

    let x = ((gsap.getProperty(track, 'x') % width) + width) % width
    if (x > 0) x -= width
    gsap.set(track, { x })

    const planetIndex = (((Math.round(-x / pitch)) % N) + N) % N
    const snappedX = -planetIndex * pitch

    gsap.to(track, { x: snappedX, duration: SNAP_DURATION, ease: 'power2.out', overwrite: true })
    selectPlanet(PLANETS[planetIndex].id)
  }

  const handleCardClick = (planetId) => {
    if (draggedFlagRef.current) {
      draggedFlagRef.current = false
      return
    }
    selectPlanet(planetId)
  }

  // Fase 37: click directo en una miniatura del dock -mismo tratamiento que
  // un arrastre real: anima el track hasta esa tarjeta (nunca gsap.set en
  // seco, vía `moveTrackToPlanet`) y retemiza de inmediato (mismo criterio
  // que Nav.jsx/PlanetRail.jsx). Fase 47: ahora comparte la posición del
  // destino (copia del medio, destino estable) con el efecto de
  // sincronización externa en vez de recalcularla acá.
  const handleJumpToPlanet = (planetId) => {
    const moved = moveTrackToPlanet(planetId, { animate: true })
    if (moved) selectPlanet(planetId)
  }

  return (
    <section className="carousel-scene" ref={sceneRef}>
      <span className="carousel-focus-glow" ref={glowARef} aria-hidden="true" />
      <span className="carousel-focus-glow" ref={glowBRef} aria-hidden="true" />

      {/* Fase 51: apenas se notaba contra el fondo estrellado (opacidad baja,
          sin contraste propio) -el usuario no llegaba a darse cuenta de que
          el carrusel se arrastra. Ahora vive en una píldora con fondo propio
          + ícono, mismo patrón visual que cualquier chip del resto del sitio
          (Comparador, PlanetRail), en vez de depender solo del contraste de
          texto sobre el espacio. */}
      <p className="carousel-hint">
        <MoveHorizontal size={16} className="carousel-hint-icon" aria-hidden="true" />
        Arrastrá o tocá un planeta para explorar
      </p>

      <div
        className="carousel-track"
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {CARD_LIST.map(({ planet, copyIndex, flatIndex }) => (
          <PlanetCard
            key={`${copyIndex}-${planet.id}`}
            planet={planet}
            isSelected={planet.id === activePlanetId}
            spinDuration={spinDurations[flatIndex]}
            registerCard={(el) => {
              cardRefs.current[flatIndex] = el
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onCardClick={() => handleCardClick(planet.id)}
            onSelect={() => selectPlanet(planet.id)}
          />
        ))}
      </div>

      <CarouselIndicator focusedPlanetId={focusedPlanetId} onSelect={handleJumpToPlanet} />

      <span className="sr-only" aria-live="polite">
        Planeta seleccionado: {PLANETS.find((p) => p.id === activePlanetId)?.name}
      </span>
    </section>
  )
}
