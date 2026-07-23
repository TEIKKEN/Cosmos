// Fase 34: fallback de React.lazy() para las escenas pesadas (Carousel3D,
// SolarSystem, PlanetInfo -ver App.jsx). Deliberadamente mínimo: es lo que
// se ve MIENTRAS se descarga el chunk de la escena real, así que no debe
// traer su propio costo (nada de GSAP/Three.js acá, solo una animación CSS).
// min-height: 100vh calca el min-height de la sección real que reemplaza
// (todas comparten esa regla, ver Carousel3D.css/SolarSystem.css/
// PlanetInfo.css) para que el alto de la página no salte cuando el chunk
// real termina de cargar y la reemplaza -CLAUDE.md §2, "nunca saltos".
//
// `id` (opcional): Nav.jsx salta a secciones vía `document.getElementById`
// (ver handleSectionSelect) -sin este `id` en el propio fallback, un click
// en "Sistema Solar" mientras el chunk de SolarSystem todavía se está
// descargando no encontraría ningún elemento con ese id y quedaría en
// silencio, sin scrollear (bug real encontrado al revisar esta fase, no
// hipotético: `solar-system` es justamente uno de los 4 ids a los que Nav
// linkea). Con el id acá, el click igual scrollea hasta la posición
// correcta -el usuario ve el spinner un instante y el contenido real
// aparece ya en pantalla, en vez de que el link no haga nada-.
import './SectionFallback.css'

export function SectionFallback({ id }) {
  return (
    <div className="section-fallback" id={id} role="status" aria-label="Cargando sección">
      <span className="section-fallback-spinner" />
    </div>
  )
}
