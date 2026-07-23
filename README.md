# COSMOS

Una experiencia cinematográfica del Sistema Solar construida en React + Three.js. COSMOS no es una web para leer información sobre los planetas: es un viaje donde cada scroll es un desplazamiento, cada transición es una maniobra, y cada planeta transforma el ambiente visual completo del sitio (iluminación, partículas, paleta de color) mientras lo atravesás.

## Secciones

Loading → Hero → Carrusel 3D → Planeta destacado → Comparador → Sistema Solar → Sol y Luna → Curiosidades → Footer.

## Stack técnico

- **React 18** + **Vite**
- **Three.js** + **@react-three/fiber** + **@react-three/drei** — versiones fijadas exactas (sin `^`/`~`) para evitar incompatibilidades entre sí
- **GSAP** (ScrollTrigger, Draggable) — animación y scroll cinematográfico
- **Lenis** — smooth scroll
- **Zustand** — estado global del planeta activo (tema, partículas e info reaccionan a él)
- **lucide-react** — iconografía

## Instalación

```bash
npm install
```

## Desarrollo local

```bash
npm run dev
```

## Build de producción

```bash
npm run build
npm run preview
```

## Lint

```bash
npm run lint
```
