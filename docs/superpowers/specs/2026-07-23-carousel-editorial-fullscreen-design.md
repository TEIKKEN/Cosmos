# Fase 37 — Rediseño del Carrusel: contenido editorial, pantalla completa, movimiento lento

> Nota de numeración: el prompt de origen tituló esta fase "FASE 36", pero ese número
> ya está cerrado en CLAUDE.md §12 (fondo galáctico/nebulosas, 2026-07-22, con tres
> rondas de revisión el mismo día). Se registra como Fase 37, mismo criterio de
> "no renumerar" que Fases 29/31/32/35/36.

## Contexto

El carrusel actual (Fase 29/31/32) es una cinta horizontal infinita: 3 copias del
set de 8 planetas en un único plano CSS, moviéndose solas a ritmo constante,
arrastrables con mouse/touch. Varias tarjetas (~440px c/u en desktop) son visibles
a la vez; solo una está "en foco" (la más cercana al centro).

Esta fase reemplaza el contenido y las dimensiones de la tarjeta: cada planeta pasa
a ocupar el 100% del ancho del viewport, con un panel editorial rico (título,
tagline, descripción, bloques de datos con ícono) en vez del bloque mínimo actual
(globo + nombre + una oración `highlight`). Referencia visual entregada por el
usuario: título gigante + tagline a la izquierda, planeta grande a la derecha,
panel de datos en 2 columnas debajo (bloque distintivo + 3 bloques de datos
apilados), dock de miniaturas de planetas fijo abajo.

No se reescribe: el store de Zustand, el sistema de temas, la textura/rotación CSS
del globo (Fase 29), ni ninguna otra sección del sitio.

## 1. Datos (`data/planets.js`)

Campos **reutilizados tal cual** (ya consumidos por PlanetInfo.jsx, comparatorMetrics.js,
Trivia.jsx — no se tocan): `type`, `temperature`, `dayLength`, `gravity`,
`distanceFromSun`, `moons`, `funFact`, `funFacts`, `colorPrimary/Glow/Secondary`,
`particleMode`, `texture*`, `gallery`, `globeScale`.

`description` del brief = el campo `highlight` ya existente (el texto de Marte en
la imagen de referencia coincide palabra por palabra con `highlight` de Marte en
el archivo actual). No se duplica.

Campos **nuevos**, agregados a los 8 planetas:

| Campo | Tipo | Ejemplo (Marte) |
|---|---|---|
| `tagline` | string corta | "El planeta rojo" |
| `avgTemperature` | string limpia (vs. `temperature`, que es prosa con rango) | "-63 °C" |
| `yearLength` | string | "687 días terrestres" |
| `planetType` | string corta (vs. `type`, que ya dice "Planeta rocoso") | "Rocoso" |
| `composition` | string resumida | "Roca y óxido de hierro" |
| `atmosphere` | string una línea | "Muy delgada (CO₂)" |
| `featuredMission` | string | "Perseverance" |

Campo **nuevo opcional**, solo en Mercurio/Venus/Marte/Júpiter/Saturno:

```js
uniqueFeature: {
  icon: 'Mountain',      // nombre de ícono lucide-react
  title: 'Monte Olimpo',
  description: 'Un volcán escudo de 21.1 km de altura y 600 km de diámetro — más del doble que el Everest.',
}
```

Valores propuestos para los 8 planetas (a completar en la implementación,
verificando nombres de ícono reales en lucide-react antes de usarlos):

- **Mercurio**: planetType "Rocoso", avgTemperature "167 °C", yearLength "88 días
  terrestres", composition "Roca y metal (núcleo de hierro enorme)", atmosphere
  "Prácticamente sin atmósfera", featuredMission "MESSENGER". uniqueFeature: "Un
  planeta que se encoge" — su núcleo se enfría y contrae la corteza, formando
  gigantescos acantilados (rupes).
- **Venus**: "Rocoso", "464 °C", "225 días terrestres", "Roca y metal, atmósfera
  densa de CO₂", "Densa, rica en CO₂", "Magellan". uniqueFeature: "Un día más largo
  que su año" — gira tan lento y al revés que un día venusino (243 días) dura más
  que su año (225 días).
- **Tierra**: "Rocoso", "15 °C", "365 días", "Roca y metal, agua líquida en
  superficie", "Nitrógeno y oxígeno", "Estación Espacial Internacional (ISS)". Sin
  uniqueFeature.
- **Marte**: "Rocoso", "-63 °C", "687 días terrestres", "Roca y óxido de hierro",
  "Muy delgada (CO₂)", "Perseverance". uniqueFeature: "Monte Olimpo" (ver tabla
  arriba).
- **Júpiter**: "Gigante gaseoso", "-110 °C", "~12 años terrestres", "Hidrógeno y
  helio", "Hidrógeno y helio, con bandas de nubes", "Juno". uniqueFeature: "La Gran
  Mancha Roja" — tormenta anticiclónica más grande que la Tierra, activa hace más
  de 150 años.
- **Saturno**: "Gigante gaseoso", "-140 °C", "~29 años terrestres", "Hidrógeno y
  helio", "Hidrógeno y helio, con bandas de nubes", "Cassini-Huygens".
  uniqueFeature: "Anillos de hielo y roca" — miles de millones de fragmentos, de
  apenas unos 10 metros de espesor en promedio.
- **Urano**: "Gigante de hielo", "-195 °C", "~84 años terrestres", "Hielo, agua,
  amoníaco y metano", "Hidrógeno, helio y metano (le da su color)", "Voyager 2".
  Sin uniqueFeature.
- **Neptuno**: "Gigante de hielo", "-200 °C", "~165 años terrestres", "Hielo,
  agua, amoníaco y metano", "Hidrógeno, helio y metano, vientos extremos",
  "Voyager 2". Sin uniqueFeature.

## 2. Contenido de la tarjeta (100vw)

Layout de dos zonas (desktop: lado a lado; mobile: apiladas):

- **Zona editorial** (izquierda en desktop): nombre del planeta en tipografía muy
  grande (`--font-heading`), `tagline` debajo, `description` (=`highlight`) como
  oración corta.
- **Zona del globo** (derecha en desktop): el mismo globo CSS con textura +
  rotación de la Fase 29/31, escalado notoriamente más grande.
- **Grid de datos** (debajo de ambas, ancho completo): hasta 4 bloques fijos +
  1 opcional:
  1. **Datos clave** (ícono termómetro): `planetType`, `avgTemperature`,
     `atmosphere`, `composition`.
  2. **Tiempo** (ícono reloj/órbita): `dayLength`, `yearLength`.
  3. **Lunas** (ícono luna): `moons` (cuenta ya existente).
  4. **Exploración** (ícono cohete): `featuredMission`.
  5. **Bloque distintivo** (solo 5 planetas): `uniqueFeature.icon/title/description`
     + botón "Descubrir en detalle" que hace scroll suave hasta `#planet-info`
     (PlanetInfo ya tiene un id de sección, a confirmar en la implementación).
- **Dock inferior**: fila de 8 miniaturas circulares (mismo globo CSS a tamaño
  chico, ~64–72px) + nombre debajo de cada una. La miniatura del planeta
  actualmente enfocado tiene el anillo/glow persistente (mismo lenguaje visual que
  `PlanetRail`, Fase 28).

## 3. Interacción y movimiento

Cambio de arquitectura respecto a Fase 29 (de "marquesina de scroll libre" a
"carrusel paginado con snap"):

- **Auto-drift**: se mantiene el mecanismo de tween continuo de GSAP
  (`repeat: -1, ease: 'none'`), pero con `SECONDS_PER_CARD` multiplicado
  ~5x (propuesta inicial: 16s/tarjeta desktop, 19s/tarjeta mobile — ajustable
  a mano tras verlo, dentro del rango 4-6x que pidió el usuario).
- **Drag**: al soltar, en vez de normalizar `x` a un rango canónico y dejarlo
  donde cayó (comportamiento actual), se anima (`gsap.to`, easing corto) hasta
  el borde de tarjeta más cercano (`Math.round(x / pitch) * pitch`) — esto
  produce naturalmente el umbral pedido por el prompt sin lógica de threshold
  aparte: arrastrar menos de medio ancho de pantalla vuelve a la tarjeta
  actual, más de medio ancho avanza a la siguiente.
- **Foco vs. selección, mismo principio que Fase 29**: el auto-drift cambia
  QUÉ CONTENIDO se muestra (la tarjeta que queda centrada), pero nunca llama a
  `setActivePlanet` por sí solo — evita que el tema global de todo el sitio
  cambie solo, sin que el usuario haga nada, mientras alguien está leyendo.
  Solo dos acciones llaman a `setActivePlanet`: (a) el snap tras un arrastre
  real, (b) un click en una miniatura del dock. Ambas además matan/pausan el
  auto-drift con la misma rampa de `timeScale` ya existente, y lo reprograman
  tras `RESUME_DELAY` desde la posición ya asentada.
- El anillo del dock refleja el foco local (qué se ve en pantalla), no
  necesariamente el tema global ya seleccionado — pueden diferir brevemente
  solo durante el auto-drift pasivo.

## 4. Responsive

- Desktop/tablet ancho: zona editorial + globo lado a lado, grid de datos en
  fila debajo, dock en fila completa.
- Mobile: apilado (título/tagline/descripción → globo más chico → bloques de
  datos en columna → dock). La tarjeta puede superar 100vh en mobile (scroll
  vertical dentro de la tarjeta) en vez de forzar todo por encima del pliegue.
- El dock, si no entra en el ancho de pantalla, permite scroll horizontal
  propio (independiente del drag del carrusel).

## Fuera de alcance

- No se toca `PlanetRail` (nav global), `PlanetInfo`, `Comparator`, `Trivia`,
  `SolarSystem` ni ningún store salvo las llamadas ya existentes a
  `setActivePlanet`.
- No se agregan ilustraciones custom (SVG comparativo tipo "Everest vs Monte
  Olimpo" de la imagen de referencia) — solo íconos lucide-react + texto, por
  decisión explícita del usuario.
- No se renumera el checklist de fases existente en CLAUDE.md §10; se agrega
  como Fase 37 nueva, siguiendo el mismo criterio que las fases anteriores con
  colisión de número.

## Verificación esperada (a confirmar en la implementación)

- Playwright, desktop y mobile: cada tarjeta ocupa 100% del ancho, contenido
  editorial completo y legible, dock con anillo correcto en el planeta
  enfocado, drag corto vuelve a la tarjeta actual, drag largo avanza y
  retemiza el sitio, click en dock retemiza inmediatamente, auto-drift visible
  pero mucho más lento que la versión anterior, sin errores de consola.
- Confirmar que `PlanetInfo.jsx` tiene un id de sección alcanzable por el botón
  "Descubrir en detalle" (o agregar uno si no existe, sin tocar su lógica
  interna).
