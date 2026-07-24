// Fase 49: capa de sonido ambiental e interactiva, store de Zustand
// consistente con useThemeStore.js (CLAUDE.md §8) -mismo patrón create(set,
// get), separado del store de tema porque son dominios independientes (el
// planeta activo puede cambiar sin que el audio se toque, y viceversa).
//
// Regla dura de esta fase: NADA suena antes de que el usuario haga click en
// el botón de mute de la Nav, en NINGUNA carga de página -ni siquiera si
// `isMuted` persistido de una visita anterior es `false`-. `isMuted` por sí
// solo no alcanza para expresar esto: puede empezar en `false` por
// persistencia sin que el usuario haya clickeado nada todavía EN ESTA
// carga. Por eso hay una segunda señal, `hasStartedSession` (no persistida,
// vive en un `let` de módulo, se resetea en cada reload) que solo se vuelve
// `true` dentro de `toggleMute()` -el único punto de entrada que este store
// expone para cambiar `isMuted`, y que a su vez solo el botón de la Nav
// llama-. `canPlay()` exige AMBAS condiciones (`hasStartedSession &&
// !isMuted`), y todos los efectos puntuales (whoosh/estrella fugaz/
// Sol-Luna) pasan por ella, no solo el ambiente -de lo contrario, con
// `isMuted` persistido en `false`, un cambio de planeta disparado antes del
// primer click de la sesión ya reproduciría sonido real-. El valor
// persistido de `isMuted` solo alimenta el ícono inicial del botón (refleja
// la preferencia); nunca reproduce nada por sí solo hasta que
// `hasStartedSession` también sea `true`.
//
// Fase 51: el sonido de hover (`playHover`, `sci fi click.mp3`) se eliminó
// por completo -pedido explícito del usuario, lo sentía invasivo disparado
// en cada hover de botón/tarjeta/dock-. Se quitó el Howl, la constante de
// volumen, el throttle y la acción del store, y el listener delegado que lo
// disparaba (`components/AudioController.jsx`, cuyo único propósito era
// justamente ese) se eliminó entero. El archivo de audio (`sci fi
// click.mp3`) se dejó en disco sin usar -mismo criterio que otros assets
// huérfanos del proyecto (Fase 34/46): sin costo en producción porque nada
// lo importa, y no hace falta borrarlo para "limpiar" algo que Vite ya
// excluye del build por su cuenta.
import create from 'zustand'
import { Howl } from 'howler'
import ambientSrc from '../assets/Sound/space ambience.mp3'
import whooshSrc from '../assets/Sound/whoosh.mp3'
import shootingStarSrc from '../assets/Sound/sparkle.mp3'
// Sol y Luna: mapeo confirmado con el usuario (solo llegaron 5 archivos
// para 6 usos) -comparten este único archivo, diferenciados por `rate`
// (Sol a velocidad normal, Luna a 0.75x, más grave/fría). Dos instancias
// `Howl` independientes, no una sola con `rate` cambiante, porque el
// crossfade necesita que ambas puedan sonar SIMULTÁNEAMENTE mientras se
// desvanece una y aparece la otra.
import bodyToneSrc from '../assets/Sound/impact.mp3'

const STORAGE_KEY = 'cosmos-audio-muted'

const AMBIENT_VOLUME = 0.07 // 7%, punto de partida pedido dentro del rango 5-10%
const WHOOSH_VOLUME = 0.5
const SHOOTING_STAR_VOLUME = 0.45
const SUN_MOON_VOLUME = 0.16

function readPersistedMuted() {
  if (typeof window === 'undefined') return true
  const raw = window.localStorage.getItem(STORAGE_KEY)
  return raw === null ? true : raw !== 'false'
}

// Los Howl se construyen a nivel de módulo, no dentro de un componente ni
// del store en sí -construir un Howl no reproduce nada por su cuenta (eso
// solo pasa con `.play()`, siempre detrás del gate de `isMuted` más abajo)-,
// así que esta construcción eager no viola la regla de "nada de autoplay".
// `preload: false` en los 6 -por defecto Howler SÍ descarga y decodifica el
// audio completo apenas se construye el Howl (Web Audio API), lo que
// significaría bajar ~5MB (dominado por `space ambience.mp3`, el más pesado
// con diferencia) en la carga inicial de CUALQUIER visita, sin importar si
// el usuario llega a activar el sonido alguna vez -exactamente el tipo de
// costo de red que el proyecto ya evita en otros lados (DeferredMount,
// Fase 34/42). Con `preload: false` la descarga real recién ocurre en el
// primer `.play()` de cada sonido -que a su vez nunca ocurre antes del
// primer click en el botón de mute-, a cambio de una latencia mínima
// (imperceptible en los efectos cortos, algo más notoria solo en el primer
// arranque del ambiente por su peso) únicamente en ese primer uso de cada
// uno, nunca en la carga de la página.
const HOWL_DEFAULTS = { preload: false }
const ambient = new Howl({ ...HOWL_DEFAULTS, src: [ambientSrc], loop: true, volume: AMBIENT_VOLUME })
const whoosh = new Howl({ ...HOWL_DEFAULTS, src: [whooshSrc], volume: WHOOSH_VOLUME })
const shootingStarSound = new Howl({ ...HOWL_DEFAULTS, src: [shootingStarSrc], volume: SHOOTING_STAR_VOLUME })
const sunHum = new Howl({ ...HOWL_DEFAULTS, src: [bodyToneSrc], loop: true, volume: 0, rate: 1 })
const moonTone = new Howl({ ...HOWL_DEFAULTS, src: [bodyToneSrc], loop: true, volume: 0, rate: 0.75 })

// Fase 49: distingue "primer click de esta carga de página" de cualquier
// click posterior -no persistido, se resetea en cada reload a propósito.
// Ver el comentario largo sobre `toggleMute` más abajo para el motivo.
let hasStartedSession = false

// Contrapartida obligatoria de `preload:false`: Howler NUNCA llama a
// `.load()` por su cuenta salvo en la construcción (y ahí solo si
// `preload` es truthy) -confirmado leyendo `node_modules/howler`, no
// asumido: `play()` sobre un Howl en estado `'unloaded'` simplemente ENCOLA
// la reproducción para cuando el estado pase a `'loaded'`, pero nada
// dispara esa carga. Sin este helper, cualquier `.play()` de un sonido con
// `preload:false` quedaría en la cola para siempre -exactamente el bug que
// mostró la primera verificación con Playwright (click en el botón de mute,
// cero requests de red, cero errores de consola: no fallaba, simplemente
// nunca cargaba). `state()==='unloaded'` evita llamar `.load()` dos veces
// sobre el mismo Howl (ya sea porque está `'loading'` o `'loaded'`).
function playSound(howl) {
  if (howl.state() === 'unloaded') howl.load()
  howl.play()
}

// Gate compartido por TODOS los efectos puntuales (no solo el ambiente):
// `!isMuted` por sí solo no alcanza, porque `isMuted` puede empezar en
// `false` por persistencia de una visita anterior sin que el usuario haya
// clickeado el botón todavía EN ESTA carga -en ese estado, un hover o un
// cambio de planeta en el carrusel disparados antes de ese primer click
// igual reproducirían sonido de verdad, aunque el usuario nunca tocó el
// botón. `hasStartedSession` (ver `toggleMute`) es lo único que de verdad
// registra "hubo un click real en este load".
function canPlay(isMuted) {
  return hasStartedSession && !isMuted
}

export const useAudioStore = create((set, get) => ({
  isMuted: readPersistedMuted(),

  // Único punto de entrada para cambiar `isMuted` -llamado solo por el
  // botón de la Nav (un click real), nunca por un efecto reactivo. Arranca
  // o para el ambiente acá mismo, en el mismo gesto, en vez de en un
  // `useEffect` separado que observe `isMuted`.
  //
  // Caso especial, encontrado probando el flujo de un usuario que vuelve
  // con `isMuted` persistido en `false` (activó el sonido en una visita
  // anterior): en esa carga el ícono ya arranca en "Silenciar sonido"
  // (Volume2) -reflejando la preferencia, como pide la fase- pero NADA
  // sonó todavía, porque esta fase prohíbe explícitamente arrancar el
  // ambiente sin un click en ESTA carga. Sin este caso especial, el
  // PRIMER click de esa sesión ejecutaría un toggle normal: `isMuted`
  // pasaría a `true`, silenciando algo que el usuario nunca llegó a
  // escuchar -el botón haría lo opuesto de lo que su propio ícono sugiere-.
  // Por eso el primer click de cada carga de página, si `isMuted` YA es
  // `false`, no hace un toggle: solo arranca el ambiente (sin tocar
  // `isMuted`/localStorage, que ya están correctos). Cualquier click
  // siguiente -y el primero cuando `isMuted` sí es `true`, el caso más
  // común con diferencia- es un toggle normal.
  toggleMute: () => {
    const { isMuted } = get()
    if (!hasStartedSession && !isMuted) {
      hasStartedSession = true
      playSound(ambient)
      return
    }
    hasStartedSession = true
    const next = !isMuted
    set({ isMuted: next })
    window.localStorage.setItem(STORAGE_KEY, String(next))
    if (next) {
      ambient.stop()
    } else {
      playSound(ambient)
    }
  },

  playWhoosh: () => {
    if (!canPlay(get().isMuted)) return
    playSound(whoosh)
  },

  playShootingStar: () => {
    if (!canPlay(get().isMuted)) return
    playSound(shootingStarSound)
  },

  // Sol/Luna: crossfade real (fade paralelo de las dos instancias, nunca
  // stop/play en seco) -mismo criterio de "ninguna transición corta de
  // golpe" que ya aplica el resto del proyecto (CLAUDE.md §2). `durationMs`
  // lo pasa SunMoon.jsx igualado a su propio `TL_DURATION` (Fase 17), así
  // el audio y el color de la sección transicionan en el mismo tiempo.
  crossfadeToBody: (body, durationMs) => {
    if (!canPlay(get().isMuted)) return
    const incoming = body === 'sun' ? sunHum : moonTone
    const outgoing = body === 'sun' ? moonTone : sunHum
    if (!incoming.playing()) playSound(incoming)
    incoming.fade(incoming.volume(), SUN_MOON_VOLUME, durationMs)
    if (outgoing.playing()) outgoing.fade(outgoing.volume(), 0, durationMs)
  },

  // Fase 49: el loop Sol/Luna solo tiene sentido mientras esa sección está
  // en pantalla -a diferencia del ambiente espacial (global, suena en todo
  // el sitio), este es un efecto LOCAL de una sola sección, mismo criterio
  // que su paleta de color local (SunMoon.jsx, "no toca document.documentElement").
  // Se llama desde un ScrollTrigger de entrada/salida de esa sección, no
  // desde el toggle Sol<->Luna en sí -ese ya cubre el CAMBIO de cuerpo, esto
  // cubre si el loop debe sonar en absoluto-.
  stopBodyLoop: () => {
    sunHum.fade(sunHum.volume(), 0, 400)
    moonTone.fade(moonTone.volume(), 0, 400)
  },
}))
