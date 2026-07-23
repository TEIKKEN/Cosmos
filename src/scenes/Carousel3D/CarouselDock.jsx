// Fase 37: dock inferior persistente del carrusel — navegación directa por
// miniatura, complementaria al drag/auto-drift del track (no lo reemplaza).
// El anillo activo refleja el FOCO LOCAL (qué tarjeta está centrada ahora
// mismo, incluida por auto-drift pasivo), no necesariamente el tema global
// ya seleccionado -mismo desacople foco/selección de la Fase 29-.
import { PLANETS } from '../../data/planets'
import './CarouselDock.css'

export function CarouselDock({ focusedPlanetId, onSelect }) {
  return (
    <div className="carousel-dock" role="tablist" aria-label="Ir directamente a un planeta">
      {PLANETS.map((planet) => {
        const isFocused = planet.id === focusedPlanetId
        return (
          <button
            key={planet.id}
            type="button"
            className="carousel-dock-item"
            data-focused={isFocused}
            style={{ '--planet-accent': planet.colorPrimary }}
            role="tab"
            aria-selected={isFocused}
            aria-label={`Ir a ${planet.name}`}
            data-cursor="hover"
            onClick={() => onSelect(planet.id)}
          >
            <span
              className="carousel-dock-thumb"
              style={{ backgroundImage: `url(${planet.texture})` }}
            />
            <span className="carousel-dock-label">{planet.name}</span>
          </button>
        )
      })}
    </div>
  )
}
