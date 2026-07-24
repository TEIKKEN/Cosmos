// Footer cinematográfico (Fase 20): cierre del viaje. Reutiliza SpaceBackground
// (Fase 4/14) igual que Hero pero en su variante más calma -velocidad y
// densidad bajas, "planetas lejanos" en vez del fondo vivo del arranque-,
// coherente con el resto del sitio: sigue al planeta activo (CLAUDE.md §8),
// solo que aquí siempre despacio, sea cual sea el modo.
import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
// GitBranch, no Github: esta versión pinneada de lucide-react (1.25.0, sin
// caret, no debe actualizarse sin indicación explícita) ya no exporta íconos
// de marca (Github/Twitter/etc.) -confirmado, no asumido: `Github` no existe
// en sus exports-. Elegido por el usuario ante esta limitación real.
import { GitBranch, Mail } from 'lucide-react'
import { SpaceBackground } from '../../three/SpaceBackground'
import { useThemeStore } from '../../theme/useThemeStore'
import { useDeviceStore } from '../../theme/useDeviceStore'
import { getParticleMode, getParticleTuning } from '../../theme/particleModes'
import './Footer.css'

gsap.registerPlugin(ScrollTrigger)

const LETTERS = 'COSMOS'.split('')

const FOOTER_BG_SPEED = 0.35 // multiplicador lento (Hero usa 1 en reposo)
const FOOTER_STAR_DENSITY = 500 // disperso vs. los 2000 default

// Deformación elástica: radio de influencia del cursor y amplitud máxima de
// cada propiedad. El rango final queda clampeado a [0.9, 1.15] como pide el
// prompt, no es solo la amplitud cruda (que podría pasarse con cursores muy
// cercanos a una letra).
// Fase 44: MAX_DIST escalado ~2x junto con el tamaño de letra (12rem/192px
// tope anterior -> 26rem/416px) -el radio de influencia es una distancia en
// PÍXELES, así que si la letra crece y el radio se queda fijo, el efecto se
// siente "encogido" relativo al tamaño real de cada letra (satura de golpe
// muy cerca del centro en vez de reaccionar en un área proporcional).
const MAX_DIST = 480
const MAX_SCALE_DELTA = 0.18
const MAX_SKEW_DEG = 8
const SPEED_NORMALIZER = 1.2 // px/ms de mouse para intensidad "máxima" por velocidad
const FOLLOW_DURATION = 0.5
const RESET_DURATION = 1.1
const RESET_EASE = 'elastic.out(1, 0.4)'

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export function Footer() {
  const sectionRef = useRef(null)
  const innerRef = useRef(null)
  const titleRef = useRef(null)
  const letterRefs = useRef([])
  const quickRefs = useRef([])
  const lastMouseRef = useRef({ x: 0, y: 0 })
  const lastMoveTimeRef = useRef(0)

  const colorPrimary = useThemeStore((state) => state.activePlanetData.colorPrimary)
  const colorGlow = useThemeStore((state) => state.activePlanetData.colorGlow)
  const planetId = useThemeStore((state) => state.activePlanetData.id)
  const isLowEndDevice = useDeviceStore((state) => state.isLowEndDevice)
  const particleMode = getParticleMode(planetId)
  // Fase 31: mismo ajuste fino por planeta que Hero.jsx -el desbalance vive
  // en la configuración compartida (particleModes.js), no en esta sección
  // puntual, así que se replica acá para que Marte no vuelva a sentirse
  // invasivo ni Urano/Neptuno vuelvan a verse planos en el cierre del sitio.
  const particleTuning = getParticleTuning(planetId)
  const backgroundColor = particleTuning.useGlowColor ? colorGlow : colorPrimary

  // Fase 50: mismo patrón que Hero.jsx (Fase 42) -DeferredMount (Fase 34)
  // solo gatea el MONTAJE inicial y nunca desmonta, así que sin esto el
  // <Canvas> del Footer seguiría con su `useFrame` corriendo para siempre
  // una vez montado, aunque el usuario haya vuelto a scrollear hacia
  // arriba hasta el Carrusel o el Hero. rootMargin generoso (600px, igual
  // que Hero): el objetivo es apagar bastante DESPUÉS de salir de pantalla,
  // nunca justo en el borde.
  const [isNearViewport, setIsNearViewport] = useState(true)
  useEffect(() => {
    const section = sectionRef.current
    if (!section) return undefined
    const observer = new IntersectionObserver(([entry]) => setIsNearViewport(entry.isIntersecting), {
      rootMargin: '600px 0px 600px 0px',
    })
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  // Un quickTo por letra y por propiedad (Fase 20): seguimiento suave del
  // mouse, nunca instantáneo -mismo criterio que el parallax de CameraRig
  // en Hero.jsx-. Se registran una sola vez; el mousemove solo les pasa
  // valores nuevos en cada evento.
  useEffect(() => {
    quickRefs.current = letterRefs.current.map((el) => {
      if (!el) return null
      return {
        scaleX: gsap.quickTo(el, 'scaleX', { duration: FOLLOW_DURATION, ease: 'power3.out' }),
        scaleY: gsap.quickTo(el, 'scaleY', { duration: FOLLOW_DURATION, ease: 'power3.out' }),
        skewX: gsap.quickTo(el, 'skewX', { duration: FOLLOW_DURATION, ease: 'power3.out' }),
        skewY: gsap.quickTo(el, 'skewY', { duration: FOLLOW_DURATION, ease: 'power3.out' }),
      }
    })
  }, [])

  // Zoom-out de entrada (Fase 20): la sección completa -fondo + contenido,
  // por eso se escala .footer-inner y no solo el texto- arranca a scale
  // 1.15 y se asienta en 1 a medida que se hace scroll, como si la nave se
  // alejara al llegar al final del viaje. scrub:true (no un número): debe
  // seguir el dedo/rueda 1:1, no arrastrarse detrás.
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        innerRef.current,
        { scale: 1.15 },
        {
          scale: 1,
          ease: 'none',
          scrollTrigger: { trigger: sectionRef.current, start: 'top bottom', end: 'top 40%', scrub: true },
        },
      )
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  // Distancia y dirección del cursor respecto al CENTRO de cada letra
  // (getBoundingClientRect por letra, no una posición global del bloque):
  // así cada una se deforma según su propia cercanía, no todas por igual.
  // La intensidad combina cercanía Y velocidad del mouse ("cercanía e
  // intensidad del movimiento" del prompt): un cursor quieto cerca deforma
  // poco; uno rápido cerca deforma al máximo.
  const handleMouseMove = (event) => {
    const now = performance.now()
    const dt = now - lastMoveTimeRef.current || 16
    const mouseDx = event.clientX - lastMouseRef.current.x
    const mouseDy = event.clientY - lastMouseRef.current.y
    const mouseSpeed = Math.hypot(mouseDx, mouseDy) / dt
    const speedFactor = clamp(mouseSpeed / SPEED_NORMALIZER, 0, 1)

    lastMouseRef.current = { x: event.clientX, y: event.clientY }
    lastMoveTimeRef.current = now

    letterRefs.current.forEach((el, i) => {
      const quick = quickRefs.current[i]
      if (!el || !quick) return

      const rect = el.getBoundingClientRect()
      const centerX = rect.left + rect.width / 2
      const centerY = rect.top + rect.height / 2
      const dx = event.clientX - centerX
      const dy = event.clientY - centerY
      const dist = Math.hypot(dx, dy)
      const proximity = Math.max(0, 1 - dist / MAX_DIST)
      const intensity = proximity * (0.4 + 0.6 * speedFactor)
      const nx = dist > 0.001 ? dx / dist : 0
      const ny = dist > 0.001 ? dy / dist : 0

      quick.scaleX(clamp(1 + intensity * MAX_SCALE_DELTA * nx, 0.9, 1.15))
      quick.scaleY(clamp(1 - intensity * MAX_SCALE_DELTA * ny * 0.8, 0.9, 1.15))
      quick.skewX(intensity * MAX_SKEW_DEG * ny)
      quick.skewY(intensity * MAX_SKEW_DEG * nx * 0.5)
    })
  }

  // Al salir el cursor, todas vuelven a su forma original con rebote tipo
  // goma (elastic.out): gsap.to normal, no quickTo -quickTo está pensado
  // para seguimiento continuo con una sola ease fija, no para este
  // rebote puntual con una ease completamente distinta-.
  const handleMouseLeave = () => {
    letterRefs.current.forEach((el) => {
      if (!el) return
      gsap.to(el, { scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, duration: RESET_DURATION, ease: RESET_EASE })
    })
  }

  return (
    <section className="footer" ref={sectionRef}>
      <div className="footer-inner" ref={innerRef}>
        <div className="footer-canvas-wrapper">
          <Canvas camera={{ position: [0, 0, 10], fov: 60 }} frameloop={isNearViewport ? 'always' : 'never'}>
            {/* Fase 44 (segunda numeración de esta fecha): showGalaxy=true
                (agregado en la Fase 36 para Hero Y Footer) se revierte acá
                -la referencia original de esta sección (Fase 20) es fondo
                negro simple + campo de estrellas base, sin galaxia ni
                nebulosas-. El prop sigue existiendo y activo en Hero.jsx sin
                cambios; acá simplemente se omite (default false en
                SpaceBackground.jsx). */}
            <SpaceBackground
              speed={FOOTER_BG_SPEED * particleTuning.speedMultiplier}
              dominantColor={backgroundColor}
              particleMode={particleMode}
              starDensity={FOOTER_STAR_DENSITY}
              intensity={particleTuning.intensity}
              extraGlowStars={particleTuning.extraGlowStars}
              glowColor={colorGlow}
              lowEndQuality={isLowEndDevice}
            />
          </Canvas>
        </div>

        <div className="footer-content">
          <div
            className="footer-title"
            ref={titleRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            {LETTERS.map((letter, i) => (
              <span className="footer-letter" key={i} ref={(el) => (letterRefs.current[i] = el)}>
                {letter}
              </span>
            ))}
          </div>

          {/* Columna "Proyecto" (Fase 20): el proyecto no tiene rutas/anclas
              reales todavía, y un <a href="#id"> real saltaría el scroll
              nativo del navegador ANTES de que Lenis pueda suavizarlo
              (CLAUDE.md §2, "nunca saltos") -placeholders hasta que haya
              routing real. La columna "Conecta" (Fase 44) SÍ son enlaces
              reales -GitHub y email-, por eso llevan target/rel propios en
              vez del mismo href="#" de arriba. */}
          <div className="footer-columns">
            <div className="footer-column">
              <span className="footer-column-title">Proyecto</span>
              <a href="#" className="footer-link" data-cursor="hover">Inicio</a>
              <a href="#" className="footer-link" data-cursor="hover">Explorar planetas</a>
              <a href="#" className="footer-link" data-cursor="hover">Comparador</a>
              <a href="#" className="footer-link" data-cursor="hover">Curiosidades</a>
            </div>

            <div className="footer-column">
              <span className="footer-column-title">Conecta</span>
              <a
                href="https://github.com/TEIKKEN/Cosmos"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-link footer-link-icon"
                aria-label="Repositorio en GitHub"
                data-cursor="hover"
              >
                <GitBranch size={16} strokeWidth={1.75} />
                GitHub
              </a>
              <a
                href="mailto:camilocuchitini@gmail.com"
                className="footer-link footer-link-icon"
                data-cursor="hover"
              >
                <Mail size={16} strokeWidth={1.75} />
                Email
              </a>
            </div>
          </div>

          <p className="footer-copyright">COSMOS — Un viaje cinematográfico por el Sistema Solar.</p>
        </div>
      </div>
    </section>
  )
}
