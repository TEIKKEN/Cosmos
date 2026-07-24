// Constantes de la transición Sol<->Luna (Fase 17), separadas del
// componente por el mismo motivo que carouselLayout.js: son los únicos
// números "mágicos" del efecto, y quedan más fáciles de ajustar juntos.
export const SPHERE_RADIUS = 2.2
export const CAMERA_POSITION = [0, 0, 7]

export const OUT_X = 4.5 // distancia lateral a la que sale/entra el cuerpo inactivo
export const EXIT_SCALE = 0.35
export const EXIT_ROTATION_Y = Math.PI * 0.35

// Fase 32: el Sol tiene su propia escala "activa" (aplicada encima del scale
// 1 que hasta acá compartían ambos cuerpos) para verse notoriamente más
// grande que la Luna al mostrarse -exagerada más allá de la proporción real
// (~400x), que en este layout compacto sería inutilizable-. EXIT_SCALE sigue
// siendo un RATIO sobre el scale activo de cada cuerpo (se multiplica por el
// scale del Sol solo cuando el Sol es el que sale, ver SunMoon.jsx), así que
// la Luna -con scale activo 1, sin cambios- exit-ea exactamente igual que
// antes, en cualquier breakpoint.
//
// Fase 47 (segunda numeración de esta fecha; ver CLAUDE.md): el Sol
// notoriamente más grande seguía cortándose horizontalmente en desktop pese
// a los ajustes de cámara de las Fases 34/38 -CameraFit ya hace lo que puede
// (Fase 39: sigue el tamaño REAL de cada esfera cuadro a cuadro, nunca un
// valor discreto), pero el propio SUN_SCALE=1.8 en un layout de escritorio
// (esfera + panel de texto lado a lado, aspect más angosto que el que tenía
// en mente la Fase 32) exigía más espacio vertical del que el frustum podía
// darle sin alejar tanto la cámara que el resto de la composición se viera
// perdida-. En vez de seguir ajustando cámara/contenedor (ya se intentó dos
// veces), se resuelve por tamaño: el Sol ya NO es más grande que la Luna en
// desktop -mismo criterio de ancho que ya separa el layout apilado del
// layout lado a lado en este mismo archivo/CSS (SunMoon.css, `max-width:
// 860px`)-. En mobile, SUN_SCALE_MOBILE sigue en 1.8, sin cambios: ahí el
// layout apilado ya tenía margen vertical de sobra y el usuario confirmó
// que se ve bien.
export const SUN_SCALE_MOBILE = 1.8
export const SUN_SCALE_DESKTOP = 0.9
export const SUN_MOON_DESKTOP_BREAKPOINT = 860

export const TL_DURATION = 1.2
export const TL_EASE = 'power3.inOut'
export const MORPH_RATIO = 0.72
export const MORPH_DURATION = TL_DURATION * MORPH_RATIO

// Fase 50 (Android viejo, gama baja): medido con Playwright bajo throttling
// de CPU 6x -no es la escena en reposo la que se traba (idle: ~7-10ms/frame
// incluso throttled), es específicamente esta transición- que el costo real
// vive en la CANTIDAD de propiedades que GSAP mueve en paralelo cuadro a
// cuadro durante TL_DURATION completo (posición/escala/rotación/opacidad de
// 2 mallas 3D + 8 tweens DOM de morph de texto + el tween de color de
// SUNMOON_CSS_VARS, cada uno forzando su propio recálculo). Acortar la
// duración no reduce el costo POR CUADRO, pero sí el número de cuadros caros
// que hay que sostener -de ~72 a ~35 cuadros a 60fps-, que es exactamente lo
// que se percibe como "se congela más tiempo". Combinado con el material/
// geometría/textura reducidos de abajo (SunMoon.jsx), no solo con esto.
export const TL_DURATION_LOW = 0.6

export const IDLE_ROTATION_SPEED = 0.06

// Fase 50: 64x64 es más que suficiente para una esfera texturizada de este
// tamaño en pantalla, pero cuesta ~4x los triángulos/fragmentos de una malla
// de 32x32 -imperceptible en el resultado final a esta escala, real en el
// costo de sombreado por cuadro en una GPU floja-.
export const SPHERE_SEGMENTS = 64
export const SPHERE_SEGMENTS_LOW = 28

// Paleta local de la sección (no toca document.documentElement -CLAUDE.md
// §8-, solo las CSS vars propias de .sun-moon). Cálida para el Sol, fría
// para la Luna: nunca comparten dominante ni glow (CLAUDE.md §3).
export const SUNMOON_THEMES = {
  sun: {
    bg: '#1a0f05',
    glow: '#FFD9A0',
    accent: '#FF8C3B',
  },
  moon: {
    bg: '#0a0d14',
    glow: '#C7CDD6',
    accent: '#5B6B85',
  },
}

export const SUNMOON_CSS_VARS = [
  ['--sunmoon-bg', 'bg'],
  ['--sunmoon-glow', 'glow'],
  ['--sunmoon-accent', 'accent'],
]
