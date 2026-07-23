// Curiosidades (Fase 18): tono editorial ligero, todo el contenido sale de
// activePlanetData (Zustand, CLAUDE.md §8) igual que PlanetInfo -nunca texto
// fijo por planeta-. Card destacada = planet.funFact (el mismo campo que ya
// usa PlanetInfo); mini-tarjetas = planet.funFacts (array nuevo, datos
// distintos a los ya mostrados ahí, para no repetir el mismo texto dos
// veces en la misma página). Color/borde de la sección reutilizan las CSS
// vars globales del tema activo -no un tema local como SunMoon (Fase 17):
// acá SÍ debe seguir al planeta activo, no tener paleta propia-.
import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Lightbulb, Sparkles } from 'lucide-react'
import { useThemeStore } from '../../theme/useThemeStore'
import { InfiniteBand } from '../InfiniteBand/InfiniteBand'
import './Trivia.css'

gsap.registerPlugin(ScrollTrigger)

const CARD_STAGGER = 0.15
const CARD_DURATION = 0.7

export function Trivia() {
  const planet = useThemeStore((state) => state.activePlanetData)
  const sectionRef = useRef(null)
  const cardRefs = useRef([])

  // Entrada en cascada (stagger) al llegar por scroll, disparada una sola
  // vez -mismo criterio que el reveal de Comparator (Fase 15)-, no cada vez
  // que cambia el planeta activo: el contenido de las mini-tarjetas ya se
  // actualiza solo por ser data-driven: re-animarlas en cada cambio de
  // planeta sería redundante con la transición de tema que ya corre
  // globalmente (ThemeProvider, Fase 2/13).
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRefs.current,
        { opacity: 0, y: 30 },
        {
          opacity: 1,
          y: 0,
          duration: CARD_DURATION,
          stagger: CARD_STAGGER,
          ease: 'power3.out',
          scrollTrigger: { trigger: sectionRef.current, start: 'top 75%', once: true },
        },
      )
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  return (
    <section className="trivia" id="trivia" ref={sectionRef}>
      <div className="trivia-inner">
        <div className="trivia-featured" ref={(el) => (cardRefs.current[0] = el)}>
          <Lightbulb className="trivia-featured-icon" size={40} strokeWidth={1.5} />
          <p className="trivia-featured-text">{planet.funFact}</p>
        </div>

        <div className="trivia-grid">
          {(planet.funFacts ?? []).map((fact, i) => (
            <div className="trivia-card" key={i} ref={(el) => (cardRefs.current[i + 1] = el)}>
              <Sparkles className="trivia-card-icon" size={22} strokeWidth={1.5} />
              <p className="trivia-card-text">{fact}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Banda horizontal infinita (Fase 19): remate de Curiosidades, no una
          sección propia del flujo (CLAUDE.md §4, ver InfiniteBand.jsx). */}
      <InfiniteBand />
    </section>
  )
}
