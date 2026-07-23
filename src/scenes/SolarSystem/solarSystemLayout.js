// Distribución de órbitas del mapa del Sistema Solar (Fase 16). Radios
// espaciados uniformemente y ordenados por distancia real al Sol (no a
// escala astronómica: a escala real Neptuno quedaría ~80x más lejos que
// Mercurio, invisible en una sola vista) y velocidad angular decreciente con
// la distancia -todas en el mismo sentido-, para que se sienta "sistema
// real" sin serlo literalmente. Un array literal indexado igual que
// PLANETS (mismo criterio que CAROUSEL_LAYOUT), no una fórmula: los gigantes
// gaseosos necesitan radio propio y separación extra que un cálculo lineal
// no daría bien.
export const SUN_RADIUS = 1.4

export const ORBIT_LAYOUT = [
  { orbitRadius: 3.2, planetRadius: 0.32, speed: 0.5 }, // Mercurio
  { orbitRadius: 4.4, planetRadius: 0.5, speed: 0.36 }, // Venus
  { orbitRadius: 5.6, planetRadius: 0.52, speed: 0.29 }, // Tierra
  { orbitRadius: 6.8, planetRadius: 0.4, speed: 0.24 }, // Marte
  { orbitRadius: 8.6, planetRadius: 1.05, speed: 0.19 }, // Júpiter
  { orbitRadius: 10.4, planetRadius: 0.95, speed: 0.16 }, // Saturno
  { orbitRadius: 12.0, planetRadius: 0.68, speed: 0.145 }, // Urano (Fase 19)
  { orbitRadius: 13.6, planetRadius: 0.7, speed: 0.125 }, // Neptuno (radio corrido para hacerle lugar a Urano)
]
