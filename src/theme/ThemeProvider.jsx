// Motor de temas (CLAUDE.md Fase 2). No es un React Context: el estado del
// planeta activo vive en Zustand (useThemeStore, CLAUDE.md §8). Este
// componente solo monta el efecto que, cada vez que cambia el planeta
// activo, anima las CSS custom properties globales con GSAP.
import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useThemeStore } from './useThemeStore'
import { PLANET_THEMES, THEME_CSS_VARS } from './planetThemes'

// Exportadas para que otros sistemas puedan sincronizarse con esta misma
// animación (Fase 14: el cross-fade de partículas de SpaceBackground usa
// exactamente este timing, no un valor duplicado a mano).
export const TRANSITION_DURATION = 0.9
export const TRANSITION_EASE = 'power2.inOut'

export function ThemeProvider({ children }) {
  const activePlanetId = useThemeStore((state) => state.activePlanetId)
  const tweenRef = useRef(null)

  useEffect(() => {
    const root = document.documentElement
    const theme = PLANET_THEMES[activePlanetId]
    if (!theme) return

    const proxy = {}
    THEME_CSS_VARS.forEach(([cssVar, themeKey]) => {
      proxy[themeKey] = getComputedStyle(root).getPropertyValue(cssVar).trim() || theme[themeKey]
    })

    tweenRef.current?.kill()
    tweenRef.current = gsap.to(proxy, {
      ...THEME_CSS_VARS.reduce((target, [, themeKey]) => {
        target[themeKey] = theme[themeKey]
        return target
      }, {}),
      duration: TRANSITION_DURATION,
      ease: TRANSITION_EASE,
      onUpdate: () => {
        THEME_CSS_VARS.forEach(([cssVar, themeKey]) => {
          root.style.setProperty(cssVar, proxy[themeKey])
        })
      },
    })

    return () => tweenRef.current?.kill()
  }, [activePlanetId])

  return children
}
