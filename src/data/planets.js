// Fase 22: texturas reales (CLAUDE.md §9, etapa 2). Se importan (no se
// referencian como string suelto) para que Vite las incluya en el bundle con
// hash y devuelva la URL resuelta -esa URL sirve tanto para useTexture en el
// Hero 3D como para background-image en las tarjetas CSS del carrusel-.
//
// Fase 34: convertidas a WebP (sharp, calidad 82) donde efectivamente pesa
// menos que el .jpg original -en 2 de los 11 archivos (mercury, earth_clouds)
// el WebP resultó MÁS pesado que el .jpg (imágenes ya muy comprimidas/de alta
// entropía), así que esas dos se quedan en .jpg a propósito, no por
// descuido. Los .jpg originales de las que SÍ se convirtieron siguen en
// disco (no se borraron, ver nota en CLAUDE.md §12) pero ya no los importa
// nada.
import mercuryTexture from '../assets/textures/mercury.jpg'
import venusTexture from '../assets/textures/venus.webp'
import earthDayTexture from '../assets/textures/earth_day.webp'
import earthNightTexture from '../assets/textures/earth_night.webp'
import earthCloudsTexture from '../assets/textures/earth_clouds.jpg'
import marsTexture from '../assets/textures/mars.webp'
import jupiterTexture from '../assets/textures/jupiter.webp'
import saturnTexture from '../assets/textures/saturn.webp'
import saturnRingTexture from '../assets/textures/saturn_ring.png'
import uranusTexture from '../assets/textures/uranus.webp'
import neptuneTexture from '../assets/textures/neptune.webp'

// Fase 45: `textureLow` -256x128, generadas con sharp desde las de arriba,
// SOLO para SolarSystem.jsx. Esa vista renderiza las 8 esferas a un tamaño
// real en pantalla de apenas ~25-85px de diámetro (radio 0.32-1.05 unidades
// de mundo, cámara a ~19 unidades, FOV 50°) -cargar ahí las mismas texturas
// 2K que usan Hero/Carrusel (975KB combinadas) es puro desperdicio de ancho
// de banda para un detalle que nunca se ve a ese tamaño. 975KB -> 24.9KB
// (-97%) combinadas. `texture` (2K) sigue intacto para Hero/Carrusel/
// PlanetInfo, no se tocó nada de eso.
import mercuryTextureLow from '../assets/textures/solar-system/mercury.webp'
import venusTextureLow from '../assets/textures/solar-system/venus.webp'
import earthTextureLow from '../assets/textures/solar-system/earth_day.webp'
import marsTextureLow from '../assets/textures/solar-system/mars.webp'
import jupiterTextureLow from '../assets/textures/solar-system/jupiter.webp'
import saturnTextureLow from '../assets/textures/solar-system/saturn.webp'
import uranusTextureLow from '../assets/textures/solar-system/uranus.webp'
import neptuneTextureLow from '../assets/textures/solar-system/neptune.webp'

// Fase 23: galería de imágenes reales por planeta (4 por planeta). Se importan
// (URL con hash vía Vite) igual que las texturas. OJO: los archivos entregados
// NO siguen la nomenclatura {planetId}/1..4.jpg que anunciaba el prompt; las
// carpetas mezclan mayúsculas ("Mercury", "Jupiter"), una está en español
// ("Saturno") y los nombres son "{planeta}galery[N].jpg" (con "galery" mal
// escrito en el archivo, se respeta tal cual). Neptuno además trae un typo en
// su 4ª imagen ("neptuneneptunegalery3.jpg"). Se referencian con el nombre
// EXACTO en disco -incluida la caja- para que el build no dependa de un FS
// case-insensitive (Windows) y siga funcionando en despliegues Linux.
//
// Fase 34: mismo criterio WebP que las texturas de arriba -todas convertidas
// salvo venusgalery3 (el WebP dio más pesado que el .jpg original, se queda
// en .jpg).
import mercuryGallery0 from '../assets/gallery/Mercury/mercurygalery.webp'
import mercuryGallery1 from '../assets/gallery/Mercury/mercurygalery1.webp'
import mercuryGallery2 from '../assets/gallery/Mercury/mercurygalery2.webp'
import mercuryGallery3 from '../assets/gallery/Mercury/mercurygalery3.webp'
import venusGallery0 from '../assets/gallery/Venus/venusgalery.webp'
import venusGallery1 from '../assets/gallery/Venus/venusgalery1.webp'
import venusGallery2 from '../assets/gallery/Venus/venusgalery2.webp'
import venusGallery3 from '../assets/gallery/Venus/venusgalery3.jpg'
import earthGallery0 from '../assets/gallery/Earth/earthgalery.webp'
import earthGallery1 from '../assets/gallery/Earth/earthgalery1.webp'
import earthGallery2 from '../assets/gallery/Earth/earthgalery2.webp'
import earthGallery3 from '../assets/gallery/Earth/earthgalery3.webp'
import marsGallery0 from '../assets/gallery/Mars/marsgalery.webp'
import marsGallery1 from '../assets/gallery/Mars/marsgalery1.webp'
import marsGallery2 from '../assets/gallery/Mars/marsgalery2.webp'
import marsGallery3 from '../assets/gallery/Mars/marsgalery3.webp'
import jupiterGallery0 from '../assets/gallery/Jupiter/jupitergalery.webp'
import jupiterGallery1 from '../assets/gallery/Jupiter/jupitergalery1.webp'
import jupiterGallery2 from '../assets/gallery/Jupiter/jupitergalery2.webp'
import jupiterGallery3 from '../assets/gallery/Jupiter/jupitergalery3.webp'
import saturnGallery0 from '../assets/gallery/Saturno/saturngalery.webp'
import saturnGallery1 from '../assets/gallery/Saturno/saturngalery1.webp'
import saturnGallery2 from '../assets/gallery/Saturno/saturngalery2.webp'
import saturnGallery3 from '../assets/gallery/Saturno/saturngalery3.webp'
import uranusGallery0 from '../assets/gallery/uranus/uranusgalery.webp'
import uranusGallery1 from '../assets/gallery/uranus/uranusgalery1.webp'
import uranusGallery2 from '../assets/gallery/uranus/uranusgalery2.webp'
import uranusGallery3 from '../assets/gallery/uranus/uranusgalery3.webp'
import neptuneGallery0 from '../assets/gallery/neptune/neptunegalery.webp'
import neptuneGallery1 from '../assets/gallery/neptune/neptunegalery1.webp'
import neptuneGallery2 from '../assets/gallery/neptune/neptunegalery2.webp'
import neptuneGallery3 from '../assets/gallery/neptune/neptuneneptunegalery3.webp'

export const PLANETS = [
  {
    id: 'mercury',
    name: 'Mercurio',
    type: 'Planeta rocoso',
    distanceFromSun: '57.9 millones de km',
    temperature: '167 °C promedio (-180 °C a 430 °C)',
    gravity: '3.7 m/s²',
    dayLength: '58.6 días terrestres',
    moons: 0,
    funFact: 'Un día en Mercurio (58.6 días terrestres) dura más que la mitad de su año (88 días terrestres).',
    funFacts: [
      'A pesar de estar más cerca del Sol, Mercurio no es el planeta más caliente: ese récord lo tiene Venus, por su atmósfera densa.',
      'Mercurio se está encogiendo: su núcleo se enfría y contrae la corteza, formando enormes acantilados llamados "rupes".',
      'Un año en Mercurio dura menos que dos de sus propios días solares completos.',
    ],
    // Fase 29: titular editorial de una sola oración -reemplaza el bloque
    // Tipo/Distancia/Día en la tarjeta del carrusel horizontal, que ya
    // duplicaba en detalle lo que muestra PlanetInfo.jsx más abajo.
    highlight: 'El planeta más cercano al Sol y el más rápido en orbitarlo.',
    tagline: 'El planeta más veloz',
    avgTemperature: '167 °C',
    yearLength: '88 días terrestres',
    planetType: 'Rocoso',
    composition: 'Roca y metal (núcleo de hierro enorme)',
    atmosphere: 'Prácticamente sin atmósfera',
    featuredMission: 'MESSENGER',
    uniqueFeature: {
      icon: 'Shrink',
      title: 'Un planeta que se encoge',
      description: 'Su núcleo se enfría y contrae la corteza, formando gigantescos acantilados llamados rupes.',
    },
    colorPrimary: '#8C8C8C',
    colorGlow: '#FFFFFF',
    colorSecondary: '#1A1A1A',
    particleMode: 'estrellas frías',
    texture: mercuryTexture,
    textureLow: mercuryTextureLow,
    gallery: [mercuryGallery0, mercuryGallery1, mercuryGallery2, mercuryGallery3],
  },
  {
    id: 'venus',
    name: 'Venus',
    type: 'Planeta rocoso',
    distanceFromSun: '108.2 millones de km',
    temperature: '464 °C promedio',
    gravity: '8.87 m/s²',
    dayLength: '243 días terrestres (rotación retrógrada)',
    moons: 0,
    funFact: 'Venus gira en sentido contrario al resto de los planetas: allí el Sol sale por el oeste.',
    funFacts: [
      'Venus es el objeto más brillante del cielo nocturno después de la Luna.',
      'Su atmósfera de dióxido de carbono genera un efecto invernadero tan extremo que derretiría plomo en la superficie.',
      'Un día en Venus dura más que un año venusino completo.',
    ],
    highlight: 'El planeta más caliente del Sistema Solar, escondido bajo una atmósfera abrasadora.',
    tagline: 'El planeta más caliente',
    avgTemperature: '464 °C',
    yearLength: '225 días terrestres',
    planetType: 'Rocoso',
    composition: 'Roca y metal, atmósfera densa de CO₂',
    atmosphere: 'Densa, rica en CO₂',
    featuredMission: 'Magellan',
    uniqueFeature: {
      icon: 'RotateCcw',
      title: 'Un día más largo que su año',
      description: 'Gira tan lento y al revés que un día venusino (243 días) dura más que su año (225 días).',
    },
    colorPrimary: '#E8B94D',
    colorGlow: '#FFD97A',
    colorSecondary: '#C97A2B',
    particleMode: 'niebla',
    texture: venusTexture,
    textureLow: venusTextureLow,
    gallery: [venusGallery0, venusGallery1, venusGallery2, venusGallery3],
  },
  {
    id: 'earth',
    name: 'Tierra',
    type: 'Planeta rocoso',
    distanceFromSun: '149.6 millones de km',
    temperature: '15 °C promedio',
    gravity: '9.81 m/s²',
    dayLength: '24 horas',
    moons: 1,
    funFact: 'La Tierra es el único planeta conocido con placas tectónicas activas y vida.',
    funFacts: [
      'La Tierra es el único planeta que no lleva el nombre de un dios griego o romano.',
      'Su campo magnético nos protege del viento solar y hace posible la vida tal como la conocemos.',
      'El 71% de la superficie terrestre está cubierta por agua, pero menos del 3% es agua dulce.',
    ],
    highlight: 'El único mundo conocido con vida — y con océanos líquidos en su superficie.',
    tagline: 'El planeta azul',
    avgTemperature: '15 °C',
    yearLength: '365 días',
    planetType: 'Rocoso',
    composition: 'Roca y metal, agua líquida en superficie',
    atmosphere: 'Nitrógeno y oxígeno',
    featuredMission: 'Estación Espacial Internacional (ISS)',
    colorPrimary: '#2E6F9E',
    colorGlow: '#8FD3FF',
    colorSecondary: '#3FA66B',
    particleMode: 'auroras suaves',
    // Caso especial Tierra (CLAUDE.md §7 / prompt Fase 22): mapa base de día,
    // más capa de nubes en movimiento y mapa nocturno como emissiveMap.
    texture: earthDayTexture,
    textureLow: earthTextureLow,
    textureNight: earthNightTexture,
    textureClouds: earthCloudsTexture,
    gallery: [earthGallery0, earthGallery1, earthGallery2, earthGallery3],
  },
  {
    id: 'mars',
    name: 'Marte',
    type: 'Planeta rocoso',
    distanceFromSun: '227.9 millones de km',
    temperature: '-65 °C promedio',
    gravity: '3.71 m/s²',
    dayLength: '24.6 horas',
    moons: 2,
    funFact: 'El Monte Olimpo de Marte es el volcán más grande del Sistema Solar, casi el triple de alto que el Everest.',
    funFacts: [
      'Marte tiene las mismas cuatro estaciones que la Tierra, pero cada una dura casi el doble por su órbita más larga.',
      'Sus dos lunas, Fobos y Deimos, son diminutas y de forma irregular: probablemente asteroides capturados.',
      'El cielo de Marte se ve rojizo de día y azulado al atardecer, justo al revés que en la Tierra.',
    ],
    highlight: 'El planeta rojo esconde el volcán más alto de todo el Sistema Solar.',
    tagline: 'El planeta rojo',
    avgTemperature: '-63 °C',
    yearLength: '687 días terrestres',
    planetType: 'Rocoso',
    composition: 'Roca y óxido de hierro',
    atmosphere: 'Muy delgada (CO₂)',
    featuredMission: 'Perseverance',
    uniqueFeature: {
      icon: 'Mountain',
      title: 'Monte Olimpo',
      description: 'Un volcán escudo de 21.1 km de altura y 600 km de diámetro — más del doble que el Everest.',
    },
    colorPrimary: '#B7410E',
    colorGlow: '#FF7A45',
    colorSecondary: '#7A2E10',
    particleMode: 'polvo / tormenta',
    texture: marsTexture,
    textureLow: marsTextureLow,
    gallery: [marsGallery0, marsGallery1, marsGallery2, marsGallery3],
  },
  {
    id: 'jupiter',
    name: 'Júpiter',
    type: 'Gigante gaseoso',
    distanceFromSun: '778.5 millones de km',
    temperature: '-110 °C promedio',
    gravity: '24.79 m/s²',
    dayLength: '9.9 horas',
    moons: 95,
    funFact: 'La Gran Mancha Roja de Júpiter es una tormenta más grande que la Tierra, activa desde hace siglos.',
    funFacts: [
      'Júpiter actúa como un escudo cósmico: su gravedad desvía muchos asteroides y cometas que podrían llegar a la Tierra.',
      'Tiene al menos 95 lunas conocidas, incluyendo Ganímedes, la luna más grande del Sistema Solar.',
      'Su campo magnético es tan potente que genera auroras permanentes en sus polos.',
    ],
    highlight: 'El planeta más grande del Sistema Solar, protegido por una tormenta que dura siglos.',
    tagline: 'El gigante del Sistema Solar',
    avgTemperature: '-110 °C',
    yearLength: '~12 años terrestres',
    planetType: 'Gigante gaseoso',
    composition: 'Hidrógeno y helio',
    atmosphere: 'Hidrógeno y helio, con bandas de nubes',
    featuredMission: 'Juno',
    uniqueFeature: {
      icon: 'Wind',
      title: 'La Gran Mancha Roja',
      description: 'Tormenta anticiclónica más grande que la Tierra, activa hace más de 150 años.',
    },
    colorPrimary: '#B08968',
    colorGlow: '#F2D9B1',
    colorSecondary: '#6E4B2A',
    particleMode: 'bandas de niebla',
    // Fase 32 (revisión visual): en el Carrusel, el globo de cada planeta usa
    // el mismo tamaño de tarjeta -Júpiter, el más grande del Sistema Solar,
    // no se percibía como tal aunque su propio `highlight` lo dijera. Ver
    // `globeScale` en PlanetCard.jsx/Carousel3D.css (multiplicador sobre el
    // diámetro base del globo, 1 = tamaño estándar de las demás tarjetas).
    globeScale: 1.35,
    texture: jupiterTexture,
    textureLow: jupiterTextureLow,
    gallery: [jupiterGallery0, jupiterGallery1, jupiterGallery2, jupiterGallery3],
  },
  {
    id: 'saturn',
    name: 'Saturno',
    type: 'Gigante gaseoso',
    distanceFromSun: '1,434 millones de km',
    temperature: '-140 °C promedio',
    gravity: '10.44 m/s²',
    dayLength: '10.7 horas',
    moons: 146,
    funFact: 'Los anillos de Saturno están hechos principalmente de hielo y roca, y tienen apenas unos 10 metros de espesor en promedio.',
    funFacts: [
      'Saturno es tan poco denso que, si existiera un océano suficientemente grande, flotaría en el agua.',
      'Sus anillos están formados por miles de millones de fragmentos de hielo y roca de distintos tamaños.',
      'Titán, su luna más grande, tiene lagos y ríos de metano líquido.',
    ],
    highlight: 'Conocido por sus espectaculares anillos de hielo y roca.',
    tagline: 'El señor de los anillos',
    avgTemperature: '-140 °C',
    yearLength: '~29 años terrestres',
    planetType: 'Gigante gaseoso',
    composition: 'Hidrógeno y helio',
    atmosphere: 'Hidrógeno y helio, con bandas de nubes',
    featuredMission: 'Cassini-Huygens',
    uniqueFeature: {
      icon: 'CircleDot',
      title: 'Anillos de hielo y roca',
      description: 'Miles de millones de fragmentos, de apenas unos 10 metros de espesor en promedio.',
    },
    // Fase 32 (revisión visual): segundo planeta de referencia de tamaño
    // grande en el Carrusel, junto a Júpiter (ver su comentario `globeScale`
    // arriba) -menor que el de Júpiter, consistente con ser el segundo
    // gigante gaseoso más grande, no el primero.
    globeScale: 1.18,
    colorPrimary: '#D9B382',
    colorGlow: '#F5E1B8',
    colorSecondary: '#A67C4A',
    particleMode: 'anillos',
    // Caso especial Saturno (prompt Fase 22): globo + anillo con su textura.
    texture: saturnTexture,
    textureLow: saturnTextureLow,
    textureRing: saturnRingTexture,
    gallery: [saturnGallery0, saturnGallery1, saturnGallery2, saturnGallery3],
  },
  {
    // Agregado en la Fase 19 (banda horizontal infinita, estilo ApeChain):
    // no estaba en el set original de 7 planetas. Insertado en su lugar
    // real entre Saturno y Neptuno; ver CLAUDE.md §7 (paleta) y el ajuste de
    // radios en scenes/SolarSystem/solarSystemLayout.js y de la carta 7 en
    // scenes/Carousel3D/carouselLayout.js.
    id: 'uranus',
    name: 'Urano',
    type: 'Gigante de hielo',
    distanceFromSun: '2,871 millones de km',
    temperature: '-195 °C promedio',
    gravity: '8.69 m/s²',
    dayLength: '17.2 horas (rotación retrógrada, eje inclinado 98°)',
    moons: 28,
    funFact: 'Urano gira "de costado": su eje de rotación está inclinado 98°, así que prácticamente rueda alrededor del Sol en vez de girar como una peonza.',
    funFacts: [
      'Urano fue el primer planeta descubierto con un telescopio, por William Herschel en 1781.',
      'Su color azul verdoso pálido viene del metano de su atmósfera, que absorbe la luz roja.',
      'Por su inclinación extrema, cada polo de Urano pasa unos 21 años seguidos bajo el Sol y otros 21 en oscuridad total.',
    ],
    highlight: 'Gira de costado, con su eje inclinado casi 98 grados.',
    tagline: 'El planeta inclinado',
    avgTemperature: '-195 °C',
    yearLength: '~84 años terrestres',
    planetType: 'Gigante de hielo',
    composition: 'Hielo, agua, amoníaco y metano',
    atmosphere: 'Hidrógeno, helio y metano (le da su color)',
    featuredMission: 'Voyager 2',
    colorPrimary: '#7FCFCB',
    colorGlow: '#C9F2EE',
    colorSecondary: '#3E8C86',
    particleMode: 'bruma helada',
    texture: uranusTexture,
    textureLow: uranusTextureLow,
    gallery: [uranusGallery0, uranusGallery1, uranusGallery2, uranusGallery3],
  },
  {
    id: 'neptune',
    name: 'Neptuno',
    type: 'Gigante de hielo',
    distanceFromSun: '4,495 millones de km',
    temperature: '-200 °C promedio',
    gravity: '11.15 m/s²',
    dayLength: '16.1 horas',
    moons: 16,
    funFact: 'Neptuno tiene los vientos más rápidos del Sistema Solar, con ráfagas de hasta 2,100 km/h.',
    funFacts: [
      'Neptuno fue descubierto por cálculos matemáticos antes de ser observado directamente, en 1846.',
      'Su luna Tritón orbita en sentido contrario a la rotación del planeta, algo único entre las grandes lunas.',
      'Un año en Neptuno equivale a unos 165 años terrestres.',
    ],
    highlight: 'El planeta más ventoso, con ráfagas que superan los 2,000 km/h.',
    tagline: 'El planeta más ventoso',
    avgTemperature: '-200 °C',
    yearLength: '~165 años terrestres',
    planetType: 'Gigante de hielo',
    composition: 'Hielo, agua, amoníaco y metano',
    atmosphere: 'Hidrógeno, helio y metano, vientos extremos',
    featuredMission: 'Voyager 2',
    colorPrimary: '#274B8C',
    colorGlow: '#5E86D6',
    colorSecondary: '#12224A',
    particleMode: 'auroras intensas',
    texture: neptuneTexture,
    textureLow: neptuneTextureLow,
    gallery: [neptuneGallery0, neptuneGallery1, neptuneGallery2, neptuneGallery3],
  },
]
