// Comparador de planetas (CLAUDE.md Fase 15; rediseño visual Fase 33). A
// diferencia del resto de la web, esta sección NO se fija al planeta activo
// global (ThemeContext): acá conviven 2-3 planetas a la vez, así que cada
// barra/chip/blob usa el colorPrimary/colorGlow propio del planeta que
// representa (dato crudo de PLANETS), no var(--color-primary). El fondo
// estructural de la sección sí sigue usando var(--color-bg) (no es "el
// planeta activo", es la base neutra sobre la que se pintan los glows).
//
// Fase 33 reconstruye SOLO la presentación -selección de planetas
// (handleSelect/handleAddThird/handleRemoveThird), cálculo de valores
// normalizados (targetPercent, maxValue) y DEFAULT_SELECTION siguen
// exactamente iguales a la Fase 15-. Lo nuevo es superficie: chips con
// textura real (mismo criterio que PlanetInfo/Carousel3D), el lenguaje de
// "activo" del PlanetRail (Fase 28: glow + anillo blanco, no un borde
// genérico) reutilizado acá, números animados con GSAP, frase comparativa
// por métrica (comparatorMetrics.js#getSentence) y un fondo de glows que
// sigue a los planetas seleccionados en vez de un radial-gradient fijo del
// tema global.
import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Plus, X } from 'lucide-react'
import { PLANETS } from '../../data/planets'
import { METRICS } from './comparatorMetrics'
import './Comparator.css'

gsap.registerPlugin(ScrollTrigger)

const DEFAULT_SELECTION = [PLANETS[0].id, PLANETS[2].id] // Mercurio / Tierra: contraste alto de entrada
const METRIC_STAGGER = 0.15
const BAR_STAGGER = 0.08
const BAR_DURATION = 0.9

// Separa el número inicial de un string ya formateado para lectura humana
// ("149.6 millones de km", "167 °C promedio (-180 °C a 430 °C)") en 3
// partes: lo que hay antes (siempre vacío en los datos reales, pero
// robusto igual), el número a animar, y el resto tal cual -incluidos
// paréntesis/aclaraciones-, que se muestra estático desde el principio. No
// depende de un formato por métrica: reutiliza el mismo texto que
// getDisplay() ya arma, solo lo parte para poder animar la parte numérica.
// Fase 54: color de borde/fondo de cada tarjeta de métrica -mezcla real de
// los colorPrimary de los planetas de ESA fila, no un color fijo del tema
// global (mismo criterio que el resto de la sección: reacciona a qué se
// está comparando). `color-mix()` de CSS solo mezcla 2 colores de forma
// directa; con 3 planetas seleccionados encadenarlo a mano da pesos
// desiguales, así que se promedia en JS (funciona igual para 2 o 3 sin
// casos especiales) y se entrega ya resuelto como un solo hex vía
// `--metric-accent`.
function hexToRgb(hex) {
  const clean = hex.replace('#', '')
  const value = parseInt(clean, 16)
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
}

function mixColors(hexColors) {
  const totals = hexColors.map(hexToRgb).reduce(
    (acc, c) => ({ r: acc.r + c.r, g: acc.g + c.g, b: acc.b + c.b }),
    { r: 0, g: 0, b: 0 },
  )
  const n = hexColors.length
  const toHex = (v) => Math.round(v / n).toString(16).padStart(2, '0')
  return `#${toHex(totals.r)}${toHex(totals.g)}${toHex(totals.b)}`
}

function splitLeadingNumber(text) {
  const str = String(text)
  const match = str.match(/-?\d+(\.\d+)?/)
  if (!match) return { before: str, numberValue: null, decimals: 0, after: '' }
  const decimals = match[1] ? match[1].length - 1 : 0
  return {
    before: str.slice(0, match.index),
    numberValue: parseFloat(match[0]),
    decimals,
    after: str.slice(match.index + match[0].length),
  }
}

function ComparatorBar({ planet, value, displayValue, maxValue, revealed, delay }) {
  const fillRef = useRef(null)
  const numberRef = useRef(null)
  const targetPercent = maxValue > 0 ? Math.min(100, (value / maxValue) * 100) : 0
  const { before, numberValue, decimals, after } = splitLeadingNumber(displayValue)

  // Corre en cada mount (revealed ya en true) y cada vez que cambia el
  // ancho objetivo: cubre tanto la primera revelación por scroll como un
  // cambio de selección posterior (la barra saliente se desmonta por
  // key={planet.id} y la entrante monta ya con revealed=true -> anima igual).
  // El conteo numérico corre en la MISMA timeline que el ancho -mismo
  // delay/duration/ease-, así se sienten como un solo movimiento, no dos
  // animaciones independientes por casualidad sincronizadas.
  useEffect(() => {
    if (!revealed || !fillRef.current) return undefined
    const tl = gsap.timeline()
    tl.fromTo(
      fillRef.current,
      { width: '0%' },
      { width: `${targetPercent}%`, duration: BAR_DURATION, ease: 'power3.out' },
      delay,
    )
    if (numberValue !== null && numberRef.current) {
      const counter = { val: 0 }
      tl.to(
        counter,
        {
          val: numberValue,
          duration: BAR_DURATION,
          ease: 'power3.out',
          onUpdate: () => {
            if (numberRef.current) numberRef.current.textContent = counter.val.toFixed(decimals)
          },
        },
        delay,
      )
    }
    return () => tl.kill()
  }, [revealed, targetPercent, delay, numberValue, decimals])

  return (
    <div className="comparator-bar-row">
      <div className="comparator-bar-planet">
        <span
          className="comparator-bar-planet-globe"
          style={{ backgroundImage: `url(${planet.texture})` }}
          aria-hidden="true"
        />
        <span className="comparator-bar-planet-name" style={{ color: planet.colorPrimary }}>
          {planet.name}
        </span>
      </div>
      <div className="comparator-bar-track">
        <div
          className="comparator-bar-fill"
          ref={fillRef}
          style={{
            background: `linear-gradient(90deg, ${planet.colorPrimary}, ${planet.colorGlow})`,
            boxShadow: `0 0 16px ${planet.colorGlow}, 0 0 3px ${planet.colorGlow}`,
          }}
        />
      </div>
      <span className="comparator-bar-value">
        {before}
        {numberValue !== null ? <span ref={numberRef}>0</span> : null}
        {after}
      </span>
    </div>
  )
}

function MetricRow({ metric, planets, revealed, metricIndex }) {
  const maxValue = Math.max(...PLANETS.map(metric.getValue))
  const sentence = metric.getSentence ? metric.getSentence(planets) : null
  const sentenceRef = useRef(null)
  const accentColor = mixColors(planets.map((p) => p.colorPrimary))

  // Se re-dispara cada vez que cambia el TEXTO de la frase (no solo en la
  // revelación inicial): un cambio de selección recalcula getSentence() con
  // los nuevos planetas, y este mismo efecto la desvanece/reaparece en vez
  // de reemplazar el texto de golpe.
  useEffect(() => {
    if (!revealed || !sentenceRef.current) return undefined
    const tween = gsap.fromTo(
      sentenceRef.current,
      { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', delay: metricIndex * METRIC_STAGGER },
    )
    return () => tween.kill()
  }, [revealed, sentence, metricIndex])

  return (
    <div className="comparator-metric" style={{ '--metric-accent': accentColor }}>
      <div className="comparator-metric-header">
        <h3 className="comparator-metric-title">{metric.label}</h3>
        {sentence && (
          <p className="comparator-metric-sentence" ref={sentenceRef}>
            {sentence}
          </p>
        )}
      </div>
      {planets.map((planet, i) => (
        <ComparatorBar
          key={planet.id}
          planet={planet}
          value={metric.getValue(planet)}
          displayValue={metric.getDisplay(planet)}
          maxValue={maxValue}
          revealed={revealed}
          delay={metricIndex * METRIC_STAGGER + i * BAR_STAGGER}
        />
      ))}
    </div>
  )
}

function PlanetSelector({ label, selectedId, excludeIds, onSelect, removable, onRemove }) {
  return (
    <div className="comparator-selector">
      <div className="comparator-selector-header">
        <span className="comparator-selector-label">{label}</span>
        {removable && (
          <button
            type="button"
            className="comparator-selector-remove"
            onClick={onRemove}
            aria-label={`Quitar ${label.toLowerCase()}`}
            data-cursor="hover"
          >
            <X size={14} />
          </button>
        )}
      </div>
      <div className="comparator-selector-options">
        {PLANETS.map((planet) => {
          const isSelected = planet.id === selectedId
          const isDisabled = !isSelected && excludeIds.includes(planet.id)
          return (
            <button
              key={planet.id}
              type="button"
              className={`comparator-chip${isSelected ? ' is-selected' : ''}`}
              style={
                isSelected
                  ? { '--planet-accent': planet.colorPrimary, '--planet-glow': planet.colorGlow }
                  : undefined
              }
              onClick={() => onSelect(planet.id)}
              disabled={isDisabled}
              aria-pressed={isSelected}
              data-cursor="hover"
            >
              <span
                className="comparator-chip-globe"
                style={{ backgroundImage: `url(${planet.texture})` }}
                aria-hidden="true"
              />
              {planet.name}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Fase 33: reemplaza el rectángulo punteado estático -ícono con un pulso
// sutil e infinito (GSAP, repeat:-1) para invitar al click en vez de pasar
// desapercibido. gsap.to con yoyo:true en vez de dos keyframes manuales: un
// solo tween que va y vuelve solo.
function AddThirdPanel({ onAdd }) {
  const iconRef = useRef(null)

  useEffect(() => {
    const tween = gsap.to(iconRef.current, {
      scale: 1.2,
      opacity: 0.6,
      duration: 1.1,
      ease: 'sine.inOut',
      repeat: -1,
      yoyo: true,
    })
    return () => tween.kill()
  }, [])

  return (
    <button type="button" className="comparator-add-third" onClick={onAdd} data-cursor="hover">
      <span className="comparator-add-third-icon" ref={iconRef}>
        <Plus size={18} />
      </span>
      Agregar un tercer planeta
    </button>
  )
}

export function Comparator() {
  const sectionRef = useRef(null)
  const gridRef = useRef(null)
  const [selectedIds, setSelectedIds] = useState(DEFAULT_SELECTION)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: gridRef.current,
        start: 'top 80%',
        once: true,
        onEnter: () => setRevealed(true),
      })
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  const selectedPlanets = selectedIds.map((id) => PLANETS.find((p) => p.id === id)).filter(Boolean)

  const handleSelect = (slotIndex, planetId) => {
    setSelectedIds((prev) => {
      const next = [...prev]
      next[slotIndex] = planetId
      return next
    })
  }

  const handleAddThird = () => {
    const used = new Set(selectedIds)
    const nextPlanet = PLANETS.find((p) => !used.has(p.id))
    if (!nextPlanet) return
    setSelectedIds((prev) => [...prev, nextPlanet.id])
  }

  const handleRemoveThird = () => {
    setSelectedIds((prev) => prev.slice(0, 2))
  }

  return (
    <section className="comparator" id="comparator" ref={sectionRef}>
      {/* Fase 33: 3 slots SIEMPRE presentes en el DOM (nunca se desmontan al
          pasar de 3 a 2 planetas) para que `transition` en CSS anime el
          color/opacity en vez de que el blob aparezca/desaparezca de golpe.
          Fase 54: opacidad subida de 0.32 a 0.62 -en la Fase 33 original el
          glow se leía casi como un fondo negro genérico; el radio/drift que
          le dan presencia real de "vive" vienen de Comparator.css. */}
      <div className="comparator-glow-field" aria-hidden="true">
        {[0, 1, 2].map((i) => {
          const planet = selectedPlanets[i]
          return (
            <span
              key={i}
              className="comparator-glow-blob"
              style={{ background: planet ? planet.colorGlow : 'transparent', opacity: planet ? 0.62 : 0 }}
            />
          )
        })}
      </div>

      <div className="comparator-inner">
        <div className="comparator-header">
          <h2 className="comparator-title">Comparador de planetas</h2>
          <p className="comparator-subtitle">Elegí dos o tres planetas para comparar sus datos lado a lado.</p>
        </div>

        <div className="comparator-selectors">
          {[0, 1].map((slotIndex) => (
            <PlanetSelector
              key={slotIndex}
              label={`Planeta ${slotIndex + 1}`}
              selectedId={selectedIds[slotIndex]}
              excludeIds={selectedIds.filter((_, i) => i !== slotIndex)}
              onSelect={(id) => handleSelect(slotIndex, id)}
            />
          ))}

          {selectedIds[2] ? (
            <PlanetSelector
              label="Planeta 3"
              selectedId={selectedIds[2]}
              excludeIds={selectedIds.filter((_, i) => i !== 2)}
              onSelect={(id) => handleSelect(2, id)}
              removable
              onRemove={handleRemoveThird}
            />
          ) : (
            <AddThirdPanel onAdd={handleAddThird} />
          )}
        </div>

        <div className="comparator-grid" ref={gridRef}>
          {METRICS.map((metric, index) => (
            <MetricRow key={metric.key} metric={metric} planets={selectedPlanets} revealed={revealed} metricIndex={index} />
          ))}
        </div>
      </div>
    </section>
  )
}
