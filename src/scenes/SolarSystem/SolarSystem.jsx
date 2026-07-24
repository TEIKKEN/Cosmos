// Vista general del Sistema Solar (Fase 16): mapa de órbitas navegable, no
// otro recorrido cinematográfico por planeta -esa experiencia ya la dan
// Hero/Carrusel/PlanetInfo-. R3F para mantener coherencia 3D con el resto
// del proyecto (CLAUDE.md §6) en vez de SVG+GSAP.
// (Urano se sumó en la Fase 19; ver solarSystemLayout.js.)
//
// Fase 30: cada planeta lleva su textura real (CLAUDE.md §9 etapa 2) en vez
// del color sólido placeholder original.
//
// Fase 45 (optimización de carga): dos cambios sobre lo que dejó la Fase 30.
// (1) Ya NO se reutiliza `planet.texture` (2K, la misma de Hero/Carrusel) --
// estas 8 esferas miden ~25-85px de diámetro EN PANTALLA (radio de mundo
// 0.32-1.05, cámara a ~19 unidades, FOV 50°), así que cargar 975KB
// combinados de texturas 2K para eso era puro desperdicio de ancho de
// banda. Se usa `planet.textureLow` (256x128, generadas con sharp
// específicamente para esta vista, 24.9KB combinadas -ver data/planets.js).
// (2) El `<Suspense>` ya no envuelve las 8 juntas -un solo boundary con
// varios hijos que suspenden espera a que TODOS resuelvan antes de mostrar
// cualquiera, así que un planeta más lento (o más pesado) bloqueaba la
// aparición de los otros 7 ya resueltos-. Ahora cada planeta tiene su
// PROPIO `<Suspense>` alrededor solo del material con textura (no de la
// esfera/mesh completo), con un `meshBasicMaterial` de `colorPrimary` como
// fallback -mismo tamaño, mismo lugar en la órbita, ya clickeable y
// rotando- así que la escena entera es interactiva desde el primer frame y
// cada planeta se "viste" con su textura en cuanto la suya termina de
// resolver, en cualquier orden.
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import gsap from 'gsap'
import { PLANETS } from '../../data/planets'
import { useThemeStore } from '../../theme/useThemeStore'
import { useDeviceStore } from '../../theme/useDeviceStore'
import { LENIS_DURATION, lenisEasing } from '../../hooks/useSmoothScroll'
import { ORBIT_LAYOUT, SUN_RADIUS } from './solarSystemLayout'
import './SolarSystem.css'

const CAMERA_POSITION = [0, 11, 15]
const CAMERA_FOV_DEG = 50
const CAMERA_DISTANCE = Math.hypot(...CAMERA_POSITION)
const HOVER_SCALE = 1.35
const HOVER_DURATION = 0.35

// Fase 27: la órbita más lejana (Neptuno, ver ORBIT_LAYOUT) más el radio de
// su propio planeta -el borde visual real que hay que mantener dentro de
// cuadro, no solo el radio de la órbita-.
const OUTER_ORBIT_EXTENT =
  ORBIT_LAYOUT[ORBIT_LAYOUT.length - 1].orbitRadius + ORBIT_LAYOUT[ORBIT_LAYOUT.length - 1].planetRadius
const CAMERA_FIT_MARGIN = 1.1

// Orienta la cámara estática hacia el Sol una sola vez: con solo `position`
// en <Canvas>, three.js deja la cámara mirando hacia -Z por defecto, no hacia
// el origen (mismo motivo por el que Hero usa un CameraRig, aunque acá no
// hace falta nada por frame).
function CameraLookAt() {
  const { camera } = useThree()
  useEffect(() => {
    camera.lookAt(0, 0, 0)
  }, [camera])
  return null
}

// Fase 27 (responsive completo): CAMERA_POSITION se calibró para el
// contenedor ancho de escritorio (.solar-system-canvas-wrapper, max-width
// 960px / 62vh). En mobile ese contenedor queda más angosto que alto
// (aspect < 1) y, con FOV fijo, el frustum horizontal se angosta junto con
// el aspect -la órbita de Neptuno (la más externa) queda recortada a los
// costados-. Mismo criterio que CameraFit en SunMoon.jsx: alejar la cámara
// a lo largo de su misma dirección (nunca cambiar el ángulo, solo la
// distancia) cuando el aspect real lo exige, recalculado cada frame vía
// useThree.
function CameraFit() {
  const { camera, size } = useThree()
  useFrame(() => {
    const aspect = size.width / size.height
    const halfVerticalExtent = Math.tan((CAMERA_FOV_DEG * Math.PI) / 360)
    const requiredDistance =
      aspect >= 1
        ? (OUTER_ORBIT_EXTENT * CAMERA_FIT_MARGIN) / halfVerticalExtent
        : (OUTER_ORBIT_EXTENT * CAMERA_FIT_MARGIN) / (halfVerticalExtent * aspect)
    const nextDistance = Math.max(CAMERA_DISTANCE, requiredDistance)
    const scale = nextDistance / CAMERA_DISTANCE
    const nextX = CAMERA_POSITION[0] * scale
    const nextY = CAMERA_POSITION[1] * scale
    const nextZ = CAMERA_POSITION[2] * scale
    if (camera.position.x !== nextX || camera.position.y !== nextY || camera.position.z !== nextZ) {
      camera.position.set(nextX, nextY, nextZ)
      camera.updateProjectionMatrix()
    }
  })
  return null
}

function Sun() {
  return (
    <mesh>
      <sphereGeometry args={[SUN_RADIUS, 48, 48]} />
      <meshBasicMaterial color="#FFD9A0" />
      <pointLight intensity={90} distance={45} decay={2} color="#FFE7B8" />
    </mesh>
  )
}

function OrbitRing({ radius }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius - 0.015, radius + 0.015, 128]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.12} side={THREE.DoubleSide} />
    </mesh>
  )
}

// Fase 45: componente propio SOLO para el material con textura -así el
// `<Suspense>` que lo envuelve (ver OrbitingPlanet) puede mostrar un
// fallback de color mientras ESTA textura puntual resuelve, sin esperar a
// las otras 7 ni bloquear el mesh/esfera que ya está montado, clickeable y
// rotando desde el primer frame.
function PlanetTexturedMaterial({ planet }) {
  // Fase 30: colorSpace forzado a sRGB (mismo motivo que Hero.jsx: el
  // renderer de R3F emite sRGB por defecto, sin esto los planetas salen
  // lavados). Forma-objeto de useTexture + mutación indirecta dentro del
  // forEach (idéntico patrón a Hero.jsx): mutar `texture.colorSpace`
  // directamente dispara la regla react-hooks/immutability del linter.
  const tex = useTexture({ map: planet.textureLow })
  useLayoutEffect(() => {
    ;[tex.map].forEach((t) => {
      if (t) t.colorSpace = THREE.SRGBColorSpace
    })
  }, [tex])

  return <meshStandardMaterial map={tex.map} roughness={0.85} />
}

function OrbitingPlanet({ planet, orbitRadius, planetRadius, speed, onSelect }) {
  const groupRef = useRef(null)
  const meshRef = useRef(null)
  const [hovered, setHovered] = useState(false)

  // Grupo padre = la órbita: rota completo a velocidad propia (más rápido
  // cuanto más cerca del Sol), el planeta solo se desplaza con él en vez de
  // recalcular su posición en x/z cada frame.
  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += speed * delta
  })

  useEffect(() => {
    if (!meshRef.current) return undefined
    const tween = gsap.to(meshRef.current.scale, {
      x: hovered ? HOVER_SCALE : 1,
      y: hovered ? HOVER_SCALE : 1,
      z: hovered ? HOVER_SCALE : 1,
      duration: HOVER_DURATION,
      ease: 'power3.out',
    })
    return () => tween.kill()
  }, [hovered])

  // Fase 21: el cursor nativo del navegador está apagado globalmente
  // (theme/global.css, cursor:none) a favor del cursor personalizado
  // (components/Cursor.jsx) -ya no hace falta tocar gl.domElement.style.cursor
  // acá-. cursorHoverCanvas es el puente: la única forma en que un mesh de
  // Three.js (no un nodo DOM con data-cursor="hover") puede avisarle al
  // cursor personalizado que está sobre algo interactivo.
  const handlePointerOver = (e) => {
    e.stopPropagation()
    setHovered(true)
    useThemeStore.setState({ cursorHoverCanvas: true })
  }

  const handlePointerOut = (e) => {
    e.stopPropagation()
    setHovered(false)
    useThemeStore.setState({ cursorHoverCanvas: false })
  }

  return (
    <group ref={groupRef}>
      <group position={[orbitRadius, 0, 0]}>
        <mesh
          ref={meshRef}
          onClick={(e) => {
            e.stopPropagation()
            onSelect(planet.id)
          }}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
        >
          <sphereGeometry args={[planetRadius, 32, 32]} />
          <Suspense fallback={<meshBasicMaterial color={planet.colorPrimary} />}>
            <PlanetTexturedMaterial planet={planet} />
          </Suspense>
        </mesh>

        {hovered && (
          <Html center position={[0, planetRadius + 0.7, 0]} className="solar-system-tooltip-wrapper">
            <span className="solar-system-tooltip" style={{ borderColor: planet.colorGlow, color: planet.colorGlow }}>
              {planet.name}
            </span>
          </Html>
        )}
      </group>
    </group>
  )
}

export function SolarSystem() {
  const setActivePlanet = useThemeStore((state) => state.setActivePlanet)
  const isLowEndDevice = useDeviceStore((state) => state.isLowEndDevice)
  const sectionRef = useRef(null)

  // Fase 50: mismo patrón que Hero.jsx (Fase 42) -DeferredMount (Fase 34)
  // solo gatea el MONTAJE inicial y nunca desmonta, así que sin esto las 8
  // órbitas + su propio CameraFit seguirían con `useFrame` corriendo para
  // siempre una vez montadas, aunque el usuario haya scrolleado lejos hacia
  // Sol y Luna o el Footer. rootMargin generoso (600px, igual que Hero):
  // apaga bastante DESPUÉS de salir de pantalla, nunca justo en el borde.
  //
  // Fase 50 (Android viejo): medido con Playwright que este margen de 600px
  // -en secciones de 100vh- deja a este <Canvas> y al de SunMoon.jsx
  // simultáneamente activos durante un tramo de scroll de más de un
  // viewport completo, justo cuando el usuario ve y togglea Sol/Luna (ver el
  // comentario con los números medidos en SunMoon.jsx). En gama baja se
  // acorta a 150px para no solapar con la sección vecina; en desktop/gama
  // alta el margen generoso queda igual.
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

  // Click acá cambia el planeta activo global (mismo setActivePlanet que usa
  // el carrusel, CLAUDE.md §8) y hace scroll de vuelta a PlanetInfo -no al
  // carrusel-. Fase 47: ese mismo setActivePlanet ya alcanza para que el
  // carrusel también se desplace hasta este planeta si/cuando el usuario
  // scrollea hasta esa sección -Carousel3D.jsx observa activePlanetId y
  // mueve su track solo, no hace falta que este click sepa nada del
  // carrusel-.
  const handleSelectPlanet = (id) => {
    setActivePlanet(id)
    const target = document.getElementById('planet-info')
    if (!target) return
    const lenis = useThemeStore.getState().lenis
    if (lenis) {
      lenis.scrollTo(target, { duration: LENIS_DURATION, easing: lenisEasing })
    } else {
      target.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <section className="solar-system" id="solar-system" ref={sectionRef}>
      <div className="solar-system-heading">
        <h2>Sistema Solar</h2>
        <p>Elegí un planeta para volver a explorarlo.</p>
      </div>

      <div className="solar-system-canvas-wrapper">
        <Canvas
          camera={{ position: CAMERA_POSITION, fov: CAMERA_FOV_DEG }}
          frameloop={isNearViewport ? 'always' : 'never'}
        >
          <ambientLight intensity={0.15} />
          <CameraLookAt />
          <CameraFit />
          <Sun />
          {/* Fase 45: ya no hace falta un <Suspense> acá arriba -cada
              OrbitingPlanet resuelve su propia textura en un boundary propio
              (ver PlanetTexturedMaterial), nada en este nivel suspende. */}
          {PLANETS.map((planet, i) => (
            <group key={planet.id}>
              <OrbitRing radius={ORBIT_LAYOUT[i].orbitRadius} />
              <OrbitingPlanet
                planet={planet}
                orbitRadius={ORBIT_LAYOUT[i].orbitRadius}
                planetRadius={ORBIT_LAYOUT[i].planetRadius}
                speed={ORBIT_LAYOUT[i].speed}
                onSelect={handleSelectPlanet}
              />
            </group>
          ))}
        </Canvas>
      </div>
    </section>
  )
}
