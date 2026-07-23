// Fase 43: indicador de posición explícito -pedido porque, sin auto-drift,
// el usuario necesita una señal clara de "en qué planeta estoy" sin depender
// de leer el título de la tarjeta. Deliberadamente más simple que
// CarouselDock.jsx (Fase 37, miniaturas con textura + nombre): acá es el
// patrón estándar de puntos de un carrusel de imágenes, solo que cada punto
// usa el color real de SU planeta en vez de un gris genérico -mismo criterio
// de identidad visual que el resto del proyecto (CLAUDE.md §7)-. Comparte el
// mismo handler de navegación que el dock (`onSelect`), así que además de
// indicar posición también sirve como forma alternativa de avanzar ahora que
// no hay movimiento automático.
import { PLANETS } from '../../data/planets'
import './CarouselIndicator.css'

export function CarouselIndicator({ focusedPlanetId, onSelect }) {
  return (
    <div className="carousel-indicator" role="tablist" aria-label="Posición en el carrusel">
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
