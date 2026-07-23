// Deriva el set completo de 7 variables de tema a partir de los 3 colores
// crudos de cada planeta en src/data/planets.js (colorPrimary/colorGlow/
// colorSecondary). El resto (bg, particle, text-secondary, border) no está
// en la tabla de CLAUDE.md §7 y se calcula por mezcla de color, para que
// cada planeta siga transformando el ambiente completo (CLAUDE.md §2/§3)
// sin tener que mantener 7 valores a mano por planeta.
import { PLANETS } from '../data/planets'

function hexToRgb(hex) {
  const value = hex.replace('#', '')
  const bigint = parseInt(value, 16)
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  }
}

function rgbToHex({ r, g, b }) {
  const toHex = (channel) => Math.round(channel).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

function mix(hexA, hexB, t) {
  const a = hexToRgb(hexA)
  const b = hexToRgb(hexB)
  return rgbToHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  })
}

function buildTheme(planet) {
  const { colorPrimary, colorGlow, colorSecondary } = planet
  return {
    colorPrimary,
    colorGlow,
    colorSecondary,
    colorBg: mix(colorSecondary, '#000000', 0.85),
    colorParticle: colorGlow,
    colorTextSecondary: mix(colorPrimary, '#FFFFFF', 0.55),
    colorBorder: mix(colorPrimary, '#000000', 0.55),
  }
}

export const PLANET_THEMES = PLANETS.reduce((map, planet) => {
  map[planet.id] = buildTheme(planet)
  return map
}, {})

export const THEME_CSS_VARS = [
  ['--color-primary', 'colorPrimary'],
  ['--color-glow', 'colorGlow'],
  ['--color-secondary', 'colorSecondary'],
  ['--color-bg', 'colorBg'],
  ['--color-particle', 'colorParticle'],
  ['--color-text-secondary', 'colorTextSecondary'],
  ['--color-border', 'colorBorder'],
]
