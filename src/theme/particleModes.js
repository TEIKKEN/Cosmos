// Traduce el particleMode descriptivo de data/planets.js (texto en español,
// CLAUDE.md §7) a la clave técnica que consume SpaceBackground (Fase 14).
// Mapeado por id de planeta, no por el texto en español, para no acoplar el
// shader a una redacción que puede cambiar sin tocar el motor de render.
//
// Venus y Júpiter comparten 'haze' (niebla/bandas de niebla): no son
// planetas consecutivos en el carrusel, así que compartir tipo de partícula
// no rompe la regla de variación de CLAUDE.md §3 (solo prohíbe que dos
// planetas CONSECUTIVOS compartan atmósfera); el color dominante de cada uno
// sigue siendo distinto. Lo mismo aplica a Tierra/Neptuno con 'aurora'.
// 'dust' queda implementado y disponible aunque ningún planeta actual lo use
// todavía (Marte usa la variante más intensa, 'storm').
export const PARTICLE_MODE_BY_PLANET = {
  mercury: 'coldStars',
  venus: 'haze',
  earth: 'aurora',
  mars: 'storm',
  jupiter: 'haze',
  saturn: 'rings',
  // Urano (Fase 19): reutiliza 'haze' igual que Venus/Júpiter -sus vecinos
  // reales, Saturno ('rings') y Neptuno ('aurora'), usan otra cosa, así que
  // no hay dos consecutivos compartiendo modo (CLAUDE.md §3).
  uranus: 'haze',
  neptune: 'aurora',
}

export function getParticleMode(planetId) {
  return PARTICLE_MODE_BY_PLANET[planetId] ?? 'coldStars'
}

// Fase 31: ajuste fino por planeta sobre el MISMO sistema de partículas
// (SpaceBackground.jsx no cambia de técnica, solo recibe estos multiplicadores).
// Motivado por revisión visual: Marte ('storm') dominaba la escena -partículas
// de más y demasiado rápidas-, mientras que Urano ('haze') y Neptuno ('aurora')
// se veían planos/pálidos en comparación. `intensity` escala opacidad/densidad
// según el modo (Nebula: opacidad; Aurora: opacidad; dust/storm: conteo de
// partículas); `speedMultiplier` se aplica sobre la velocidad base del modo
// (MODE_SPEED en SpaceBackground.jsx), no la reemplaza.
//
// `useGlowColor`: por defecto todas las capas tiñen con colorPrimary (Hero.jsx).
// Para Neptuno, colorGlow (#5E86D6, más claro y vívido) es realmente más
// saturado que su colorPrimary (#274B8C, azul marino oscuro) -ahí sí conviene
// el cambio que sugiere el prompt. Para Urano NO se aplicó lo mismo aunque el
// prompt lo sugería en general: su colorGlow (#C9F2EE) es más PÁLIDO que su
// colorPrimary (#7FCFCB), así que usarlo ahí iría en contra del objetivo
// (más contraste, no menos) -se mantiene colorPrimary como tinte principal y
// colorGlow se reserva para la capa secundaria de puntos (`extraGlowStars`),
// donde un tinte más claro funciona bien como brillo puntual disperso.
// Fase 36 (revisión): Venus, Urano y Neptuno teñían TODO el Hero en vez de
// acentuarlo. Medido sobre las franjas laterales del encuadre (fondo puro,
// sin planeta ni titular contaminando la muestra), % de píxeles casi-negros
// por planeta: Mercurio 98.4, Marte 98.6, Tierra 98.0, Saturno 97.3,
// Júpiter 96.6 -banda sana- contra Venus 86.2, Urano 61.0 y Neptuno 55.4.
//
// Causa: los boosts de Urano/Neptuno se calibraron en la Fase 31 CONTRA UN
// FONDO NEGRO VACÍO, donde esos dos se veían planos y pálidos. La Fase 36
// agregó la galaxia envolvente + nebulosas, que es justamente la riqueza
// visual que faltaba entonces -así que el motivo original del boost quedó
// obsoleto, y el mismo multiplicador ahora actúa como filtro de color sobre
// toda la escena-. Se bajan por debajo de 1 (atenúan, ya no amplifican).
//
// Venus nunca tuvo entrada acá (usaba el default 1) pero igual se pasaba:
// comparte modo 'haze' con Júpiter y el MISMO multiplicador, pero su
// colorPrimary (#E8B94D) es mucho más luminoso que el de Júpiter (#B08968)
// -187 vs 143 de luminancia relativa-, y el shader tiñe con ese color. O
// sea: a igual `intensity`, un color más claro lava más. Por eso Venus
// necesita su propio valor por debajo de 1 aunque su modo esté "sin
// boostear" -el multiplicador no es comparable entre planetas de distinto
// brillo, hay que mirar el resultado, no el número-.
export const PARTICLE_TUNING_BY_PLANET = {
  venus: {
    intensity: 0.5,
  },
  mars: {
    intensity: 0.55,
    speedMultiplier: 0.5,
  },
  uranus: {
    intensity: 0.42,
    speedMultiplier: 1.15,
    extraGlowStars: true,
  },
  neptune: {
    intensity: 0.4,
    speedMultiplier: 1.1,
    useGlowColor: true,
    extraGlowStars: true,
  },
}

const DEFAULT_PARTICLE_TUNING = {
  intensity: 1,
  speedMultiplier: 1,
  useGlowColor: false,
  extraGlowStars: false,
}

export function getParticleTuning(planetId) {
  return { ...DEFAULT_PARTICLE_TUNING, ...PARTICLE_TUNING_BY_PLANET[planetId] }
}
