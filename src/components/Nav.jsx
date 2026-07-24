// Navegación global (Fase 26, CLAUDE.md §12/2026-07-21). Fase 28: el
// selector de planetas se mudó a PlanetRail.jsx (siempre visible, sin
// depender del menú) -este panel ya solo agrupa accesos a secciones que no
// están en el flujo inmediato de scroll. Fija en todo momento (position:
// fixed), nunca oculta la marca. Fase 28 también condiciona su montaje a
// que el Loader haya terminado (ver App.jsx) y hace fade-in al aparecer.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Menu, X, Volume2, VolumeX } from 'lucide-react'
import gsap from 'gsap'
import { useThemeStore } from '../theme/useThemeStore'
import { useAudioStore } from '../theme/useAudioStore'
import { LENIS_DURATION, lenisEasing } from '../hooks/useSmoothScroll'
import './Nav.css'

const SECTION_LINKS = [
  { id: 'solar-system', label: 'Sistema Solar' },
  { id: 'sun-moon', label: 'Sol y Luna' },
  { id: 'comparator', label: 'Comparador' },
  { id: 'trivia', label: 'Curiosidades' },
]

export function Nav() {
  const [isOpen, setIsOpen] = useState(false)
  const isMuted = useAudioStore((state) => state.isMuted)
  const toggleMute = useAudioStore((state) => state.toggleMute)

  const headerRef = useRef(null)
  const backdropRef = useRef(null)
  const panelRef = useRef(null)
  const timelineRef = useRef(null)

  // Timeline pausado una sola vez: abrir = play(), cerrar = reverse(). Así el
  // cierre también anima (translateX + fade) en vez de un display:none/block
  // instantáneo, y no hay que reconciliar mount/unmount del panel.
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set(panelRef.current, { xPercent: 100 })
      gsap.set(backdropRef.current, { autoAlpha: 0 })

      timelineRef.current = gsap
        .timeline({ paused: true })
        .to(backdropRef.current, { autoAlpha: 1, duration: 0.35, ease: 'power2.out' }, 0)
        .to(panelRef.current, { xPercent: 0, duration: 0.45, ease: 'power3.out' }, 0)

      // Nav ahora monta recién cuando isLoading pasa a false (App.jsx), justo
      // cuando el Loader terminó su propio fade-out -por eso este fade-in
      // corre en cuanto el header aparece en el DOM, sin esperar ningún
      // trigger extra.
      gsap.fromTo(
        headerRef.current,
        { autoAlpha: 0, y: -12 },
        { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }
      )
    })

    return () => ctx.revert()
  }, [])

  useEffect(() => {
    if (isOpen) timelineRef.current?.play()
    else timelineRef.current?.reverse()
  }, [isOpen])

  // Mismo patrón que el lightbox de PlanetInfo (Fase 23): Escape cierra y el
  // scroll de fondo (Lenis) se detiene mientras el panel está abierto.
  useEffect(() => {
    if (!isOpen) return undefined

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)

    const lenis = useThemeStore.getState().lenis
    lenis?.stop()

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      lenis?.start()
    }
  }, [isOpen])

  const handleSectionSelect = (id) => {
    setIsOpen(false)
    const target = document.getElementById(id)
    if (!target) return
    const lenis = useThemeStore.getState().lenis
    if (lenis) {
      // El efecto de bloqueo de scroll (arriba) llamó lenis.stop() al abrir el
      // panel y recién lo revierte en su cleanup, que corre después de este
      // handler (setIsOpen es asíncrono) -sin este start() explícito,
      // scrollTo() no mueve nada porque Lenis sigue detenido en este tick.
      lenis.start()
      lenis.scrollTo(target, { duration: LENIS_DURATION, easing: lenisEasing })
    } else {
      target.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <>
      <header className="nav" ref={headerRef}>
        <div className="nav-inner">
          <span className="nav-logo">COSMOS</span>
          <div className="nav-actions">
            {/* Fase 49: botón de sonido, discreto junto al logo/hamburguesa
                -único punto de entrada a `toggleMute()` en todo el proyecto,
                así que es también el único gesto que puede desbloquear
                audio en una carga de página dada (ver useAudioStore.js). */}
            <button
              type="button"
              className="nav-sound-toggle"
              data-cursor="hover"
              aria-label={isMuted ? 'Activar sonido' : 'Silenciar sonido'}
              aria-pressed={!isMuted}
              onClick={toggleMute}
            >
              {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button
              type="button"
              className="nav-toggle"
              data-cursor="hover"
              aria-label={isOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={isOpen}
              onClick={() => setIsOpen((prev) => !prev)}
            >
              {isOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      <div
        className="nav-backdrop"
        ref={backdropRef}
        onClick={() => setIsOpen(false)}
        aria-hidden={!isOpen}
      />

      <nav className="nav-panel" ref={panelRef} aria-hidden={!isOpen}>
        <div className="nav-panel-section">
          <h3 className="nav-panel-heading">Explorar</h3>
          <ul className="nav-section-list">
            {SECTION_LINKS.map((link) => (
              <li key={link.id}>
                <button
                  type="button"
                  className="nav-section-item"
                  data-cursor="hover"
                  onClick={() => handleSectionSelect(link.id)}
                >
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </>
  )
}
