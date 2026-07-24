// Datos de Sol y Luna (Fase 17). Mismo criterio de campos que PLANETS
// (data/planets.js), salvo gravity/dayLength/moons -que no aportan nada
// útil para una estrella o un satélite- reemplazados por diameter y
// rotationPeriod. distanceFromEarth (no distanceFromSun) para ambos: la
// distancia relevante y curiosa de mostrar es siempre "qué tan lejos está de
// nosotros", no la distancia del Sol a sí mismo.
// Fase 34: WebP (sharp, calidad 82) -sun.jpg -72%, moon.jpg -47%, las dos
// texturas más pesadas de todo el proyecto antes de esta conversión.
import sunTexture from '../assets/textures/sun.webp'
import moonTexture from '../assets/textures/moon.webp'
// Fase 50 (Android viejo): versión de 512px de ancho (sharp, calidad 75,
// ~24KB cada una vs. las 2K de arriba) para SunMoon.jsx en dispositivos de
// gama baja -a la escala en que se ven en ese layout, 2K nunca hizo falta,
// pero acá el punto no es solo el peso de descarga sino el costo de
// decodificar/subir 2 texturas de 2048x1024 a una GPU floja.
import sunTextureLow from '../assets/textures/sun-low.webp'
import moonTextureLow from '../assets/textures/moon-low.webp'

export const SUN_MOON = [
  {
    id: 'sun',
    name: 'Sol',
    type: 'Estrella enana amarilla (G2V)',
    distanceFromEarth: '149.6 millones de km (1 UA)',
    temperature: '5,500 °C en superficie (15,000,000 °C en el núcleo)',
    diameter: '1,392,700 km (109 veces la Tierra)',
    rotationPeriod: '~27 días (rotación diferencial: 25 en el ecuador, 36 en los polos)',
    funFact: 'El Sol concentra el 99.86% de la masa de todo el Sistema Solar: caben más de un millón de Tierras en su interior.',
    texture: sunTexture,
    textureLow: sunTextureLow,
    colorPrimary: '#FFD9A0',
    colorGlow: '#FFF4D6',
    colorSecondary: '#FF8C3B',
  },
  {
    id: 'moon',
    name: 'Luna',
    type: 'Satélite natural rocoso',
    distanceFromEarth: '384,400 km promedio',
    temperature: '-173 °C a 127 °C (sin atmósfera que module la temperatura)',
    diameter: '3,474 km (27% del diámetro terrestre)',
    rotationPeriod: '27.3 días (rotación síncrona: siempre muestra la misma cara a la Tierra)',
    funFact: 'La Luna se aleja de la Tierra unos 3.8 cm por año por la fricción de las mareas.',
    texture: moonTexture,
    textureLow: moonTextureLow,
    colorPrimary: '#C7CDD6',
    colorGlow: '#E8ECF2',
    colorSecondary: '#5B6B85',
  },
]
