import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, extend, useFrame, useThree } from '@react-three/fiber'
import { shaderMaterial, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SpaceBackground } from '../../three/SpaceBackground'
import { PLANETS } from '../../data/planets'
import { useThemeStore } from '../../theme/useThemeStore'
import { useDeviceStore } from '../../theme/useDeviceStore'
import { getParticleMode, getParticleTuning } from '../../theme/particleModes'
import { useMousePosition } from '../../hooks/useMousePosition'
import './Hero.css'

gsap.registerPlugin(ScrollTrigger)

// Fase 42 (segunda numeración, corrección del halo atmosférico): reemplaza
// por completo la esfera BackSide de margen fijo (Fase 21/22, ajustada en la
// Fase 32) que seguía leyéndose como un anillo separado -con opacidad
// CONSTANTE no hay forma de que el corte en el borde exterior de esa segunda
// esfera deje de ser un borde duro, sin importar cuán chico sea el margen
// (confirmado empíricamente: subir el margen a mano solo agranda el anillo,
// nunca lo suaviza; ver CLAUDE.md). Este material calcula un término de
// Fresnel (`1 - dot(normal, vista)`) por FRAGMENTO -brillo que crece
// continuamente hacia el borde visto desde cámara y decae a 0 sin ningún
// corte geométrico, en vez de una banda de opacidad plana-, así que no hace
// falta que la oclusión contra el planeta oculto oculte un borde: el propio
// degradado ya llega a ~0 antes de la silueta de esta esfera. `BackSide` +
// blending aditivo se mantienen (mismo motivo que antes: solo así lee como
// brillo y no como tinte oscuro contra el espacio).
const AtmosphereMaterial = shaderMaterial(
  { uColor: new THREE.Color('#ffffff'), uIntensity: 1, uPower: 2 },
  `
    varying vec3 vNormal;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  `
    uniform vec3 uColor;
    uniform float uIntensity;
    uniform float uPower;
    varying vec3 vNormal;
    void main() {
      // BackSide: solo se rasteriza el hemisferio lejano, cuyo normal mira
      // en general en contra de la cámara (dot < 0). En la silueta propia
      // de ESTA esfera (el borde exterior del halo) dot -> 0 -> rim -> 0,
      // así que el degradado ya llega a la nada exactamente donde antes
      // había un corte duro -no hace falta la oclusión del planeta para
      // "tapar" ese borde-. Al acercarse al planeta (la parte del hemisferio
      // lejano que el planeta opaco todavía no tapa) dot se vuelve más
      // negativo y el brillo CRECE -el resplandor se ve más intenso pegado
      // a la superficie, como una atmósfera real, y se apaga hacia afuera-.
      float facing = dot(vNormal, vec3(0.0, 0.0, 1.0));
      float rim = pow(clamp(-facing, 0.0, 1.0), uPower);
      gl_FragColor = vec4(uColor, rim * uIntensity);
    }
  `
)
extend({ AtmosphereMaterial })

// Fase 22: precarga de TODAS las texturas al importar el módulo. El Hero solo
// muestra el planeta activo y su <Planet> se remonta (key=planet.id) al
// cambiar de planeta -sin precarga, cada cambio re-suspendería y el planeta
// parpadearía a null-. Con la caché de drei ya calientes, useTexture resuelve
// sin caer en el fallback de Suspense.
PLANETS.forEach((p) => {
  useTexture.preload(p.texture)
  if (p.textureNight) useTexture.preload(p.textureNight)
  if (p.textureClouds) useTexture.preload(p.textureClouds)
  if (p.textureRing) useTexture.preload(p.textureRing)
})

// Fase 31: planeta protagonista notoriamente más grande (2 -> 2.8, +40%) y
// girando a la MISMA velocidad de referencia que el Sol/la Luna (Fase 17,
// sunMoonLayout.js#IDLE_ROTATION_SPEED = 0.06) en vez de un valor propio más
// tímido -antes 0.04, casi imperceptible en un planeta chico-. Las nubes de
// la Tierra mantienen la misma proporción relativa que antes (1.5x la
// superficie), no un valor fijo. El anillo de Saturno escala solo porque su
// geometría ya se calcula a partir de PLANET_RADIUS (ver makeRingGeometry
// más abajo), no hace falta tocarlo aparte.
const PLANET_RADIUS = 2.8
const PLANET_SPIN_SPEED = 0.06
const CLOUD_SPIN_SPEED = 0.09
const ATMOSPHERE_PLANETS = new Set(['earth', 'venus', 'jupiter', 'neptune'])

// RingGeometry nace con UVs planas (mapean la textura como un cuadrado y la
// estiran sobre la corona). saturn_ring.png es una tira radial: reasignamos u
// = radio normalizado (borde interior 0 -> exterior 1), v fijo, para que las
// bandas del anillo salgan concéntricas y no deformadas.
function makeRingGeometry(inner, outer, segments = 128) {
  const geo = new THREE.RingGeometry(inner, outer, segments)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5)
  }
  uv.needsUpdate = true
  return geo
}

const PLANET_BREATH_FREQUENCY = 0.3
const PLANET_SCALE_AMPLITUDE = 0.07
const PLANET_POSITION_AMPLITUDE = 0.15

const CAMERA_BASE_POSITION = [0, 0, 10]
const CAMERA_BREATH_FREQUENCY = 0.18
const CAMERA_BREATH_AMPLITUDE = 0.08
const MOUSE_PARALLAX_RANGE = 0.3
const MOUSE_FOLLOW_DURATION = 0.6

// Fase 14: SpaceBackground trata `speed` como un MULTIPLICADOR (~1 en
// reposo), no una velocidad absoluta -> cada particleMode define su propia
// velocidad base y la escala desde acá. Antes de la Fase 14 estas dos
// constantes SÍ eran velocidades absolutas (0.02-0.08); se renormalizaron a
// ~1-4 al mismo tiempo que se le agregó el sistema de modos.
const BASE_BACKGROUND_SPEED = 1
const HERO_SCROLL_SPEED_BOOST = 3
const HERO_SCROLL_CAMERA_ZOOM = -6
const HERO_SCROLL_TEXT_SCALE = 0.92

// Fase 22: planeta con textura real (CLAUDE.md §9, etapa 2). Reemplaza el
// placeholder de color sólido de la Fase 5 conservando su "respiración" (el
// grupo entero late en escala/posición, useFrame idéntico al original). El
// PointLight cálido de la escena (ver Hero, más abajo) deja el hemisferio
// opuesto en sombra -franja día/noche- en vez de la luz plana anterior.
//
// Se monta con key=planet.id (ver Hero): así cada planeta tiene su propia
// instancia con un set de texturas fijo durante su vida, y useTexture nunca
// recibe un objeto de forma cambiante (que rompería el conteo de hooks). Los
// casos especiales (Tierra: nubes + mapa nocturno; Saturno: anillo; halo
// atmosférico) son subárboles condicionales del JSX, no hooks condicionales.
function Planet({ planet }) {
  const groupRef = useRef(null)
  const surfaceRef = useRef(null)
  const cloudsRef = useRef(null)

  const isEarth = planet.id === 'earth'
  const isSaturn = planet.id === 'saturn'
  const hasAtmosphere = ATMOSPHERE_PLANETS.has(planet.id)

  // Un único useTexture por instancia. El objeto de entrada es estable durante
  // la vida del componente (planet no cambia dentro de una instancia keyeada).
  const textureInput = { map: planet.texture }
  if (isEarth) {
    textureInput.night = planet.textureNight
    textureInput.clouds = planet.textureClouds
  }
  if (isSaturn) textureInput.ring = planet.textureRing
  const tex = useTexture(textureInput)

  // Las texturas de color deben interpretarse en sRGB o los planetas salen
  // lavados/oscuros (el renderer de R3F emite sRGB por defecto). El mapa
  // nocturno va como emissiveMap y también es color.
  useLayoutEffect(() => {
    ;[tex.map, tex.clouds, tex.night, tex.ring].forEach((t) => {
      if (t) t.colorSpace = THREE.SRGBColorSpace
    })
  }, [tex])

  const ringGeometry = useMemo(
    () => (isSaturn ? makeRingGeometry(PLANET_RADIUS * 1.25, PLANET_RADIUS * 2.1) : null),
    [isSaturn],
  )

  useFrame((state, delta) => {
    // Respiración (Fase 5) y rotación (Fase 22/31) nunca se pisan: la
    // primera escribe scale/position.y del GRUPO padre, la segunda escribe
    // rotation.y de los meshes HIJOS (surfaceRef/cloudsRef) -ejes y nodos
    // distintos del mismo grafo de escena, se componen solos sin coordinar
    // nada entre sí.
    const t = state.clock.elapsedTime * PLANET_BREATH_FREQUENCY
    const breathe = Math.sin(t)
    if (groupRef.current) {
      groupRef.current.scale.setScalar(1 + breathe * PLANET_SCALE_AMPLITUDE)
      groupRef.current.position.y = breathe * PLANET_POSITION_AMPLITUDE
    }
    // Rotación propia lenta (Fase 31: velocidad igualada a la del Sol/Luna,
    // IDLE_ROTATION_SPEED en sunMoonLayout.js) para que se sienta majestuosa,
    // no apurada. Las nubes giran algo más rápido que la superficie (prompt
    // Fase 22), misma proporción relativa que antes.
    if (surfaceRef.current) surfaceRef.current.rotation.y += delta * PLANET_SPIN_SPEED
    if (cloudsRef.current) cloudsRef.current.rotation.y += delta * CLOUD_SPIN_SPEED
  })

  return (
    <group ref={groupRef}>
      {/* Superficie */}
      <mesh ref={surfaceRef}>
        <sphereGeometry args={[PLANET_RADIUS, 64, 64]} />
        <meshStandardMaterial
          map={tex.map}
          roughness={1}
          metalness={0}
          // Mapa nocturno (opcional del prompt): las luces de ciudad viajan en
          // el emissiveMap. En la cara iluminada el mapa diurno domina y casi
          // no se notan; en la cara en sombra son lo único que emite -> se
          // "revelan" en el lado oscuro sin necesidad de un shader a medida.
          emissiveMap={isEarth ? tex.night : null}
          emissive={isEarth ? '#ffffff' : '#000000'}
          emissiveIntensity={isEarth ? 0.85 : 0}
        />
      </mesh>

      {/* Tierra: nubes en una esfera ligeramente mayor. earth_clouds.jpg no
          tiene canal alfa, así que su luminancia se usa como alphaMap (blanco
          = nube opaca, negro = transparente) sobre un material blanco. */}
      {isEarth && (
        <mesh ref={cloudsRef}>
          <sphereGeometry args={[PLANET_RADIUS * 1.02, 64, 64]} />
          <meshStandardMaterial
            color="#ffffff"
            alphaMap={tex.clouds}
            transparent
            opacity={0.9}
            depthWrite={false}
            roughness={1}
            metalness={0}
          />
        </mesh>
      )}

      {/* Saturno: anillo con RingGeometry, DoubleSide transparente, inclinado
          en X para no verse plano de frente. */}
      {isSaturn && ringGeometry && (
        <mesh geometry={ringGeometry} rotation={[-Math.PI / 2.4, 0, 0.2]}>
          <meshStandardMaterial
            map={tex.ring}
            side={THREE.DoubleSide}
            transparent
            alphaTest={0.02}
            roughness={1}
            metalness={0}
          />
        </mesh>
      )}

      {/* Halo atmosférico (Tierra, Venus, Júpiter, Neptuno) — reescrito por
          completo (ver comentario de `AtmosphereMaterial` al inicio del
          archivo): margen bien mayor (+18%, antes +2.5%/+6% probados y
          descartados) porque acá el margen ya no define el ancho de una
          banda de opacidad plana, sino el espacio en el que el degradado de
          Fresnel tiene lugar para desvanecerse a 0 ANTES de la silueta de
          esta esfera -un margen chico le daba poco lugar al degradado y
          seguía leyéndose como borde, confirmado visualmente-. `depthTest`
          explícito en `true` (es el default, pero se deja explícito acá
          porque es la pieza clave: sin una segunda geometría con opacidad
          constante, no depende de la oclusión contra el planeta para
          "cortar" el brillo, así que no hay compentencia de profundidad en
          ningún ángulo de cámara, incluido durante el scroll cinematográfico
          de la Fase 6 -causa del destello azul intermitente reportado en
          Tierra/Neptuno-. */}
      {hasAtmosphere && (
        <mesh>
          <sphereGeometry args={[PLANET_RADIUS * 1.18, 64, 64]} />
          <atmosphereMaterial
            uColor={planet.colorGlow}
            uIntensity={3.2}
            uPower={1.6}
            transparent
            side={THREE.BackSide}
            depthWrite={false}
            depthTest
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}
    </group>
  )
}

// Cámara que respira (latido propio, independiente del planeta) + parallax
// de mouse suavizado con gsap.quickTo + avance Z ligado al scroll del Hero.
// Los tres escriben en objetos planos en lugar de camera.position
// directamente para no pelear entre sí; se combinan una sola vez por frame
// al final de este useFrame.
function CameraRig({ mouseRef, scrollRef }) {
  const { camera } = useThree()
  const parallax = useRef({ x: 0, y: 0 })
  const quickX = useRef(null)
  const quickY = useRef(null)

  useEffect(() => {
    quickX.current = gsap.quickTo(parallax.current, 'x', {
      duration: MOUSE_FOLLOW_DURATION,
      ease: 'power3.out',
    })
    quickY.current = gsap.quickTo(parallax.current, 'y', {
      duration: MOUSE_FOLLOW_DURATION,
      ease: 'power3.out',
    })
  }, [])

  useFrame((state) => {
    quickX.current?.(mouseRef.current.x * MOUSE_PARALLAX_RANGE)
    quickY.current?.(-mouseRef.current.y * MOUSE_PARALLAX_RANGE)

    const breathe = Math.sin(state.clock.elapsedTime * CAMERA_BREATH_FREQUENCY) * CAMERA_BREATH_AMPLITUDE

    camera.position.set(
      CAMERA_BASE_POSITION[0] + parallax.current.x,
      CAMERA_BASE_POSITION[1] + parallax.current.y + breathe,
      CAMERA_BASE_POSITION[2] + scrollRef.current.cameraZ
    )
    camera.lookAt(0, 0, 0)
  })

  return null
}

export function Hero({ isLoading }) {
  const activePlanet = useThemeStore((state) => state.activePlanetData)
  const isLowEndDevice = useDeviceStore((state) => state.isLowEndDevice)
  const colorPrimary = activePlanet.colorPrimary
  const particleMode = getParticleMode(activePlanet.id)
  // Fase 31: ajuste fino de partículas por planeta (Marte más calmo, Urano/
  // Neptuno con más presencia) — ver PARTICLE_TUNING_BY_PLANET en
  // particleModes.js para la justificación de cada valor.
  const particleTuning = getParticleTuning(activePlanet.id)
  const backgroundColor = particleTuning.useGlowColor ? activePlanet.colorGlow : colorPrimary
  const mouseRef = useMousePosition()
  const sectionRef = useRef(null)
  const contentRef = useRef(null)
  const lineRefs = useRef([])
  const scrollRef = useRef({ cameraZ: 0 })
  const [backgroundSpeed, setBackgroundSpeed] = useState(BASE_BACKGROUND_SPEED)
  const [isNearViewport, setIsNearViewport] = useState(true)

  useEffect(() => {
    if (isLoading) return undefined

    const ctx = gsap.context(() => {
      gsap.fromTo(
        lineRefs.current,
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, duration: 0.9, stagger: 0.15, ease: 'power3.out' }
      )
    }, contentRef)

    return () => ctx.revert()
  }, [isLoading])

  // Scroll cinematográfico del Hero (CLAUDE.md, convención documentada en
  // App.jsx): mientras se hace scroll dentro de la altura del Hero, la
  // cámara avanza en Z (scrollRef, leído cada frame por CameraRig), el fondo
  // acelera su rotación (backgroundSpeed vía prop, para que SpaceBackground
  // reaccione al progreso) y el texto de presentación se desvanece. Sin
  // pin: esta sección no necesita detener el scroll para su transición.
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap
        .timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top top',
            end: '+=100%',
            scrub: 1,
            onUpdate: (self) => {
              setBackgroundSpeed(BASE_BACKGROUND_SPEED + self.progress * HERO_SCROLL_SPEED_BOOST)
            },
          },
        })
        .to(scrollRef.current, { cameraZ: HERO_SCROLL_CAMERA_ZOOM, ease: 'none' }, 0)
        .to(contentRef.current, { opacity: 0, scale: HERO_SCROLL_TEXT_SCALE, ease: 'none' }, 0)
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  // Fase 42: a diferencia de SolarSystem/SunMoon/Footer (DeferredMount,
  // Fase 34), el Hero se queda montado y renderizando SIEMPRE -es el primer
  // contenido visible, no puede diferir su montaje-. Pero "montado" no tiene
  // por qué significar "renderizando 9 useFrame de shaders (SpaceBackground)
  // cada frame para siempre", incluso con el usuario leyendo Curiosidades 8
  // secciones más abajo. rootMargin generoso (no 0): el objetivo es apagar el
  // render loop bastante DESPUÉS de que el Hero salga de pantalla scrolleando
  // hacia abajo (no busca ahorrar en el primer viewport, donde siempre debe
  // estar prendido), y reencenderlo un poco ANTES de que vuelva a ser visible
  // si el usuario scrollea de nuevo hacia arriba, para que no haya un frame
  // congelado visible al reingresar.
  useEffect(() => {
    const section = sectionRef.current
    if (!section) return undefined
    const observer = new IntersectionObserver(([entry]) => setIsNearViewport(entry.isIntersecting), {
      rootMargin: '600px 0px 600px 0px',
    })
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  return (
    <section className="hero" ref={sectionRef}>
      <Canvas camera={{ position: CAMERA_BASE_POSITION, fov: 60 }} frameloop={isNearViewport ? 'always' : 'never'}>
        <SpaceBackground
          speed={backgroundSpeed * particleTuning.speedMultiplier}
          dominantColor={backgroundColor}
          particleMode={particleMode}
          intensity={particleTuning.intensity}
          extraGlowStars={particleTuning.extraGlowStars}
          glowColor={activePlanet.colorGlow}
          showGalaxy
          lowEndQuality={isLowEndDevice}
        />
        {/* Luz clave = "sol": deja el hemisferio opuesto en sombra (franja
            día/noche). El ambient bajo evita que ese lado quede en negro puro
            -en la Tierra el emissiveMap nocturno se lee sobre esa penumbra-. */}
        <pointLight position={[4, 2, 6]} intensity={60} color="#FFD9A0" />
        <ambientLight intensity={0.12} />
        <Suspense fallback={null}>
          <Planet key={activePlanet.id} planet={activePlanet} />
        </Suspense>
        <CameraRig mouseRef={mouseRef} scrollRef={scrollRef} />
      </Canvas>

      <div className="hero-content" ref={contentRef}>
        <span className="hero-kicker" ref={(el) => (lineRefs.current[0] = el)}>
          COSMOS
        </span>
        <h1 ref={(el) => (lineRefs.current[1] = el)}>Explora el Sistema Solar</h1>
        <p ref={(el) => (lineRefs.current[2] = el)}>
          Un viaje cinematográfico a través de cada planeta.
        </p>
      </div>
    </section>
  )
}
