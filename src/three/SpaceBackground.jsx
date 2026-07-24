// Fondo espacial por planeta (CLAUDE.md §9 placeholders + Fase 4/14). Cada
// particleMode es un sistema de render distinto (no el mismo sistema
// re-coloreado): estrellas-punto, nube fbm, cortina de aurora con ruido
// animado, campo errático a ráfagas, o anillo plano orbitando. Debajo de
// todos ellos vive una capa de estrellas tenue y constante (no forma parte
// del cross-fade) para que el fondo nunca se sienta vacío entre modos.
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { extend, useFrame } from '@react-three/fiber'
import { shaderMaterial, useTexture } from '@react-three/drei'
import gsap from 'gsap'
import { TRANSITION_DURATION, TRANSITION_EASE } from '../theme/ThemeProvider'
import galaxyTexture from '../assets/textures/Hero/milkyway.webp'
import nebulaBlueTexture from '../assets/textures/Hero/nebulosasazul.webp'
import nebulaPurpleTexture from '../assets/textures/Hero/nebulosasmoradas.webp'
import nebulaPinkTexture from '../assets/textures/Hero/nebulosasrosas.webp'

// Fase 34 (galaxia): igual que Hero.jsx con las texturas de planetas -precarga
// a nivel de módulo para que, para cuando showGalaxy realmente monta esta
// capa, drei ya tenga las 4 texturas resueltas en caché y el <Suspense> de
// abajo casi nunca llegue a mostrar su fallback en el camino feliz. Los
// archivos originales (milkyway.jpg de 8.2MB, 6000x3000) se comprimieron a
// WebP (sharp, 2048px de ancho, calidad 78) antes de esta fase: 11.4MB ->
// ~770KB en las 4 texturas juntas -crítico acá porque, a diferencia de las
// texturas de planetas (Hero muestra UN planeta a la vez), esta capa vive
// en Hero Y Footer simultáneamente montados.
useTexture.preload(galaxyTexture)
useTexture.preload(nebulaBlueTexture)
useTexture.preload(nebulaPurpleTexture)
useTexture.preload(nebulaPinkTexture)

const STAR_FIELD_MIN_RADIUS = 50
const STAR_FIELD_MAX_RADIUS = 100
const BASE_STAR_COUNT = 900
const BASE_STAR_COLOR = '#DDE6FF'
const BASE_STAR_SPEED = 0.02

// Velocidad BASE por modo (Fase 14: "cada modo debe tener también su propia
// velocidad base distinta"). El prop `speed` de SpaceBackground es un
// MULTIPLICADOR (~1 en reposo, sube con el scroll del Hero, ver Hero.jsx),
// no una velocidad absoluta: cada modo escala su propia sensación desde acá.
// storm es el más rápido/caótico; coldStars, casi estático.
const MODE_SPEED = {
  coldStars: 0.003,
  rings: 0.02,
  haze: 0.03,
  aurora: 0.06,
  dust: 0.12,
  storm: 0.35,
}

// PointsMaterial nativo de three.js no admite tamaño por vértice (su uniform
// `size` es único para todos los puntos), así que el "tamaño variable por
// atributo size" pedido requiere un ShaderMaterial propio que replique su
// comportamiento (sizeAttenuation + transparencia circular suave). uFade es
// el uniform de cross-fade (Fase 14): 0 = invisible, 1 = opacidad completa,
// independiente del resto del material.
const StarFieldMaterial = shaderMaterial(
  { uColor: new THREE.Color('#FFFFFF'), uFade: 1 },
  `
    attribute float size;
    varying float vAlpha;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = size * (300.0 / -mvPosition.z);
      vAlpha = clamp(size, 0.3, 1.0);
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  `
    uniform vec3 uColor;
    uniform float uFade;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;
      float alpha = smoothstep(0.5, 0.0, d) * vAlpha;
      gl_FragColor = vec4(uColor, alpha * uFade);
    }
  `
)

// Snippet de ruido compartido (hash/noise/fbm) entre Nebula (haze) y Aurora:
// misma base matemática, combinada de forma distinta en cada fragment shader
// para producir resultados visualmente distintos (nube difusa vs. cortina
// ondulada), en vez de duplicar el mismo bloque a mano dos veces.
const NOISE_GLSL = `
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }
`

// haze: nube difusa fbm (Venus/Júpiter). uTime ya llega pre-escalado por la
// velocidad del modo (ver Nebula más abajo), así el shader no necesita saber
// nada de "velocidad".
const NebulaMaterial = shaderMaterial(
  { uTime: 0, uColor: new THREE.Color('#8C8C8C'), uOpacity: 0.4, uFade: 1, uSimplified: 0 },
  `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  `
    uniform float uTime;
    uniform vec3 uColor;
    uniform float uOpacity;
    uniform float uFade;
    uniform float uSimplified;
    varying vec2 vUv;

    ${NOISE_GLSL}

    // Fase 24: dos octavas de ruido a escala/velocidad DISTINTAS -no la misma
    // fbm reutilizada dos veces- para que la nube tenga profundidad en vez de
    // una sola mancha plana: nLarge son las formas grandes de la nebulosa
    // (lenta), nFine es grano fino superpuesto (más rápida y más apretada,
    // va incluso en dirección contraria para que no se sincronicen visualmente).
    // El color mezcla 3 tonos de uColor -oscuro/base/claro- según esas dos
    // capas en vez de pintar uColor plano, dando sensación de volumen.
    //
    // Fase 50: uSimplified (uniform, no varying -> misma rama para los 4
    // vértices del plano, sin costo de divergencia real en la GPU) salta el
    // segundo fbm() por completo -la mitad del costo de este fragment
    // shader, cada fbm() ya son 5 iteraciones de noise()- cuando esta capa es
    // la SALIENTE de un crossfade (Hero.jsx, ver SpaceBackground). Solo se
    // activa mientras uFade va camino a 0 -la pérdida de detalle fino nunca
    // es perceptible en algo que se está desvaneciendo-, nunca en la capa
    // ENTRANTE ni en reposo (calidad completa restaurada apenas termina de
    // desvanecerse y se desmonta).
    void main() {
      vec2 uvLarge = vUv * 3.0 + vec2(uTime * 0.015, uTime * 0.008);
      float nLarge = fbm(uvLarge);

      float nFine = nLarge;
      if (uSimplified < 0.5) {
        vec2 uvFine = vUv * 9.0 + vec2(-uTime * 0.05, uTime * 0.035);
        nFine = fbm(uvFine);
      }

      float n = mix(nLarge, nFine, 0.3);

      vec3 darkTone = uColor * 0.35;
      vec3 lightTone = mix(uColor, vec3(1.0), 0.45);
      vec3 color = mix(darkTone, uColor, smoothstep(0.2, 0.55, nLarge));
      color = mix(color, lightTone, smoothstep(0.6, 0.9, nLarge) * nFine);

      float alpha = smoothstep(0.25, 0.85, n) * uOpacity * uFade;
      gl_FragColor = vec4(color, alpha);
    }
  `
)

// aurora: bandas de color onduladas (Tierra/Neptuno). Distinto del haze en
// técnica (seno + warp fbm formando una cortina vertical, no una nube
// difusa) y en forma (plano alto y angosto con caída vertical, no un
// cuadrado uniforme).
const AuroraMaterial = shaderMaterial(
  { uTime: 0, uColor: new THREE.Color('#8FD3FF'), uOpacity: 0.55, uFade: 1, uSimplified: 0 },
  `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  `
    uniform float uTime;
    uniform vec3 uColor;
    uniform float uOpacity;
    uniform float uFade;
    uniform float uSimplified;
    varying vec2 vUv;

    ${NOISE_GLSL}

    // Fase 50: mismo criterio que NebulaMaterial -uSimplified salta el
    // fbm() de warp (queda una onda seno lisa, sin distorsión) solo en la
    // capa SALIENTE de un crossfade, mientras se desvanece.
    void main() {
      vec2 uv = vUv;
      float warp = 0.0;
      if (uSimplified < 0.5) {
        warp = fbm(vec2(uv.x * 2.2, uv.y * 1.4 + uTime * 0.05)) * 2.0;
      }
      float band = sin(uv.x * 8.0 + warp + uTime * 0.6);
      float curtain = smoothstep(0.15, 1.0, band * 0.5 + 0.5);
      float vertical = smoothstep(0.0, 0.35, uv.y) * smoothstep(1.0, 0.55, uv.y);
      float alpha = curtain * vertical * uOpacity * uFade;
      gl_FragColor = vec4(uColor, alpha);
    }
  `
)

extend({ StarFieldMaterial, NebulaMaterial, AuroraMaterial })

// Fase 34 (galaxia): antes `sizes[i] = Math.random() * 1.8 + 0.3` repartía
// el tamaño de forma UNIFORME entre 0.3 y 2.1 -sin sesgo, así que "estrellas
// grandes" y "chicas" aparecían más o menos por igual, sin la sensación real
// de un campo con muchas estrellas de fondo chicas y unas pocas grandes en
// primer plano-. Ahora el 85% cae en un rango chico (0.2-0.8) y el 15%
// restante en uno grande (1.4-3.0): mismo shader (StarFieldMaterial, sin
// tocar), mismo atributo `size`, solo cambia CÓMO se reparten los valores
// que ya recibía. `vAlpha = clamp(size, 0.3, 1.0)` en el shader ya ataba el
// brillo al tamaño -con este nuevo reparto, esa misma línea alcanza para dar
// también variedad de brillo real (chicas tenues, grandes a brillo pleno)
// sin agregar un atributo nuevo ni tocar el GLSL -que RingField/ErraticField
// comparten, y esta fase no debía tocar nada fuera del StarField-.
function generateStarField(count) {
  const positions = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const radius = STAR_FIELD_MIN_RADIUS + Math.random() * (STAR_FIELD_MAX_RADIUS - STAR_FIELD_MIN_RADIUS)
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta)
    positions[i * 3 + 2] = radius * Math.cos(phi)
    // 3ª revisión: el reparto 85/15 anterior (chicas 0.2-0.8, grandes
    // 1.4-3.0) todavía se leía parejo porque los dos rangos quedaban
    // demasiado cerca en pantalla. Ahora la mayoría es claramente MÁS chica
    // y tenue (92%, 0.15-0.5) y la minoría claramente más grande y brillante
    // (8%, 2.2-4.2): el salto de escala entre los dos grupos es lo que
    // produce la lectura de profundidad ("unas cerca, otras muy lejos"), no
    // el tamaño absoluto de ninguno de los dos. El shader ya ata el alpha al
    // size (vAlpha = clamp(size, 0.3, 1.0)), así que las chicas -ahora casi
    // todas por debajo de 0.3- caen al alpha mínimo y quedan de fondo,
    // mientras las grandes saturan a 1.0 y destacan: el contraste de brillo
    // sale gratis del mismo cambio, sin tocar el GLSL.
    sizes[i] = Math.random() < 0.92 ? 0.15 + Math.random() * 0.35 : 2.2 + Math.random() * 2
  }
  return [positions, sizes]
}

// Campo de estrellas tenue y constante (no crossfadea, no cambia de color):
// evita que el fondo quede vacío mientras dos capas de modo se cruzan.
function StarField({ count, speed, color = '#FFFFFF', fade }) {
  const pointsRef = useRef(null)
  const materialRef = useRef(null)
  const [positions, sizes] = useMemo(() => generateStarField(count), [count])

  useFrame((_, delta) => {
    pointsRef.current.rotation.y += speed * delta
    if (materialRef.current && fade) materialRef.current.uFade = fade.value
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-size" args={[sizes, 1]} />
      </bufferGeometry>
      <starFieldMaterial ref={materialRef} uColor={color} transparent depthWrite={false} />
    </points>
  )
}

// haze (Venus/Júpiter): plano con nube fbm difusa, igual que la nebulosa
// original de la Fase 4, ahora con velocidad propia del modo y uFade para el
// cross-fade.
function Nebula({ color, opacity, fade, speed, simplified = false }) {
  const materialRef = useRef(null)

  useFrame((state) => {
    materialRef.current.uTime = state.clock.elapsedTime * speed
    materialRef.current.uFade = fade.value
  })

  return (
    <mesh position={[0, 0, -80]}>
      <planeGeometry args={[400, 400, 1, 1]} />
      <nebulaMaterial
        ref={materialRef}
        uColor={color}
        uOpacity={opacity}
        uSimplified={simplified ? 1 : 0}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}

// aurora (Tierra/Neptuno): cortina de bandas onduladas, plano alto y angosto
// detrás del resto de la escena. `opacity` antes era un 0.55 fijo en el JSX;
// ahora es parámetro (Fase 31) para poder subirlo por planeta (PARTICLE_TUNING_BY_PLANET)
// sin tocar el shader.
function Aurora({ color, opacity = 0.55, fade, speed, simplified = false }) {
  const materialRef = useRef(null)

  useFrame((state) => {
    materialRef.current.uTime = state.clock.elapsedTime * speed
    materialRef.current.uFade = fade.value
  })

  return (
    <mesh position={[0, 0, -70]}>
      <planeGeometry args={[420, 260, 1, 1]} />
      <auroraMaterial
        ref={materialRef}
        uColor={color}
        uOpacity={opacity}
        uSimplified={simplified ? 1 : 0}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}

function generateErraticField(count, minRadius, maxRadius) {
  const positions = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const seeds = new Float32Array(count)
  const velocities = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const radius = minRadius + Math.random() * (maxRadius - minRadius)
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta)
    positions[i * 3 + 2] = radius * Math.cos(phi)
    sizes[i] = Math.random() * 0.9 + 0.3
    seeds[i] = Math.random() * Math.PI * 2

    const dirTheta = Math.random() * Math.PI * 2
    const dirPhi = Math.acos(2 * Math.random() - 1)
    velocities[i * 3] = Math.sin(dirPhi) * Math.cos(dirTheta)
    velocities[i * 3 + 1] = Math.sin(dirPhi) * Math.sin(dirTheta)
    velocities[i * 3 + 2] = Math.cos(dirPhi)
  }
  return { positions, sizes, seeds, velocities }
}

// dust/storm (Marte y disponible para futuros usos): partículas pequeñas y
// densas con una caminata errática modulada por una envolvente de "ráfaga"
// por partícula (cada una con su propia fase), en vez de una rotación rígida
// como el resto de los sistemas de puntos. jitter/burstFrequency/count son
// lo único que distingue dust (calmo) de storm (rápido y caótico): misma
// técnica, sensación deliberadamente distinta.
function ErraticField({ color, fade, speed, count, jitter, burstFrequency, minRadius = 8, maxRadius = 34 }) {
  const pointsRef = useRef(null)
  const materialRef = useRef(null)
  const { positions, sizes, seeds, velocities } = useMemo(
    () => generateErraticField(count, minRadius, maxRadius),
    [count, minRadius, maxRadius],
  )

  useFrame((state, delta) => {
    if (materialRef.current) materialRef.current.uFade = fade.value

    const posAttr = pointsRef.current.geometry.attributes.position
    const arr = posAttr.array
    const t = state.clock.elapsedTime

    for (let i = 0; i < count; i++) {
      const burst = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * burstFrequency + seeds[i])) ** 3
      const step = speed * delta * (6 + burst * jitter * 20)
      const ix = i * 3
      arr[ix] += velocities[ix] * step
      arr[ix + 1] += velocities[ix + 1] * step
      arr[ix + 2] += velocities[ix + 2] * step

      const x = arr[ix]
      const y = arr[ix + 1]
      const z = arr[ix + 2]
      const dist = Math.sqrt(x * x + y * y + z * z)
      if (dist > maxRadius || dist < minRadius * 0.5) {
        const radius = minRadius + Math.random() * (maxRadius - minRadius)
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(2 * Math.random() - 1)
        arr[ix] = radius * Math.sin(phi) * Math.cos(theta)
        arr[ix + 1] = radius * Math.sin(phi) * Math.sin(theta)
        arr[ix + 2] = radius * Math.cos(phi)
      }
    }
    posAttr.needsUpdate = true
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-size" args={[sizes, 1]} />
      </bufferGeometry>
      <starFieldMaterial ref={materialRef} uColor={color} transparent depthWrite={false} />
    </points>
  )
}

function generateRing(count, innerRadius, outerRadius, thickness) {
  const positions = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const radius = innerRadius + Math.random() * (outerRadius - innerRadius)
    const angle = Math.random() * Math.PI * 2
    positions[i * 3] = Math.cos(angle) * radius
    positions[i * 3 + 1] = (Math.random() - 0.5) * thickness
    positions[i * 3 + 2] = Math.sin(angle) * radius
    sizes[i] = Math.random() * 0.7 + 0.3
  }
  return [positions, sizes]
}

const RING_INNER_RADIUS = 12
const RING_OUTER_RADIUS = 19
const RING_THICKNESS = 0.5
const RING_TILT = -0.3
const RING_COUNT = 1400

// rings (Saturno): anillo plano de partículas orbitando en un plano fijo
// (ligeramente inclinado, como el real) alrededor del centro de la escena,
// en vez de la cáscara esférica que usa StarField.
function RingField({ color, fade, speed, count = RING_COUNT }) {
  const groupRef = useRef(null)
  const materialRef = useRef(null)
  const [positions, sizes] = useMemo(
    () => generateRing(count, RING_INNER_RADIUS, RING_OUTER_RADIUS, RING_THICKNESS),
    [count],
  )

  useFrame((_, delta) => {
    groupRef.current.rotation.y += speed * delta
    if (materialRef.current) materialRef.current.uFade = fade.value
  })

  return (
    <group ref={groupRef} position={[0, 0, -30]} rotation={[RING_TILT, 0, 0]}>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-size" args={[sizes, 1]} />
        </bufferGeometry>
        <starFieldMaterial ref={materialRef} uColor={color} transparent depthWrite={false} />
      </points>
    </group>
  )
}

// `intensity` (Fase 31, default 1 = comportamiento previo): multiplicador
// por planeta sobre la opacidad (haze/aurora) o la densidad de partículas
// (dust/storm) de ESTE modo -nunca cambia qué técnica se usa, solo cuánto se
// nota-. rings/coldStars no lo reciben: ningún planeta actual necesitó
// ajustarlos.
//
// Fase 50: `reducedQuality` -solo `true` para la capa SALIENTE de un
// crossfade (ver SpaceBackground más abajo), nunca para la entrante ni en
// reposo- recorta densidad de partículas (~35% del conteo normal en
// dust/storm/rings/coldStars) y activa `uSimplified` en los shaders de
// haze/aurora. Hallazgo real de esta fase, medido con Playwright antes de
// tocar código: clickear varios planetas seguidos en el rail (menos de
// TRANSITION_DURATION entre cada uno, plausible con un usuario apurado)
// nunca deja que un crossfade anterior termine de asentarse, así que casi
// todo el tiempo hay DOS capas de partículas/shader completas montadas a la
// vez -confirmado el peor caso medido de toda la auditoría, ~144fps de techo
// (headless, sin cap real de framerate) cayendo a ~46fps durante una racha
// de cambios de planeta, muy por debajo del resto de las interacciones
// medidas (scroll, toggle Sol/Luna)-. Reducir específicamente la capa que
// de todos modos se está desvaneciendo a invisible es la mitigación de
// menor riesgo visual: para cuando termina su fade y se desmonta, la capa
// entrante ya está a calidad completa, así que en reposo NADA cambia.
// Fase 50 (Android viejo): `lowEndQuality` recorta la densidad de partículas
// de forma PERMANENTE (no solo mientras una capa se desvanece, a diferencia
// de `reducedQuality` arriba -ambos multiplicadores se combinan si un
// crossfade cae en gama baja: 0.35 * 0.45, la capa saliente queda todavía
// más liviana-). 0.45 en vez del 0.35 de `reducedQuality`: acá es la densidad
// de TODO momento, no solo de una capa que ya se está desvaneciendo a
// invisible, así que no puede recortar tan agresivo sin notarse en reposo.
const LOW_END_COUNT_SCALE = 0.45

function AtmosphereLayer({
  mode,
  color,
  fade,
  speedMultiplier,
  starDensity,
  nebulaOpacity,
  intensity = 1,
  reducedQuality = false,
  lowEndQuality = false,
}) {
  const speed = (MODE_SPEED[mode] ?? MODE_SPEED.coldStars) * speedMultiplier
  const countScale = (reducedQuality ? 0.35 : 1) * (lowEndQuality ? LOW_END_COUNT_SCALE : 1)

  switch (mode) {
    case 'haze':
      return <Nebula color={color} opacity={nebulaOpacity * intensity} fade={fade} speed={speed} simplified={reducedQuality} />
    case 'aurora':
      return <Aurora color={color} opacity={0.55 * intensity} fade={fade} speed={speed} simplified={reducedQuality} />
    case 'dust':
      return (
        <ErraticField
          color={color}
          fade={fade}
          speed={speed}
          count={Math.round(500 * intensity * countScale)}
          jitter={0.6}
          burstFrequency={0.8}
        />
      )
    case 'storm':
      return (
        <ErraticField
          color={color}
          fade={fade}
          speed={speed}
          count={Math.round(900 * intensity * countScale)}
          jitter={1.6}
          burstFrequency={2.2}
        />
      )
    case 'rings':
      return <RingField color={color} fade={fade} speed={speed} count={Math.round(RING_COUNT * countScale)} />
    case 'coldStars':
    default:
      return <StarField count={Math.round(starDensity * countScale)} speed={speed} color={color} fade={fade} />
  }
}

// Cross-fade de modo (Fase 14): solo dos capas conviven a la vez (la
// saliente y la entrante), montadas juntas mientras dura la transición y
// desmontada la saliente al terminar. Mismo timing que ThemeProvider (Fase
// 2/13, TRANSITION_DURATION/EASE importados, no duplicados a mano) para que
// el fondo cambie exactamente en sincronía con las CSS variables del tema.
// Fase 31: intensity/extraGlowStars/glowColor viajan por planeta igual que
// mode/color -cada snapshot de capa (saliente/entrante) guarda los suyos
// propios, así la saliente sigue desvaneciéndose con SU intensidad vieja en
// vez de saltar a la nueva a mitad de crossfade.
function useCrossfadeLayers(mode, color, intensity, extraGlowStars, glowColor) {
  const [current, setCurrent] = useState(() => ({
    key: 0,
    mode,
    color,
    intensity,
    extraGlowStars,
    glowColor,
    fade: { value: 1 },
  }))
  const [previous, setPrevious] = useState(null)
  const keyRef = useRef(1)
  const signatureRef = useRef(`${mode}|${color}|${intensity}|${extraGlowStars}|${glowColor}`)

  useEffect(() => {
    const signature = `${mode}|${color}|${intensity}|${extraGlowStars}|${glowColor}`
    if (signature === signatureRef.current) return
    signatureRef.current = signature

    setCurrent((outgoing) => {
      setPrevious(outgoing)
      gsap.to(outgoing.fade, {
        value: 0,
        duration: TRANSITION_DURATION,
        ease: TRANSITION_EASE,
        onComplete: () => setPrevious((p) => (p === outgoing ? null : p)),
      })

      const fade = { value: 0 }
      gsap.to(fade, { value: 1, duration: TRANSITION_DURATION, ease: TRANSITION_EASE })
      return { key: keyRef.current++, mode, color, intensity, extraGlowStars, glowColor, fade }
    })
  }, [mode, color, intensity, extraGlowStars, glowColor])

  return previous ? [previous, current] : [current]
}

// Fase 31: capa secundaria opcional de puntos tenues con el colorGlow del
// planeta -mismo StarField que la capa base constante (BASE_STAR_COUNT/
// STAR_FIELD_MIN/MAX_RADIUS), no una técnica nueva-, para sumar sensación de
// atmósfera activa en los planetas que se sentían planos (Urano/Neptuno,
// ver PARTICLE_TUNING_BY_PLANET). Comparte el `fade` de su capa: entra/sale
// en el mismo crossfade que el modo principal, nunca aparece de golpe.
const EXTRA_GLOW_STAR_COUNT = 220
const EXTRA_GLOW_STAR_SPEED_BOOST = 1.4

// ---------------------------------------------------------------------
// Fase 34 (galaxia): capa aditiva nueva, gateada por `showGalaxy` (ver
// SpaceBackground más abajo) -Hero.jsx y Footer.jsx la activan, todo lo
// demás sigue exactamente igual que antes de esta fase-. Vive aparte del
// resto del archivo (StarField/Nebula/Aurora/ErraticField/RingField de
// arriba) a propósito: ninguno de esos se toca ni se comparte con esta capa,
// cero riesgo de que un ajuste acá cambie algo que ya funcionaba.
// ---------------------------------------------------------------------

const GALAXY_RADIUS = 400
const GALAXY_SEGMENTS = [48, 32]
// 0.00002 * delta (~0.016 en 60fps) -> unos 0.0000003 rad/frame: a propósito
// casi imperceptible salvo en sesiones largas, tal como pide el prompt.
const GALAXY_ROTATION_SPEED = 0.00002

// Fase 34 (corrección post-entrega): el material usaba el color base de la
// textura sin ningún tinte (blanco de fábrica), así que la Vía Láctea se
// veía a brillo/color plenos en vez de "de fondo" -el promedio de la
// textura entera SÍ es oscuro (~17/255 en los 3 canales, medido con sharp),
// pero la porción que efectivamente queda encuadrada en cámara puede caer
// justo sobre la banda brillante, y sin tinte esa banda se pinta a su
// intensidad original de foto, no atenuada. `color` multiplica cada texel
// (comportamiento estándar de `map` + `color` en Three.js), así que un tinte
// oscuro atenúa TODA la esfera de forma pareja sin tocar el contraste
// relativo entre la banda y el cielo negro de alrededor.
//
// 3ª revisión: con #2a2a3a la banda quedó tan atenuada que directamente no
// se distinguía. Subirlo a secas habría devuelto el problema original (color
// dominando), así que el brillo y la saturación se atacaron por separado:
// la TEXTURA se regeneró desde milkyway.jpg desaturada al 35% con sharp
// -medido después: los 3 canales quedaron en 17.1/17.0/17.1 de promedio,
// prácticamente monocromo-, y recién entonces se subió el tinte a #5a5a62
// (~2.1x más brillo que #2a2a3a). Resultado: la banda vuelve a leerse como
// textura gris con apenas matiz -lo que muestra la referencia- en vez de
// desaparecer o volver a teñir la escena. Un tinte neutro sobre una textura
// saturada NO habría alcanzado: `color` multiplica, no desatura, así que el
// matiz original de la foto habría vuelto junto con el brillo.
//
// Ajuste final: de #5a5a62 a #48484e (~0.8x) para que la galaxia ceda un
// poco de presencia y el planeta protagonista resalte más. Se baja el
// TINTE, no la opacidad del material: la esfera es la que tapa el 100% del
// frustum (es el "cielo" de la escena), así que hacerla transparente
// dejaría ver el negro del canvas por detrás en vez de atenuarla -mismo
// resultado aparente en este caso puntual, pero conceptualmente sería un
// cielo con agujeros; multiplicar el tinte la oscurece de forma pareja
// manteniéndola opaca.
const GALAXY_TINT = '#48484e'

// Esfera envolvente enorme con la Vía Láctea como textura -side: BackSide
// para verse desde ADENTRO (la cámara de Hero/Footer vive siempre muy cerca
// del origen, radio 300-500 la deja siempre muy por detrás de cualquier
// otra cosa en escena: el StarField más lejano llega a 100, las nebulosas
// nuevas de abajo no pasan de -220).
function GalaxySphere({ texture }) {
  const meshRef = useRef(null)

  useFrame((_, delta) => {
    if (meshRef.current) meshRef.current.rotation.y += GALAXY_ROTATION_SPEED * delta
  })

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[GALAXY_RADIUS, ...GALAXY_SEGMENTS]} />
      <meshBasicMaterial map={texture} color={GALAXY_TINT} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  )
}

// Fase 34 (corrección post-entrega): 2 problemas juntos en la entrega
// original, no uno solo.
//
// (1) Blending: con AdditiveBlending las 3 nebulosas SUMAN su color sobre lo
// que ya está pintado sin techo real -aunque cada una individualmente esté
// en 0.10-0.20 de opacidad, la superposición de las 3 (más la galaxia de
// fondo) fácilmente empuja pantallas enteras a un gris-lavanda parejo en vez
// de leerse como acentos puntuales-. El primer intento de esta fase comparó
// additive contra normal y prefirió additive porque "se veía como resplandor
// y no como mancha sucia" -cierto en aislado, pero esa comparación nunca
// puso a prueba el criterio real (¿domina el negro o domina el color?), así
// que la lectura fue incompleta. Con NormalBlending (default de three.js) el
// alpha del PNG SÍ actúa como techo real de opacidad.
//
// (2) Tamaño y posición: los 3 planos (480-560 unidades) a esas profundidades
// cubrían de sobra el frustum completo de la cámara -y los 3 centrados en el
// mismo (x=0, y=0)-, así que aunque el blending hubiera estado bien, las 3
// nebulosas se superponían exactamente en el centro de la pantalla como un
// filtro de pantalla completa, no como manchas localizadas. Ahora son mucho
// más chicas y cada una tiene su propio desplazamiento en X/Y -distinta
// posición en el encuadre, no solo distinta profundidad- para que se lean
// como acentos puntuales distribuidos, tal como pide el criterio de
// aceptación de esta fase.
// Fase 34 (2ª revisión, contra imagen de referencia del usuario): las
// texturas .webp de las nebulosas ya NO son el PNG fotográfico crudo -se
// regeneraron desde los .png originales aplicando un falloff radial de alpha
// (smoothstep, 100% en el centro -> 0 en el 95% del radio) + blur(6) con
// sharp-. El contenido fotográfico llegaba casi opaco (alpha ~240-255) hasta
// bordes internos definidos, y eso es lo que se leía como "imagen pegada"
// aunque el alpha del borde del PLANO ya fuera 0: la silueta interna de la
// foto actuaba de borde perceptible. Con el falloff radial horneado en la
// textura, cada nebulosa es un manchón que se disuelve gradualmente sin
// ninguna frontera reconocible -humo, no sticker-, sin costo en runtime
// (sigue siendo meshBasicMaterial + PNG, nada de shaders nuevos).
// Opacidades al piso del rango 0.10-0.20 del prompt original: en la
// referencia el color es apenas un acento, el negro domina ~85-90%.
// 3ª revisión — la rosa no se distinguía. La textura NO era el problema
// (medida con sharp: brillo efectivo lum*alpha 28, entre la azul 36 y la
// morada 23, o sea perfectamente visible en aislado). Eran 3 cosas sumadas:
// estaba en la opacidad más baja de las 3 (0.10), en la profundidad más
// lejana (-230 -> menor tamaño aparente) y, sobre todo, centrada abajo
// (x:-15, y:-75) que es JUSTO donde se montan el planeta protagonista y el
// titular del Hero -o sea que la poca que se veía quedaba tapada-. Se la
// movió a la derecha-abajo (zona libre, ninguna otra nebulosa ahí), se le
// acercó la profundidad y se le igualó la opacidad a sus hermanas.
// Opacidades por debajo del rango 0.10-0.20 del prompt original a propósito:
// medido contra la referencia sobre las franjas laterales del encuadre
// (fondo puro, sin planeta ni titular que contaminen la muestra), la
// referencia es 99.1% casi-negro y con 0.11-0.12 el resultado daba 92.8%
// -o sea las nebulosas seguían teniendo bastante más presencia que el
// objetivo, justo lo que reportó el usuario-. A 0.07 el color queda como
// insinuación en 3 zonas, que es lo que muestra la referencia.
const NEBULA_LAYERS = [
  { key: 'azul', x: -95, y: 55, depth: -150, size: 170, rotationSpeed: 0.0002, opacity: 0.07 },
  { key: 'morada', x: 110, y: 25, depth: -190, size: 190, rotationSpeed: 0.0003, opacity: 0.07 },
  { key: 'rosa', x: 95, y: -80, depth: -165, size: 175, rotationSpeed: 0.0001, opacity: 0.07 },
]

function NebulaPlane({ texture, x, y, depth, size, rotationSpeed, opacity }) {
  const meshRef = useRef(null)

  useFrame((_, delta) => {
    if (meshRef.current) meshRef.current.rotation.z += rotationSpeed * delta
  })

  return (
    <mesh ref={meshRef} position={[x, y, depth]}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.NormalBlending}
        toneMapped={false}
      />
    </mesh>
  )
}

function NebulaLayer({ textures }) {
  return (
    <>
      {NEBULA_LAYERS.map((cfg, i) => (
        <NebulaPlane
          key={cfg.key}
          texture={textures[i]}
          x={cfg.x}
          y={cfg.y}
          depth={cfg.depth}
          size={cfg.size}
          rotationSpeed={cfg.rotationSpeed}
          opacity={cfg.opacity}
        />
      ))}
    </>
  )
}

// Space dust (opcional -incluido, ver checkpoint de performance en
// CLAUDE.md §12): reutiliza el StarField que ya existe (mismo criterio que
// extraGlowStars, Fase 31: "mismo StarField, no una técnica nueva") en vez
// de un sistema de partículas aparte -mismo shader, mismo componente, solo
// otro color/cantidad/velocidad-. `speed` mucho menor que BASE_STAR_SPEED
// para que se sienta casi quieto en comparación con el StarField base.
const SPACE_DUST_COUNT = 200
const SPACE_DUST_COLOR = '#FFD79A'
const SPACE_DUST_SPEED = BASE_STAR_SPEED * 0.12

// Agrupa las 4 texturas (galaxia + 3 nebulosas) en un solo useTexture y les
// aplica sRGB -mismo motivo/patrón que Hero.jsx y SolarSystem.jsx: el
// renderer de R3F emite sRGB, sin esto las texturas se ven lavadas/oscuras-,
// mutando vía `tex.x` dentro de un forEach (nunca el valor devuelto por el
// hook directamente) para no disparar la regla de lint
// react-hooks/immutability (mismo hallazgo que ya documentó la Fase 30).
function GalaxyLayer({ speed }) {
  const tex = useTexture({
    galaxy: galaxyTexture,
    azul: nebulaBlueTexture,
    morada: nebulaPurpleTexture,
    rosa: nebulaPinkTexture,
  })

  useLayoutEffect(() => {
    ;[tex.galaxy, tex.azul, tex.morada, tex.rosa].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace
    })
  }, [tex])

  return (
    <>
      {/* Fase 34 (corrección post-entrega): explícito en vez de confiar en
          que la esfera de la galaxia tape el 100% del view -que ya lo hace,
          radio 400 vs. cámara siempre cerca del origen-, para que el negro
          real sea el clear color del propio Canvas y no dependa de que la
          esfera termine de cargar (attach="background" apunta a scene.background
          sin importar en qué punto del árbol esté este <color>, patrón
          estándar de R3F). Solo dentro de esta capa gateada por showGalaxy,
          nunca afecta a un SpaceBackground sin la galaxia activada. */}
      <color attach="background" args={['#000000']} />
      <GalaxySphere texture={tex.galaxy} />
      <NebulaLayer textures={[tex.azul, tex.morada, tex.rosa]} />
      <StarField count={SPACE_DUST_COUNT} speed={SPACE_DUST_SPEED * speed} color={SPACE_DUST_COLOR} />
    </>
  )
}

export function SpaceBackground({
  starDensity = 2000,
  speed = 1,
  dominantColor = '#8C8C8C',
  particleMode = 'coldStars',
  nebulaOpacity = 0.4,
  intensity = 1,
  extraGlowStars = false,
  glowColor,
  // Fase 34: default false a propósito -SpaceBackground hoy solo lo montan
  // Hero.jsx y Footer.jsx (los únicos 2 consumers reales en todo el
  // proyecto), y son los únicos que lo pasan en true. Cualquier uso futuro
  // de SpaceBackground que no lo pase explícitamente queda exactamente
  // igual que antes de esta fase, sin la esfera de galaxia/nebulosas/dust.
  showGalaxy = false,
  // Fase 50 (Android viejo): default false -desktop/gama alta no cambia en
  // absoluto-. En true (Hero.jsx/Footer.jsx pasan isLowEndDevice acá): la
  // esfera de galaxia + 3 nebulosas (GalaxyLayer, la escena más pesada de
  // todo el proyecto según la propia Fase 36/CLAUDE.md §12) se desactiva por
  // completo sin importar `showGalaxy`, y las densidades de partículas base/
  // por modo se recortan a LOW_END_COUNT_SCALE de forma permanente (no solo
  // mientras crossfadea, como ya hacía `reducedQuality`).
  lowEndQuality = false,
}) {
  const layers = useCrossfadeLayers(particleMode, dominantColor, intensity, extraGlowStars, glowColor)
  const baseStarCount = Math.round(BASE_STAR_COUNT * (lowEndQuality ? LOW_END_COUNT_SCALE : 1))

  return (
    <group>
      {showGalaxy && !lowEndQuality && (
        <Suspense fallback={null}>
          <GalaxyLayer speed={speed} />
        </Suspense>
      )}
      <StarField count={baseStarCount} speed={BASE_STAR_SPEED * speed} color={BASE_STAR_COLOR} />
      {layers.map((layer, i) => {
        // Fase 50: cuando conviven 2 capas (crossfade en curso), la de
        // índice 0 es siempre la SALIENTE (`useCrossfadeLayers` devuelve
        // `[previous, current]`) -la única que recibe `reducedQuality-, y
        // también se salta por completo su `extraGlowStars` (capa
        // "bonus" de puntos tenues, prescindible mientras se desvanece).
        const isOutgoing = layers.length === 2 && i === 0
        return (
          <group key={layer.key}>
            <AtmosphereLayer
              mode={layer.mode}
              color={layer.color}
              fade={layer.fade}
              speedMultiplier={speed}
              starDensity={starDensity}
              nebulaOpacity={nebulaOpacity}
              intensity={layer.intensity}
              reducedQuality={isOutgoing}
              lowEndQuality={lowEndQuality}
            />
            {layer.extraGlowStars && !isOutgoing && (
              <StarField
                count={Math.round(EXTRA_GLOW_STAR_COUNT * (lowEndQuality ? LOW_END_COUNT_SCALE : 1))}
                speed={BASE_STAR_SPEED * speed * EXTRA_GLOW_STAR_SPEED_BOOST}
                color={layer.glowColor ?? layer.color}
                fade={layer.fade}
              />
            )}
          </group>
        )
      })}
    </group>
  )
}
