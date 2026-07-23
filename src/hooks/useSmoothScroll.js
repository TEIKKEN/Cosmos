// Reemplaza el scroll nativo del navegador por Lenis (CLAUDE.md §6/Fase 6),
// conectado a GSAP ScrollTrigger siguiendo la integración oficial de Lenis:
// su ticker se sincroniza con gsap.ticker en vez de tener su propio rAF, y
// cada scroll de Lenis fuerza un ScrollTrigger.update.
//
// Lenis v1.x suaviza el scroll nativo de `window` por defecto (sin wrapper
// propio, a diferencia de versiones antiguas basadas en transform), así que
// window.scrollY sigue siendo válido para ScrollTrigger y no hace falta
// ScrollTrigger.scrollerProxy.
import { useEffect } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useThemeStore } from '../theme/useThemeStore'

gsap.registerPlugin(ScrollTrigger)

export const LENIS_DURATION = 1.2
export const lenisEasing = (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))

export function useSmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      duration: LENIS_DURATION,
      easing: lenisEasing,
    })

    lenis.on('scroll', ScrollTrigger.update)

    const syncLenisWithGsapTicker = (time) => lenis.raf(time * 1000)
    gsap.ticker.add(syncLenisWithGsapTicker)
    gsap.ticker.lagSmoothing(0)

    // Publicado en el store (mismo patrón que goToPlanet, Fase 10) para que
    // secciones fuera de este hook -SolarSystem, Fase 16- puedan disparar
    // scrollTo hacia otra sección sin que Lenis tenga su propio Context.
    useThemeStore.setState({ lenis })

    return () => {
      gsap.ticker.remove(syncLenisWithGsapTicker)
      useThemeStore.setState({ lenis: null })
      lenis.destroy()
    }
  }, [])
}
