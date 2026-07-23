// Store global del planeta activo (CLAUDE.md §8). Se usa Zustand en lugar de
// Context porque activePlanetId cambia con alta frecuencia durante scroll/drag
// y Context provocaría re-renders en cascada sobre el árbol 3D.
import create from 'zustand'
import { PLANETS } from '../data/planets'

export const useThemeStore = create((set) => ({
  activePlanetId: PLANETS[0].id,
  activePlanetData: PLANETS[0],
  setActivePlanet: (id) => {
    const planet = PLANETS.find((p) => p.id === id)
    if (!planet) return
    set({ activePlanetId: id, activePlanetData: planet })
  },

  // Instancia de Lenis publicada por useSmoothScroll (Fase 16): permite que
  // SolarSystem dispare scrollTo hacia otra sección sin exponer un Context
  // aparte solo para esto. null hasta que el hook monta.
  lenis: null,

  // Puente para el cursor personalizado (Fase 21): data-cursor="hover" en el
  // DOM cubre botones/links/tarjetas normales, pero las esferas de
  // SolarSystem son meshes de Three.js -no hay ningún nodo DOM con ese
  // atributo que un listener de mouseover pueda encontrar-. Cualquier
  // elemento interactivo dentro de un <Canvas> avisa por acá en vez de por
  // un atributo DOM.
  cursorHoverCanvas: false,
}))
