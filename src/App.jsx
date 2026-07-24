// Convención de scroll cinematográfico (CLAUDE.md §2, Fase 6):
// el scroll nativo del navegador está reemplazado por Lenis + GSAP
// ScrollTrigger (ver hooks/useSmoothScroll.js), nunca por saltos entre
// secciones. Cada escena futura sigue una de estas dos formas de
// ScrollTrigger, según lo que necesite:
//   - pin: true  -> cuando la escena debe "detener" el scroll mientras
//                   corre su propia animación de entrada (la sección queda
//                   fija en pantalla hasta terminar esa transición).
//   - scrub      -> para animaciones ligadas al progreso de scroll sin fijar
//                   la sección (scrub: true para 1:1 exacto, o un número
//                   como scrub: 1 para un pequeño retraso/suavizado extra,
//                   como el usado en el Hero).
import { lazy, Suspense, useState } from 'react'
import { Loader } from './scenes/Loader/Loader'
import { Nav } from './components/Nav'
import { PlanetRail } from './components/PlanetRail'
import { Cursor } from './components/Cursor'
import { Scrollbar } from './components/Scrollbar'
import { ShootingStar } from './components/ShootingStar'
import { SectionFallback } from './components/SectionFallback'
import { DeferredMount } from './components/DeferredMount'
import { ThemeProvider } from './theme/ThemeProvider'
import { Hero } from './scenes/Hero/Hero'
import { Comparator } from './scenes/Comparator/Comparator'
import { SunMoon } from './scenes/SunMoon/SunMoon'
import { Trivia } from './scenes/Trivia/Trivia'
import { Footer } from './scenes/Footer/Footer'
import { useSmoothScroll } from './hooks/useSmoothScroll'

// Fase 34: las 3 escenas más pesadas del sitio -Carousel3D (21 tarjetas DOM
// con animación CSS continua), SolarSystem (8 esferas R3F + 8 texturas) y
// PlanetInfo (galería de 32 imágenes + lightbox)- pasan a code-splitting
// real vía React.lazy(): cada una queda en su propio chunk, descargado recién
// cuando React las renderiza por primera vez, en vez de formar parte del
// bundle inicial que bloquea el primer render. Exports nombrados (`export
// function X`), no default -> el .then() envuelve el named export en la
// forma { default } que lazy() espera. Hero se queda FUERA de este cambio a
// propósito: sigue siendo el primer contenido visible (above the fold), así
// que diferirlo solo agregaría un salto en blanco antes del primer paint útil.
const Carousel3D = lazy(() =>
  import('./scenes/Carousel3D/Carousel3D').then((module) => ({ default: module.Carousel3D })),
)
const PlanetInfo = lazy(() =>
  import('./scenes/PlanetInfo/PlanetInfo').then((module) => ({ default: module.PlanetInfo })),
)
const SolarSystem = lazy(() =>
  import('./scenes/SolarSystem/SolarSystem').then((module) => ({ default: module.SolarSystem })),
)

function App() {
  const [isLoading, setIsLoading] = useState(true)
  useSmoothScroll()

  return (
    <ThemeProvider>
      {isLoading && <Loader onFinish={() => setIsLoading(false)} />}
      {!isLoading && (
        <>
          <Nav />
          <PlanetRail />
          <ShootingStar />
        </>
      )}
      <main>
        <Hero isLoading={isLoading} />
        {/* Fase 42: Carousel3D es la única de las 3 escenas lazy (Fase 34)
            que nunca quedó gateada por DeferredMount -SolarSystem/SunMoon/
            Footer sí, por tener un <Canvas> de R3F con loop continuo; el
            Carrusel es CSS/DOM puro, así que en su momento no calificó para
            ese criterio-. Pero al pasar a tarjetas de 100vw en la Fase 37
            (24 nodos con box-shadow + una animación de background-position
            no compositada cada uno) se volvió la escena más pesada de montar
            del sitio, y por estar inmediatamente después del Hero, su
            import()+mount arrancaba en la MISMA ventana de carga inicial que
            bloquea Time to Interactive -no hacía falta que el usuario
            scrolleara ni un píxel para pagar ese costo-. Medido con
            Lighthouse mobile (throttled, ver CLAUDE.md Fase 42): sin gating,
            score 43-45/100 y Total Blocking Time ~1.6-2.2s en la carga
            inicial.

            Fase 50: el `rootMargin="150px 0px"` de la Fase 42 en realidad
            NUNCA diferia nada -bug medido con Playwright, no visible leyendo
            el código-: Hero mide exactamente 100vh, así que a scroll=0 su
            borde inferior ya coincide con el borde inferior del viewport
            (confirmado con getBoundingClientRect: heroBottom === innerHeight
            en 1440×900). CUALQUIER rootMargin positivo -150px incluido, el
            razonamiento de la Fase 42 solo lo comparó contra el default de
            600px, nunca contra la distancia real (CERO)- ya solapa con el
            root expandido desde el primer frame, así que Carousel3D/
            PlanetInfo montaban de INMEDIATO en cualquier carga, compitiendo
            por el hilo principal con el propio Hero (que a esa altura de
            scroll sigue con su `frameloop` en 'always', ver Hero.jsx) -exactamente
            la contención que esta fase midió como el punto más flojo de un
            scroll de principio a fin (144fps de techo -> 128.7fps ahí, el
            único tramo de todo el scroll con una caída real). Un rootMargin
            NEGATIVO fuerza scroll real antes de intersectar (el target debe
            entrar 150px DENTRO del viewport, no solo tocar su borde) -sigue
            montando bastante antes de que la sección sea visible del todo,
            solo que ya no en el mismo instante en que carga la página. */}
        <DeferredMount rootMargin="-150px 0px">
          <Suspense fallback={<SectionFallback />}>
            <Carousel3D />
          </Suspense>
        </DeferredMount>
        <DeferredMount rootMargin="-150px 0px">
          <Suspense fallback={<SectionFallback />}>
            <PlanetInfo />
          </Suspense>
        </DeferredMount>
        <Comparator />
        <DeferredMount id="solar-system">
          <Suspense fallback={<SectionFallback id="solar-system" />}>
            <SolarSystem />
          </Suspense>
        </DeferredMount>
        <DeferredMount id="sun-moon">
          <SunMoon />
        </DeferredMount>
        <Trivia />
        <DeferredMount>
          <Footer />
        </DeferredMount>
      </main>
      <Cursor />
      <Scrollbar />
    </ThemeProvider>
  )
}

export default App
