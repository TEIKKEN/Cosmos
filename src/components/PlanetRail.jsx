// Selector de planetas persistente (Fase 28, CLAUDE.md §12). Antes vivía
// escondido dentro del panel del menú hamburguesa (Fase 26) -el usuario
// tenía que abrir un menú para descubrir que existía-. Ahora es un raíl
// vertical siempre visible en el borde derecho, fuera de Nav.jsx, para que
// cambiar de planeta no dependa de ningún menú.
//
// El orden de los puntos (Mercurio arriba -> Neptuno abajo) sigue el orden
// real de distancia al Sol, y la línea que los conecta es un degradado con
// el colorPrimary de cada planeta en ese mismo orden: no es decoración,
// es un mapa de trayectoria de la nave (CLAUDE.md §2). El planeta activo
// siempre se distingue por tamaño/glow/etiqueta, nunca solo por hover.
import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { PLANETS } from '../data/planets'
import { useThemeStore } from '../theme/useThemeStore'
import './PlanetRail.css'

const TRAIL_GRADIENT = `linear-gradient(to bottom, ${PLANETS.map((p) => p.colorPrimary).join(', ')})`

export function PlanetRail() {
  const activePlanetId = useThemeStore((state) => state.activePlanetId)
  const setActivePlanet = useThemeStore((state) => state.setActivePlanet)
  const railRef = useRef(null)

  // Mismo criterio que el fade-in de Nav.jsx: este componente solo monta
  // cuando isLoading ya es false (App.jsx), así que el fade corre apenas
  // aparece en el DOM, justo después de que el Loader se desvanece.
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        railRef.current,
        { autoAlpha: 0, x: 12 },
        { autoAlpha: 1, x: 0, duration: 0.4, delay: 0.08, ease: 'power2.out' }
      )
    })
    return () => ctx.revert()
  }, [])

  return (
    <nav className="planet-rail" ref={railRef} aria-label="Selector de planetas">
      <span className="planet-rail-line" style={{ background: TRAIL_GRADIENT }} aria-hidden="true" />
      <ul className="planet-rail-list">
        {PLANETS.map((planet) => {
          const isActive = planet.id === activePlanetId
          return (
            <li key={planet.id}>
              <button
                type="button"
                className="planet-rail-item"
                data-active={isActive}
                style={{ '--planet-accent': planet.colorPrimary }}
                data-cursor="hover"
                aria-label={`Ir a ${planet.name}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => setActivePlanet(planet.id)}
              >
                <span className="planet-rail-dot" />
                <span className="planet-rail-label">{planet.name}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
