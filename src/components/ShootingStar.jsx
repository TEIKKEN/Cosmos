// Fase 33: efecto ambiental global, independiente de cualquier sección -vive
// en App.jsx junto a Cursor/Scrollbar, no dentro de <main>-. Dispara una
// estrella fugaz a un delay aleatorio entre 20-30s con un setTimeout
// RECURSIVO (nunca setInterval): cada disparo agenda su propio próximo delay
// aleatorio, así el período nunca se repite exacto y no hay drift si un
// timeout tarda de más.
//
// Cada estrella es un <div> creado imperativamente (no estado de React por
// estrella): con un disparo cada 20-30s y un vuelo de <1s, el costo de un
// ciclo de render de React por estrella no se justifica frente a
// crear/animar/remover un elemento a mano -mismo criterio de "imperativo
// cuando el efecto es puramente visual y efímero" que ya usa este proyecto
// en otros lados (ej. el track del Carrusel, Fase 29, no recrea nodos React
// por frame de arrastre).
import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useAudioStore } from '../theme/useAudioStore'
import './ShootingStar.css'

const MIN_DELAY_MS = 20000
const MAX_DELAY_MS = 30000
const MIN_DURATION_S = 0.6
const MAX_DURATION_S = 1

// Diagonal base en grados, convención de pantalla (0° = derecha, 90° =
// abajo, rotación en sentido horario -misma convención que CSS rotate()-):
// 45°/135° son las clásicas "hacia abajo-derecha"/"hacia abajo-izquierda".
// La variación aleatoria (20-40°, con signo también aleatorio) es lo que
// evita que sea siempre la misma diagonal exacta.
const BASE_ANGLES_DEG = [45, 135]
const MIN_ANGLE_VARIATION_DEG = 20
const MAX_ANGLE_VARIATION_DEG = 40

function randomBetween(min, max) {
  return min + Math.random() * (max - min)
}

function pickTrajectory() {
  const vw = window.innerWidth
  const vh = window.innerHeight

  const goingRight = Math.random() < 0.5
  const baseAngle = goingRight ? BASE_ANGLES_DEG[0] : BASE_ANGLES_DEG[1]
  const variation = randomBetween(MIN_ANGLE_VARIATION_DEG, MAX_ANGLE_VARIATION_DEG) * (Math.random() < 0.5 ? 1 : -1)
  const angleDeg = baseAngle + variation
  const angleRad = (angleDeg * Math.PI) / 180

  // Punto de inicio sobre el borde superior -"esquina superior" del prompt,
  // el x exacto siempre varía-: si la diagonal va hacia la derecha arranca
  // en la mitad izquierda de ese borde (y viceversa si va hacia la
  // izquierda), para que el recorrido visible dentro del viewport sea largo
  // en vez de salir casi de inmediato por el costado más cercano.
  const startX = goingRight ? randomBetween(0, vw * 0.5) : randomBetween(vw * 0.5, vw)
  const startY = -40

  const diagonal = Math.sqrt(vw * vw + vh * vh)
  const distance = diagonal * randomBetween(0.3, 0.5)

  return {
    startX,
    startY,
    endX: startX + Math.cos(angleRad) * distance,
    endY: startY + Math.sin(angleRad) * distance,
    angleDeg,
    duration: randomBetween(MIN_DURATION_S, MAX_DURATION_S),
  }
}

function spawnStar(layer) {
  const { startX, startY, endX, endY, angleDeg, duration } = pickTrajectory()

  const star = document.createElement('div')
  star.className = 'shooting-star'
  layer.appendChild(star)

  // transform-origin: left center (ShootingStar.css) -> la estela
  // (::before) se dibuja hacia la izquierda EN EL ESPACIO LOCAL del
  // elemento, así que rotarlo entero a angleDeg la deja apuntando
  // exactamente en la dirección opuesta al recorrido, sin calcular su
  // propio ángulo por separado.
  gsap.set(star, { x: startX, y: startY, rotation: angleDeg, opacity: 0 })

  // Fase 49: el efecto de sonido se dispara en el mismo tick que la
  // timeline visual arranca (nunca antes, nunca en un callback separado con
  // su propio delay) -mismo criterio de "sin lag perceptible" que pide el
  // prompt-. `playShootingStar` ya respeta `isMuted` internamente.
  useAudioStore.getState().playShootingStar()

  const tl = gsap.timeline({ onComplete: () => star.remove() })
  tl.to(star, { x: endX, y: endY, duration, ease: 'none' }, 0)
  // Fade in muy rápido (~10% del recorrido) + fade out en el último ~30%,
  // ambos en paralelo con el mismo tween de posición (misma línea de
  // tiempo, t=0), para que nunca corte de golpe ni al aparecer ni al irse.
  tl.to(star, { opacity: 1, duration: duration * 0.1, ease: 'power1.out' }, 0)
  tl.to(star, { opacity: 0, duration: duration * 0.3, ease: 'power1.in' }, duration * 0.7)
}

export function ShootingStar() {
  const layerRef = useRef(null)
  const timeoutIdRef = useRef(null)

  useEffect(() => {
    const layer = layerRef.current

    const scheduleNext = () => {
      timeoutIdRef.current = window.setTimeout(() => {
        spawnStar(layer)
        scheduleNext()
      }, randomBetween(MIN_DELAY_MS, MAX_DELAY_MS))
    }

    scheduleNext()

    return () => {
      window.clearTimeout(timeoutIdRef.current)
      layer.querySelectorAll('.shooting-star').forEach((el) => el.remove())
    }
  }, [])

  return <div className="shooting-star-layer" ref={layerRef} aria-hidden="true" />
}
