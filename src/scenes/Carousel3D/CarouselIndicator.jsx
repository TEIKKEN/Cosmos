// Fase 51: reemplaza el dock de miniaturas con textura (Fase 37,
// CarouselDock.jsx, eliminado) por un indicador convencional -fila de
// puntos, ningún `background-image` por ítem- pedido explícitamente por dos
// motivos: rendimiento (8 imágenes de fondo + box-shadow por tarjeta, contra
// 8 elementos CSS puros acá) y que como indicador de "en qué planeta
// estamos" costaba reconocerlo de un vistazo -había que identificar la
// textura, no solo mirar un punto resaltado-. El punto activo se estira a
// una píldora (patrón de paginador convencional: iOS App Store, Instagram
// stories) en vez de solo agrandarse, para notarse incluso sin mirar de
// cerca. Conserva el color por planeta (colorPrimary/colorGlow, CLAUDE.md
// §7) como único vestigio de identidad visual, sin ninguna imagen de fondo.
import { PLANETS } from '../../data/planets'
import './CarouselIndicator.css'

export function CarouselIndicator({ focusedPlanetId, onSelect }) {
  return (
    <div className="carousel-indicator" role="tablist" aria-label="Ir directamente a un planeta">
      {PLANETS.map((planet) => {
        const isFocused = planet.id === focusedPlanetId
        return (
          <button
            key={planet.id}
            type="button"
            className="carousel-indicator-dot"
            data-focused={isFocused}
            style={{ '--planet-accent': planet.colorPrimary, '--planet-glow': planet.colorGlow }}
            role="tab"
            aria-selected={isFocused}
            aria-label={`Ir a ${planet.name}`}
            data-cursor="hover"
            onClick={() => onSelect(planet.id)}
          />
        )
      })}
    </div>
  )
}
