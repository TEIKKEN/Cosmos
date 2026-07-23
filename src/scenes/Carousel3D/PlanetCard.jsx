// Fase 37: tarjeta a pantalla completa con panel editorial. Mantiene el
// mismo contrato de props y el mismo globo CSS con textura + rotación
// (Fase 29/31) -solo cambia qué se renderiza alrededor de él-.
import {
  Thermometer,
  Clock,
  Moon,
  Rocket,
  Mountain,
  RotateCcw,
  Wind,
  CircleDot,
  Shrink,
} from 'lucide-react'
import { useThemeStore } from '../../theme/useThemeStore'
import { LENIS_DURATION, lenisEasing } from '../../hooks/useSmoothScroll'

// Mapa de nombre de ícono (string, guardado en data/planets.js) -> componente
// real. Vive acá (no en data/planets.js) porque los datos no deben importar
// componentes React -mantiene ese archivo como datos puros.
const UNIQUE_FEATURE_ICONS = {
  Mountain,
  RotateCcw,
  Wind,
  CircleDot,
  Shrink,
}

function scrollToPlanetInfo() {
  const target = document.getElementById('planet-info')
  if (!target) return
  const lenis = useThemeStore.getState().lenis
  if (lenis) {
    lenis.scrollTo(target, { duration: LENIS_DURATION, easing: lenisEasing })
  } else {
    target.scrollIntoView({ behavior: 'smooth' })
  }
}

export function PlanetCard({
  planet,
  isSelected,
  spinDuration,
  registerCard,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onCardClick,
  onSelect,
}) {
  const handleKeyDown = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onSelect()
  }

  const UniqueIcon = planet.uniqueFeature ? UNIQUE_FEATURE_ICONS[planet.uniqueFeature.icon] : null

  return (
    <div
      className="carousel-card"
      ref={registerCard}
      style={{
        '--planet-accent': planet.colorPrimary,
        '--planet-glow': planet.colorGlow,
        '--planet-globe-scale': planet.globeScale ?? 1,
      }}
      data-selected={isSelected}
      role="button"
      aria-hidden="true"
      tabIndex={-1}
      aria-pressed={isSelected}
      data-cursor="hover"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={onCardClick}
      onKeyDown={handleKeyDown}
    >
      <div className="carousel-card-top">
        <div className="carousel-card-editorial">
          <h3 className="carousel-card-name">{planet.name}</h3>
          <p className="carousel-card-tagline">{planet.tagline}</p>
          <p className="carousel-card-description">{planet.highlight}</p>
        </div>

        <span
          className="carousel-globe"
          style={{
            backgroundImage: `url(${planet.texture})`,
            animationDuration: `${spinDuration}s`,
          }}
        />
      </div>

      <div className="carousel-card-data-grid">
        <div className="carousel-data-block">
          <Thermometer size={20} className="carousel-data-icon" />
          <span className="carousel-data-label">Datos clave</span>
          <p className="carousel-data-value">
            {planet.planetType} · {planet.avgTemperature} · {planet.atmosphere} · {planet.composition}
          </p>
        </div>

        <div className="carousel-data-block">
          <Clock size={20} className="carousel-data-icon" />
          <span className="carousel-data-label">Tiempo</span>
          <p className="carousel-data-value">
            Día: {planet.dayLength} · Año: {planet.yearLength}
          </p>
        </div>

        <div className="carousel-data-block">
          <Moon size={20} className="carousel-data-icon" />
          <span className="carousel-data-label">Lunas</span>
          <p className="carousel-data-value">{planet.moons === 0 ? 'Sin lunas naturales' : planet.moons}</p>
        </div>

        <div className="carousel-data-block">
          <Rocket size={20} className="carousel-data-icon" />
          <span className="carousel-data-label">Exploración</span>
          <p className="carousel-data-value">{planet.featuredMission}</p>
        </div>

        {planet.uniqueFeature && (
          <div className="carousel-data-block carousel-data-block-feature">
            {UniqueIcon && <UniqueIcon size={26} className="carousel-data-icon" />}
            <span className="carousel-data-label">{planet.uniqueFeature.title}</span>
            <p className="carousel-data-value">{planet.uniqueFeature.description}</p>
            <button
              type="button"
              className="carousel-feature-button"
              data-cursor="hover"
              onClick={(event) => {
                event.stopPropagation()
                scrollToPlanetInfo()
              }}
            >
              Descubrir en detalle
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
