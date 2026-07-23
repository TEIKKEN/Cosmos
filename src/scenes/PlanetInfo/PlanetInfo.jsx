// Sección editorial/bento (CLAUDE.md Fase 12). Todo el contenido sale de
// activePlanetData (Zustand, CLAUDE.md §8) -> nunca texto fijo por planeta.
// Entrada ligada al scroll (no un fade): un wrapper con clip-path que pasa
// de un rectángulo colapsado al completo, scrub:1, más un stagger corto por
// tarjeta dentro de la misma ScrollTrigger, para que la revelación se sienta
// como una maniobra progresiva (CLAUDE.md §2) y no como una aparición seca.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useThemeStore } from '../../theme/useThemeStore'
import './PlanetInfo.css'

gsap.registerPlugin(ScrollTrigger)

const CLIP_COLLAPSED = 'inset(40% 40% 40% 40%)'
const CLIP_REVEALED = 'inset(0% 0% 0% 0%)'
const CLIP_DURATION = 1
const CARD_DURATION = 0.6
const CARD_STAGGER = 0.07
const CARD_START_OFFSET = 0.15

// Fase 23: las 4 imágenes de galería entran en cascada DENTRO de la misma
// timeline de revelación de la sección (no una ScrollTrigger aparte), justo
// después de que aparece su tarjeta contenedora (índice 7 del stagger, que
// arranca en CARD_START_OFFSET + 7 * CARD_STAGGER ≈ 0.64).
const GALLERY_START = 0.72
const GALLERY_DURATION = 0.5
const GALLERY_STAGGER = 0.09

export function PlanetInfo() {
  const planet = useThemeStore((state) => state.activePlanetData)
  const sectionRef = useRef(null)
  const wrapperRef = useRef(null)
  const cardRefs = useRef([])
  const galleryRefs = useRef([])

  // Lightbox (Fase 23): índice de la imagen ampliada, o null si está cerrado.
  const [lightboxIndex, setLightboxIndex] = useState(null)
  const gallery = planet.gallery ?? []

  // Cerrar el lightbox si cambia el planeta activo mientras está abierto: no
  // tiene sentido mostrar ampliada la foto de un planeta que ya no es el
  // protagonista (el carrusel pudo cambiarlo por debajo). Patrón "ajustar
  // estado durante el render" de React (comparar contra el valor previo
  // guardado en estado), no un useEffect con setState -este último dispara la
  // regla react-hooks/set-state-in-effect y además, al solo enmascarar, haría
  // reaparecer el lightbox al volver al mismo planeta-.
  const [prevPlanetId, setPrevPlanetId] = useState(planet.id)
  if (planet.id !== prevPlanetId) {
    setPrevPlanetId(planet.id)
    setLightboxIndex(null)
  }

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap
        .timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 75%',
            end: 'top 15%',
            scrub: 1,
          },
        })
        .fromTo(
          wrapperRef.current,
          { clipPath: CLIP_COLLAPSED },
          { clipPath: CLIP_REVEALED, duration: CLIP_DURATION, ease: 'none' },
          0,
        )
        .fromTo(
          cardRefs.current,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: CARD_DURATION, stagger: CARD_STAGGER, ease: 'none' },
          CARD_START_OFFSET,
        )
        // Miniaturas de la galería: mismo lenguaje que las tarjetas (opacity +
        // desplazamiento + un leve scale), encadenadas a la misma ScrollTrigger.
        .fromTo(
          galleryRefs.current,
          { opacity: 0, y: 16, scale: 0.92 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: GALLERY_DURATION,
            stagger: GALLERY_STAGGER,
            ease: 'none',
          },
          GALLERY_START,
        )
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  // Escape para cerrar + bloqueo del smooth-scroll de fondo (Lenis, Fase 6)
  // mientras el overlay está abierto, para que la rueda no mueva la página
  // detrás de la imagen ampliada. Solo activo con el lightbox abierto.
  useEffect(() => {
    if (lightboxIndex === null) return undefined

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setLightboxIndex(null)
    }
    window.addEventListener('keydown', onKeyDown)

    const lenis = useThemeStore.getState().lenis
    lenis?.stop()

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      lenis?.start()
    }
  }, [lightboxIndex])

  return (
    <section className="planet-info" id="planet-info" ref={sectionRef}>
      <div className="planet-info-wrapper" ref={wrapperRef}>
        <div className="planet-info-grid">
          <article className="planet-info-card planet-info-card-hero" ref={(el) => (cardRefs.current[0] = el)}>
            {/* Fase 30: textura real como imagen plana (CLAUDE.md §9). No es
                una esfera de Three.js -es un círculo HTML/CSS chico, la
                misma textura de la Fase 22 pintada como background-image y
                recortada en círculo por el border-radius:50% de
                .planet-info-globe (PlanetInfo.css). */}
            <div
              className="planet-info-globe"
              style={{
                backgroundImage: `url(${planet.texture})`,
                boxShadow: `0 0 60px -10px ${planet.colorGlow}`,
              }}
            />
            <div className="planet-info-hero-text">
              <p className="planet-info-eyebrow">{planet.type}</p>
              <h2 className="planet-info-name">{planet.name}</h2>
            </div>
          </article>

          <article className="planet-info-card planet-info-card-distance" ref={(el) => (cardRefs.current[1] = el)}>
            <span className="planet-info-label">Distancia al Sol</span>
            <span className="planet-info-value">{planet.distanceFromSun}</span>
          </article>

          <article className="planet-info-card planet-info-card-temperature" ref={(el) => (cardRefs.current[2] = el)}>
            <span className="planet-info-label">Temperatura</span>
            <span className="planet-info-value">{planet.temperature}</span>
          </article>

          <article className="planet-info-card planet-info-card-gravity" ref={(el) => (cardRefs.current[3] = el)}>
            <span className="planet-info-label">Gravedad</span>
            <span className="planet-info-value">{planet.gravity}</span>
          </article>

          <article className="planet-info-card planet-info-card-daylength" ref={(el) => (cardRefs.current[4] = el)}>
            <span className="planet-info-label">Duración del día</span>
            <span className="planet-info-value">{planet.dayLength}</span>
          </article>

          <article className="planet-info-card planet-info-card-moons" ref={(el) => (cardRefs.current[5] = el)}>
            <span className="planet-info-label">Lunas</span>
            <span className="planet-info-value">{planet.moons}</span>
          </article>

          <article className="planet-info-card planet-info-card-model" ref={(el) => (cardRefs.current[6] = el)}>
            <span className="planet-info-placeholder-label">Modelo 3D</span>
            <span className="planet-info-placeholder-hint">Próximamente</span>
          </article>

          {/* Fase 23: galería real. El wrapper conserva su animación de tarjeta
              (índice 7); las 4 imágenes tienen su propio stagger dentro de la
              misma timeline (galleryRefs). loading="lazy" porque la sección
              suele estar fuera del viewport en la carga inicial. */}
          <article className="planet-info-card planet-info-card-gallery" ref={(el) => (cardRefs.current[7] = el)}>
            <span className="planet-info-placeholder-label">Galería</span>
            <div className="planet-info-gallery-grid">
              {gallery.map((src, i) => (
                <button
                  type="button"
                  className="planet-info-gallery-slot"
                  key={src}
                  ref={(el) => (galleryRefs.current[i] = el)}
                  onClick={() => setLightboxIndex(i)}
                  data-cursor="hover"
                  aria-label={`Ampliar imagen ${i + 1} de ${planet.name}`}
                >
                  <img
                    className="planet-info-gallery-img"
                    src={src}
                    alt={`${planet.name} — imagen ${i + 1}`}
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          </article>

          <article className="planet-info-card planet-info-card-fact" ref={(el) => (cardRefs.current[8] = el)}>
            <span className="planet-info-label">Dato curioso</span>
            <p className="planet-info-fact-text">{planet.funFact}</p>
          </article>
        </div>
      </div>

      {/* Lightbox por portal a <body>: el clip-path del wrapper de la sección
          recorta a sus descendientes (incluso position:fixed), así que el
          overlay a pantalla completa debe montarse fuera de ese subárbol. */}
      {lightboxIndex !== null &&
        createPortal(
          <div
            className="planet-info-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`Imagen ampliada de ${planet.name}`}
            onClick={() => setLightboxIndex(null)}
          >
            <button
              type="button"
              className="planet-info-lightbox-close"
              onClick={() => setLightboxIndex(null)}
              aria-label="Cerrar"
              data-cursor="hover"
            >
              <X size={28} />
            </button>
            {/* stopPropagation: click SOBRE la imagen no cierra, solo el click
                fuera (en el overlay) cierra. */}
            <img
              className="planet-info-lightbox-img"
              src={gallery[lightboxIndex]}
              alt={`${planet.name} — imagen ${lightboxIndex + 1}`}
              onClick={(event) => event.stopPropagation()}
            />
          </div>,
          document.body,
        )}
    </section>
  )
}
