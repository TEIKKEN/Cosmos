# Fase 37 — Carrusel editorial a pantalla completa — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Carousel3D's minimal per-card content (globo + nombre + una oración) with a full-viewport-width editorial panel per planet (title/tagline/description, big globe, 4 data blocks + optional 5th "uniqueFeature" block, bottom planet dock), and convert the drag/auto-loop mechanic from a free-scrolling marquee into a slow-drifting snap carousel.

**Architecture:** Same 3-file scene (`Carousel3D.jsx` orchestrates the GSAP track/drag/auto-tween; `PlanetCard.jsx` renders one slide's content; `Carousel3D.css` styles both) plus one new small component (`CarouselDock.jsx` + its own CSS) for the persistent bottom thumbnail nav. `data/planets.js` gains new fields consumed only by the new card layout — nothing existing is renamed or removed.

**Tech Stack:** React 18 (no TS), GSAP + Draggable (already a registered plugin in this file), lucide-react icons, plain CSS with the project's existing `--color-*`/`--font-*` custom properties. No test framework — verification is `npm run lint`, `npm run build`, and manual Playwright MCP browser checks against `npm run dev`.

## Global Constraints

- Never rename or remove fields other components already read from `data/planets.js`: `type`, `temperature`, `dayLength`, `gravity`, `distanceFromSun`, `moons`, `funFact`, `funFacts`, `colorPrimary/Glow/Secondary`, `particleMode`, `texture*`, `gallery`, `globeScale` (consumed by `PlanetInfo.jsx`, `comparatorMetrics.js`, `Trivia.jsx`).
- Keep the Zustand v3 default-import API style (`import create from 'zustand'`) — do not touch `useThemeStore.js` at all in this feature; only call the existing `setActivePlanet(id)` action.
- lucide-react is the only icon library (CLAUDE.md §6). Icons used below (`Thermometer`, `Clock`, `Moon`, `Rocket`, `Mountain`, `RotateCcw`, `Wind`, `CircleDot`, `Shrink`) are all confirmed present in the installed `lucide-react@1.25.0`.
- No custom SVG illustrations (e.g. the "Everest vs. Olympus Mons" diagram from the reference image) — icon + text only, per explicit user decision.
- This repo has **no git** (`git rev-parse --is-inside-work-tree` fails) — every task ends with a checkpoint note, never a `git commit`.
- No unit test framework exists — every verification step uses `npm run lint`, `npm run build`, or a Playwright MCP browser check (navigate, click/drag, screenshot, `browser_evaluate`, console message check). Do not write jest/vitest code.
- Reuse the established Lenis smooth-scroll pattern for the "Descubrir en detalle" button — do not use `element.scrollIntoView()`, it fights Lenis's virtual scroll. The pattern (from `src/components/Nav.jsx:80-95` and `src/scenes/SolarSystem/SolarSystem.jsx:205`):
  ```js
  const target = document.getElementById('planet-info')
  if (!target) return
  const lenis = useThemeStore.getState().lenis
  if (lenis) {
    lenis.scrollTo(target, { duration: LENIS_DURATION, easing: lenisEasing })
  } else {
    target.scrollIntoView({ behavior: 'smooth' })
  }
  ```
  (`LENIS_DURATION`/`lenisEasing` exported from `src/hooks/useSmoothScroll.js`). `PlanetInfo.jsx` already has `id="planet-info"` on its `<section>` (line 120) — no change needed there.
- Reuse the exact "active" ring visual language from `src/components/PlanetRail.css:65-71` for the dock's focused thumbnail: `box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.16), 0 0 14px var(--planet-accent);` — do not invent a new glow treatment.

---

### Task 1: Add new editorial fields to `data/planets.js`

**Files:**
- Modify: `src/data/planets.js`

**Interfaces:**
- Produces: 8 new fields on every `PLANETS[i]` object — `tagline` (string), `avgTemperature` (string), `yearLength` (string), `planetType` (string), `composition` (string), `atmosphere` (string), `featuredMission` (string) — plus an optional `uniqueFeature: { icon: string, title: string, description: string }` on 5 of the 8 objects. `icon` is a lucide-react component **name** (string), resolved to the actual component in Task 2.

- [ ] **Step 1: Add the 7 required fields + optional `uniqueFeature` to each of the 8 planet objects**

Insert each new block right after the existing `highlight` line of each planet (do not touch anything else in the file). Exact values to insert, per planet id:

```js
// mercury (after `highlight: 'El planeta más cercano al Sol y el más rápido en orbitarlo.',`)
    tagline: 'El planeta más veloz',
    avgTemperature: '167 °C',
    yearLength: '88 días terrestres',
    planetType: 'Rocoso',
    composition: 'Roca y metal (núcleo de hierro enorme)',
    atmosphere: 'Prácticamente sin atmósfera',
    featuredMission: 'MESSENGER',
    uniqueFeature: {
      icon: 'Shrink',
      title: 'Un planeta que se encoge',
      description: 'Su núcleo se enfría y contrae la corteza, formando gigantescos acantilados llamados rupes.',
    },
```

```js
// venus (after its `highlight`)
    tagline: 'El planeta más caliente',
    avgTemperature: '464 °C',
    yearLength: '225 días terrestres',
    planetType: 'Rocoso',
    composition: 'Roca y metal, atmósfera densa de CO₂',
    atmosphere: 'Densa, rica en CO₂',
    featuredMission: 'Magellan',
    uniqueFeature: {
      icon: 'RotateCcw',
      title: 'Un día más largo que su año',
      description: 'Gira tan lento y al revés que un día venusino (243 días) dura más que su año (225 días).',
    },
```

```js
// earth (after its `highlight`) — no uniqueFeature
    tagline: 'El planeta azul',
    avgTemperature: '15 °C',
    yearLength: '365 días',
    planetType: 'Rocoso',
    composition: 'Roca y metal, agua líquida en superficie',
    atmosphere: 'Nitrógeno y oxígeno',
    featuredMission: 'Estación Espacial Internacional (ISS)',
```

```js
// mars (after its `highlight`)
    tagline: 'El planeta rojo',
    avgTemperature: '-63 °C',
    yearLength: '687 días terrestres',
    planetType: 'Rocoso',
    composition: 'Roca y óxido de hierro',
    atmosphere: 'Muy delgada (CO₂)',
    featuredMission: 'Perseverance',
    uniqueFeature: {
      icon: 'Mountain',
      title: 'Monte Olimpo',
      description: 'Un volcán escudo de 21.1 km de altura y 600 km de diámetro — más del doble que el Everest.',
    },
```

```js
// jupiter (after its `highlight`, before the existing `globeScale: 1.35,`)
    tagline: 'El gigante del Sistema Solar',
    avgTemperature: '-110 °C',
    yearLength: '~12 años terrestres',
    planetType: 'Gigante gaseoso',
    composition: 'Hidrógeno y helio',
    atmosphere: 'Hidrógeno y helio, con bandas de nubes',
    featuredMission: 'Juno',
    uniqueFeature: {
      icon: 'Wind',
      title: 'La Gran Mancha Roja',
      description: 'Tormenta anticiclónica más grande que la Tierra, activa hace más de 150 años.',
    },
```

```js
// saturn (after its `highlight`, before the existing `globeScale: 1.18,`)
    tagline: 'El señor de los anillos',
    avgTemperature: '-140 °C',
    yearLength: '~29 años terrestres',
    planetType: 'Gigante gaseoso',
    composition: 'Hidrógeno y helio',
    atmosphere: 'Hidrógeno y helio, con bandas de nubes',
    featuredMission: 'Cassini-Huygens',
    uniqueFeature: {
      icon: 'CircleDot',
      title: 'Anillos de hielo y roca',
      description: 'Miles de millones de fragmentos, de apenas unos 10 metros de espesor en promedio.',
    },
```

```js
// uranus (after its `highlight`) — no uniqueFeature
    tagline: 'El planeta inclinado',
    avgTemperature: '-195 °C',
    yearLength: '~84 años terrestres',
    planetType: 'Gigante de hielo',
    composition: 'Hielo, agua, amoníaco y metano',
    atmosphere: 'Hidrógeno, helio y metano (le da su color)',
    featuredMission: 'Voyager 2',
```

```js
// neptune (after its `highlight`) — no uniqueFeature
    tagline: 'El planeta más ventoso',
    avgTemperature: '-200 °C',
    yearLength: '~165 años terrestres',
    planetType: 'Gigante de hielo',
    composition: 'Hielo, agua, amoníaco y metano',
    atmosphere: 'Hidrógeno, helio y metano, vientos extremos',
    featuredMission: 'Voyager 2',
```

- [ ] **Step 2: Verify the file still parses and builds**

Run: `npm run build`
Expected: build succeeds with no errors (this catches any stray comma/syntax mistake from the manual inserts — there is no unit test to run instead).

- [ ] **Checkpoint (no git in this repo):** mark Task 1 done, do not commit.

---

### Task 2: Rewrite `PlanetCard.jsx` with the new editorial layout

**Files:**
- Modify: `src/scenes/Carousel3D/PlanetCard.jsx` (full rewrite of the returned JSX; keep the existing prop contract and pointer/keyboard handlers unchanged)

**Interfaces:**
- Consumes: `planet` object now including `tagline`, `avgTemperature`, `yearLength`, `planetType`, `composition`, `atmosphere`, `featuredMission`, optional `uniqueFeature` (from Task 1); `useThemeStore` (`lenis`), `LENIS_DURATION`/`lenisEasing` from `src/hooks/useSmoothScroll.js` (Global Constraints).
- Produces: same component signature as today — `PlanetCard({ planet, isSelected, spinDuration, registerCard, onPointerDown, onPointerMove, onPointerUp, onCardClick, onSelect })`. No new props.

- [ ] **Step 1: Write the full new file**

```jsx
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
```

- [ ] **Step 2: Confirm lint is clean**

Run: `npm run lint`
Expected: no new errors beyond the 2 preexisting ones already documented in CLAUDE.md §12 (Cursor.jsx/SunMoon.jsx).

- [ ] **Checkpoint (no git in this repo):** mark Task 2 done, do not commit. (Visual result will look broken/unstyled until Task 4's CSS lands — that's expected, don't debug styling yet.)

---

### Task 3: New bottom dock component

**Files:**
- Create: `src/scenes/Carousel3D/CarouselDock.jsx`
- Create: `src/scenes/Carousel3D/CarouselDock.css`

**Interfaces:**
- Consumes: `PLANETS` (from `../../data/planets`), and two props from `Carousel3D.jsx` (wired in Task 5): `focusedPlanetId` (string — the locally-focused planet, per spec §3 "el anillo del dock refleja el foco local, no necesariamente la selección global"), `onSelect` (function `(planetId: string) => void`).
- Produces: `CarouselDock({ focusedPlanetId, onSelect })` — a named export, rendered by `Carousel3D.jsx`.

- [ ] **Step 1: Write `CarouselDock.jsx`**

```jsx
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
```

- [ ] **Step 2: Write `CarouselDock.css`**

```css
/* Fase 37: dock inferior del carrusel. Miniatura reutiliza la MISMA técnica
   de globo con textura de PlanetCard/Carousel3D.css (background-image plano,
   sin rotación acá -a este tamaño la rotación no aportaría, y serían 8
   animaciones más corriendo siempre-). El anillo activo copia LITERAL el
   box-shadow de PlanetRail.css (Fase 28), mismo lenguaje visual en las dos
   partes del sitio que señalan "planeta activo". */
.carousel-dock {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: center;
  gap: 1.5rem;
  max-width: 100%;
  overflow-x: auto;
  padding: 0.5rem 1rem;
}

.carousel-dock-item {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  border: none;
  background: transparent;
  padding: 0.25rem;
  cursor: pointer;
}

.carousel-dock-item:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
  border-radius: 12px;
}

.carousel-dock-thumb {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background-repeat: repeat-x;
  background-size: 120px 100%;
  background-position: 0 0;
  box-shadow: inset -8px -8px 16px rgba(0, 0, 0, 0.7), 0 0 0 0 transparent;
  transition: box-shadow 0.25s ease, transform 0.25s ease;
}

.carousel-dock-item[data-focused='true'] .carousel-dock-thumb {
  transform: scale(1.15);
  box-shadow: inset -8px -8px 16px rgba(0, 0, 0, 0.7), 0 0 0 3px rgba(255, 255, 255, 0.16),
    0 0 14px var(--planet-accent);
}

.carousel-dock-label {
  font-family: var(--font-heading);
  font-size: 0.65rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
  opacity: 0.7;
  transition: opacity 0.25s ease, color 0.25s ease;
}

.carousel-dock-item[data-focused='true'] .carousel-dock-label {
  opacity: 1;
  color: #fff;
}

@media (max-width: 560px) {
  .carousel-dock {
    gap: 1rem;
    justify-content: flex-start;
  }

  .carousel-dock-thumb {
    width: 36px;
    height: 36px;
  }

  .carousel-dock-label {
    font-size: 0.58rem;
  }
}
```

- [ ] **Step 3: Confirm lint is clean**

Run: `npm run lint`
Expected: no new errors (the file isn't imported anywhere yet, so this only checks syntax).

- [ ] **Checkpoint (no git in this repo):** mark Task 3 done, do not commit.

---

### Task 4: Rewrite `Carousel3D.css` — full-bleed card layout, data grid, responsive

**Files:**
- Modify: `src/scenes/Carousel3D/Carousel3D.css`

**Interfaces:**
- Consumes: the new class names introduced in Task 2's JSX (`carousel-card-top`, `carousel-card-editorial`, `carousel-card-tagline`, `carousel-card-description`, `carousel-card-data-grid`, `carousel-data-block`, `carousel-data-block-feature`, `carousel-data-icon`, `carousel-data-label`, `carousel-data-value`, `carousel-feature-button`) plus the existing ones already in the file (`carousel-scene`, `carousel-track`, `carousel-card`, `carousel-globe`, `carousel-card-name`, `is-focused`, `data-selected`).
- Produces: `.carousel-card` becomes `100vw`-wide (was 440/320/250px fixed) — this changes the pitch math consumed by Task 5's `pitch = width / N` (already width-agnostic, no JS change needed for this specifically).

- [ ] **Step 1: Replace the `.carousel-card` rule and everything below it**

In the current file, replace from the `.carousel-card {` rule (currently starting at line 109) through the end of the file (line 317) with:

```css
/* Fase 37: la tarjeta pasa de un tamaño fijo (440x560px) a ocupar el 100%
   del ancho del viewport -una tarjeta protagonista a la vez, no varias
   parcialmente visibles-. El sistema de loop/drag de Carousel3D.jsx sigue
   sin depender de este número (mide track.scrollWidth en vivo), así que
   este cambio es puramente visual. min-height en vez de height fija: el
   panel editorial + grid de datos puede ser más alto que 100vh en mobile
   (ver media query abajo), scrolleable dentro de la tarjeta.
   overflow-y:auto en vez de hidden -en mobile, si el contenido excede la
   altura de la tarjeta, el usuario puede scrollear verticalmente sin que
   eso interfiera con el drag horizontal del track (touch-action:pan-y ya
   restringe el gesto de arrastre del track a horizontal, ver .carousel-track
   arriba en este mismo archivo). */
.carousel-card {
  position: relative;
  flex-shrink: 0;
  width: 100vw;
  min-height: min(100vh, 820px);
  max-height: 100vh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2.5rem;
  padding: 4rem 6vw;
  background: rgba(10, 10, 14, 0.55);
  background: color-mix(in srgb, var(--planet-accent) 12%, rgba(10, 10, 14, 0.55));
  text-align: left;
  user-select: none;
  transition: box-shadow 0.4s ease, border-color 0.4s ease;
}

.carousel-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -3px;
}

/* Foco por proximidad al centro (Fase 29, sin cambios de mecánica): acá ya
   no hay lugar para un scale() -la tarjeta ocupa toda la pantalla, escalarla
   la recortaría contra sus vecinas-, así que el foco se expresa solo con el
   glow de fondo (ver .carousel-focus-glow más arriba en este archivo). */
.carousel-card.is-focused {
  box-shadow: inset 0 0 120px -40px var(--planet-glow);
}

.carousel-card[data-selected='true'] {
  border-left: 3px solid var(--planet-accent);
}

.carousel-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 3rem;
  flex-wrap: wrap;
}

.carousel-card-editorial {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-width: 44ch;
}

.carousel-card-name {
  margin: 0;
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: clamp(2.75rem, 7vw, 5.5rem);
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: #fff;
  line-height: 1;
}

.carousel-card-tagline {
  margin: 0;
  font-family: var(--font-heading);
  font-weight: 600;
  font-size: clamp(1rem, 1.6vw, 1.35rem);
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--planet-accent);
}

.carousel-card-description {
  margin: 0;
  font-family: var(--font-body);
  font-size: clamp(1rem, 1.3vw, 1.2rem);
  line-height: 1.5;
  color: var(--color-text-secondary);
}

.carousel-globe {
  width: calc(280px * var(--planet-globe-scale, 1));
  height: calc(280px * var(--planet-globe-scale, 1));
  flex-shrink: 0;
  border-radius: 50%;
  background-repeat: repeat-x;
  background-size: 560px 100%;
  background-position: 0 0;
  animation-name: carousel-spin;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  box-shadow: inset -40px -40px 80px rgba(0, 0, 0, 0.75), inset 26px 26px 60px rgba(255, 255, 255, 0.1),
    0 0 60px rgba(0, 0, 0, 0.4);
}

@keyframes carousel-spin {
  from {
    background-position-x: 0;
  }
  to {
    background-position-x: -560px;
  }
}

.carousel-card-data-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1.25rem;
}

.carousel-data-block {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 1.25rem 1.5rem;
  border-radius: 16px;
  background: rgba(6, 7, 12, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.carousel-data-icon {
  color: var(--planet-accent);
}

.carousel-data-label {
  font-family: var(--font-heading);
  font-weight: 600;
  font-size: 0.75rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #fff;
}

.carousel-data-value {
  margin: 0;
  font-family: var(--font-body);
  font-size: 0.9rem;
  line-height: 1.45;
  color: var(--color-text-secondary);
}

.carousel-data-block-feature {
  grid-column: 1 / -1;
  gap: 0.6rem;
  background: color-mix(in srgb, var(--planet-accent) 10%, rgba(6, 7, 12, 0.45));
  border-color: color-mix(in srgb, var(--planet-accent) 35%, rgba(255, 255, 255, 0.08));
}

.carousel-feature-button {
  align-self: flex-start;
  margin-top: 0.4rem;
  padding: 0.6rem 1.4rem;
  border-radius: 999px;
  border: 1px solid var(--planet-accent);
  background: transparent;
  color: #fff;
  font-family: var(--font-heading);
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background 0.25s ease;
}

.carousel-feature-button:hover,
.carousel-feature-button:focus-visible {
  background: color-mix(in srgb, var(--planet-accent) 25%, transparent);
}

@media (max-width: 900px) {
  .carousel-card {
    padding: 3rem 6vw;
    gap: 2rem;
  }

  .carousel-card-top {
    gap: 2rem;
  }

  .carousel-globe {
    width: calc(200px * var(--planet-globe-scale, 1));
    height: calc(200px * var(--planet-globe-scale, 1));
    background-size: 400px 100%;
  }

  .carousel-card-data-grid {
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  }
}

@media (max-width: 560px) {
  .carousel-scene {
    gap: 1.5rem;
  }

  .carousel-track {
    gap: 0;
  }

  .carousel-card {
    padding: 2.25rem 6vw;
    gap: 1.5rem;
    min-height: 100vh;
    max-height: none;
  }

  .carousel-card-top {
    flex-direction: column;
    align-items: flex-start;
    gap: 1.5rem;
  }

  .carousel-globe {
    width: calc(140px * var(--planet-globe-scale, 1));
    height: calc(140px * var(--planet-globe-scale, 1));
    background-size: 280px 100%;
  }

  .carousel-card-data-grid {
    grid-template-columns: 1fr;
  }

  .carousel-hint {
    font-size: 0.68rem;
    padding: 0 1.5rem;
  }

  .carousel-focus-glow {
    width: min(85vw, 500px);
    height: min(85vw, 500px);
    filter: blur(70px);
  }
}
```

Note: the `.carousel-track` rule higher up in the file (`gap: 2rem` desktop) should also change to `gap: 0` at all breakpoints now that cards are full-viewport-width and butt up against each other (a gap would leave a visible sliver of background between slides, breaking the "one slide at a time" illusion). Update the base `.carousel-track` rule (currently `gap: 2rem;`) to `gap: 0;` as well, in addition to the mobile override already shown above.

- [ ] **Step 2: Confirm lint is unaffected (CSS isn't linted, but confirm the dev server still boots)**

Run: `npm run build`
Expected: succeeds (this is mostly to catch a stray unclosed brace).

- [ ] **Checkpoint (no git in this repo):** mark Task 4 done, do not commit.

---

### Task 5: Rewrite `Carousel3D.jsx` — slower auto-drift, snap-on-release, dock wiring

**Files:**
- Modify: `src/scenes/Carousel3D/Carousel3D.jsx`

**Interfaces:**
- Consumes: `CarouselDock` from `./CarouselDock` (Task 3).
- Produces: no external interface change (still a default-less named export `Carousel3D`, still mounted the same way in `App.jsx` — no change needed there).

- [ ] **Step 1: Update the timing constants (near the top of the file)**

Replace:
```js
const SECONDS_PER_CARD = 3.2
const SECONDS_PER_CARD_MOBILE = 3.8
```
with:
```js
// Fase 37: pantalla completa por planeta -un ciclo completo ya no es "una
// fila de tarjetas pasando", es "un planeta reemplazando a otro"-. ~5x más
// lento que la Fase 29 (dentro del rango 4-6x pedido): el objetivo es que el
// drift se note por el rabillo del ojo, no que se perciba como una
// diapositiva activa.
const SECONDS_PER_CARD = 16
const SECONDS_PER_CARD_MOBILE = 19
// Duración de la animación de snap al soltar un arrastre real, o al hacer
// click en una miniatura del dock -nunca un salto en seco (mismo criterio de
// "toda transición es una maniobra", CLAUDE.md §2).
const SNAP_DURATION = 0.45
```

- [ ] **Step 2: Add the import and local focus state**

Add near the top imports:
```js
import { CarouselDock } from './CarouselDock'
```

Inside the `Carousel3D` component, alongside the existing `useState`/store hooks, add:
```js
const [focusedPlanetId, setFocusedPlanetId] = useState(PLANETS[0].id)
```

- [ ] **Step 3: Feed the dock's focus state from the existing `tick()` function**

In `tick()`, inside the `if (bestIndex !== lastFocused) { ... }` block (this already runs only when the focused card actually changes, not every frame — safe to call `setState` here), add one line: after `lastFocused = bestIndex` add:
```js
      setFocusedPlanetId(CARD_LIST[bestIndex].planet.id)
```
(right after `updateFocusGlow(CARD_LIST[bestIndex].planet)`, same block, same data already looked up).

- [ ] **Step 4: Replace `handlePointerUp` with the snap-to-nearest-slide version**

Replace the entire current `handlePointerUp` function:
```js
  const handlePointerUp = () => {
    pointerStartRef.current = null
    if (!draggedFlagRef.current) return

    const track = trackRef.current
    const width = singleSetWidthRef.current
    if (!track || !width) return
    let x = ((gsap.getProperty(track, 'x') % width) + width) % width
    if (x > 0) x -= width
    gsap.set(track, { x })
    resumeCallRef.current = gsap.delayedCall(RESUME_DELAY, () => buildAutoTweenRef.current?.(x))
  }
```
with:
```js
  // Fase 37: además de normalizar `x` al rango canónico (idéntico a la
  // Fase 29 -el contenido se repite cada `width`, así que este primer
  // gsap.set es instantáneo y nunca se ve como un salto), ahora se anima
  // (gsap.to, no gsap.set) hasta el borde de tarjeta más cercano -a pantalla
  // completa, dejar el track a mitad de camino entre dos planetas se vería
  // roto-. Redondear a la tarjeta más cercana YA produce el "umbral" que
  // pedía la Fase 37 sin lógica de distancia aparte: arrastrar menos de
  // medio ancho de pantalla vuelve a la tarjeta actual, más de medio ancho
  // avanza a la siguiente.
  const handlePointerUp = () => {
    pointerStartRef.current = null
    if (!draggedFlagRef.current) return

    const track = trackRef.current
    const width = singleSetWidthRef.current
    if (!track || !width) return
    const pitch = width / N

    let x = ((gsap.getProperty(track, 'x') % width) + width) % width
    if (x > 0) x -= width
    gsap.set(track, { x })

    const planetIndex = (((Math.round(-x / pitch)) % N) + N) % N
    const snappedX = -planetIndex * pitch

    gsap.to(track, { x: snappedX, duration: SNAP_DURATION, ease: 'power2.out', overwrite: true })
    setActivePlanet(PLANETS[planetIndex].id)
    resumeCallRef.current = gsap.delayedCall(RESUME_DELAY, () => buildAutoTweenRef.current?.(snappedX))
  }
```

- [ ] **Step 5: Add the dock's select handler**

Add this function alongside `handleCardClick` (same component body, not inside `useLayoutEffect`):
```js
  // Fase 37: click directo en una miniatura del dock -mismo tratamiento que
  // un arrastre real: pausa/mata el auto-drift, anima el track hasta esa
  // tarjeta (nunca gsap.set en seco), retemiza de inmediato (mismo criterio
  // que Nav.jsx/PlanetRail.jsx, que retemizan al click y dejan que el scroll
  // alcance visualmente después) y reprograma el auto-drift tras
  // RESUME_DELAY desde la posición final.
  const handleDockSelect = (planetId) => {
    const track = trackRef.current
    const width = singleSetWidthRef.current
    const containerWidth = containerWidthRef.current
    if (!track || !width || !containerWidth) return
    const pitch = width / N

    const planetIndex = PLANETS.findIndex((p) => p.id === planetId)
    if (planetIndex === -1) return
    // Copia del medio (copyIndex 1) como destino estable -cualquiera de las
    // 3 copias es visualmente equivalente, pero fijar siempre la del medio
    // evita que el destino salte de copia en copia entre clicks sucesivos.
    const flatIndex = N + planetIndex
    const targetX = containerWidth / 2 - flatIndex * pitch - pitch / 2

    resumeCallRef.current?.kill()
    autoTweenRef.current?.kill()
    gsap.to(track, { x: targetX, duration: SNAP_DURATION, ease: 'power2.inOut', overwrite: true })
    setActivePlanet(planetId)
    resumeCallRef.current = gsap.delayedCall(RESUME_DELAY, () => buildAutoTweenRef.current?.(targetX))
  }
```

- [ ] **Step 6: Render the dock**

In the JSX returned by the component, add `<CarouselDock focusedPlanetId={focusedPlanetId} onSelect={handleDockSelect} />` as the last child of `<section className="carousel-scene" ...>`, after the closing `</div>` of `.carousel-track` and before the `sr-only` announcement span:

```jsx
      </div>

      <CarouselDock focusedPlanetId={focusedPlanetId} onSelect={handleDockSelect} />

      <span className="sr-only" aria-live="polite">
```

- [ ] **Step 7: Confirm lint and build are clean**

Run: `npm run lint`
Expected: no new errors beyond the 2 preexisting ones.

Run: `npm run build`
Expected: succeeds; check the output lists a chunk for `CarouselDock` or confirms it's bundled inside the existing `Carousel3D` chunk (either is fine — this component isn't independently lazy-loaded, it's a normal import inside the already-lazy `Carousel3D.jsx`, so it should land in the same chunk).

- [ ] **Checkpoint (no git in this repo):** mark Task 5 done, do not commit.

---

### Task 6: Full manual verification (Playwright MCP)

**Files:** none (verification only).

- [ ] **Step 1: Start the dev server**

Run: `npm run dev` (leave running in background)

- [ ] **Step 2: Desktop pass (1440×900)**

Using the Playwright MCP tools: navigate to the local dev URL, resize to 1440×900, scroll to the carousel section.
- `browser_evaluate`: confirm `document.querySelector('.carousel-card.is-focused').getBoundingClientRect().width` equals `window.innerWidth` (full-bleed).
- `browser_snapshot` or `browser_take_screenshot`: confirm title/tagline/description, 4 data blocks, and (for Mercury, the default first-focused planet) the 5th uniqueFeature block with its "Descubrir en detalle" button are all visible and legible.
- Click "Descubrir en detalle": confirm the page smooth-scrolls to `#planet-info` (check `window.scrollY` increases, or that `#planet-info` intersects the viewport after a short wait).
- Drag the track a short distance (less than half the viewport width) and release: confirm the same planet is still focused afterward (`document.querySelector('.carousel-dock-item[data-focused="true"]')` label unchanged) and the site theme (`document.documentElement.style` or `--color-primary` custom property) did not change.
- Drag the track more than half the viewport width and release: confirm focus AND the global theme both advanced to the next planet (check `useThemeStore` state via `browser_evaluate` if a debug hook is exposed, or check a theme-driven CSS variable's computed value before/after).
- Click a dock thumbnail for a planet 3+ positions away: confirm the track animates (not jump-cuts) to that planet and the theme updates immediately.
- Watch the auto-drift for ~20s: confirm it moves noticeably slower than before (compare against the ~3.2s/card pace documented for Fase 29 in CLAUDE.md) but is still visibly progressing.
- `browser_console_messages`: confirm no new errors/warnings.

- [ ] **Step 3: Mobile pass (390×844)**

Resize to 390×844, repeat: confirm the card stacks vertically (title block → globe → data grid single column → dock), confirm the dock allows horizontal scroll/drag independent of the card's own vertical scroll, confirm dragging vertically inside a tall card does not also drag the track horizontally (touch-action:pan-y on `.carousel-track` should already prevent this — verify, don't assume).

- [ ] **Step 4: Regression check on unrelated sections**

Confirm `PlanetInfo`, `Comparator`, `Trivia`, `PlanetRail`, and `SolarSystem` still render and retheme correctly when the carousel changes the active planet (these were explicitly out of scope for code changes, but the shared `activePlanetId`/`activePlanetData` store means a regression here would show up as a rendering bug in one of them, not a code diff).

- [ ] **Step 5: Update CLAUDE.md §12 and §10**

Add a new dated entry to §12 documenting Fase 37 (numbering-collision note, same pattern as the Fase 29/31/32/35/36 entries — Fase 36 is already taken by the galaxy background work), and add a new checked checklist line to §10 for Fase 37. Do not renumber any existing entry.

- [ ] **Checkpoint (no git in this repo):** mark Task 6 done, do not commit.
