// Detección de dispositivo de gama baja (Fase 50 — optimización Android
// viejo). No hay ningún renderer de R3F vivo en el momento en que esto corre
// (se evalúa una sola vez, a nivel de módulo, antes de que monte el primer
// <Canvas> del sitio -Hero-), así que la señal de GPU se obtiene de un
// contexto WebGL descartable creado a mano, no de `gl.capabilities` de un
// renderer real.
//
// Heurística deliberadamente imprecisa (no hay forma 100% confiable desde el
// navegador): combina 3 señales independientes y solo marca `isLowEndDevice`
// si al menos 2 de las 3 coinciden -evita falsos positivos de una laptop de
// escritorio con pocos núcleos pero GPU normal, o de un Android reciente con
// pocos núcleos pero GPU decente-.
import create from 'zustand'

function detectSignals() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { cores: false, oldAndroidUA: false, weakGpu: false }
  }

  // Señal 1: pocos núcleos lógicos reportados.
  const cores = (navigator.hardwareConcurrency ?? 8) <= 4

  // Señal 2: UA de Android viejo -versión de plataforma baja, o un WebView/
  // Chrome también viejo corriendo sobre Android (común en fabricantes que
  // no actualizan el WebView del sistema aunque el usuario sí actualice apps).
  const ua = navigator.userAgent || ''
  const androidVersion = ua.match(/Android (\d+)/)
  const chromeVersion = ua.match(/Chrome\/(\d+)/)
  const oldAndroidUA =
    ua.includes('Android') &&
    ((androidVersion && Number(androidVersion[1]) <= 9) || (chromeVersion && Number(chromeVersion[1]) < 80))

  // Señal 3: GPU de gama baja/vieja conocida, o ni siquiera WebGL2 -un scratch
  // context descartado apenas se lee, nunca queda colgado en memoria-.
  let weakGpu
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
    if (!gl) {
      weakGpu = true
    } else {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
      const renderer = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
      const rendererStr = String(renderer || '')
      const isKnownWeakRenderer = /Mali-4|Mali-T7|Mali-T6|Adreno \(TM\) [1-3]\d\d|PowerVR SGX|PowerVR Rogue GE?8[12]00/i.test(
        rendererStr,
      )
      const hasWebGL2 = Boolean(canvas.getContext('webgl2'))
      weakGpu = isKnownWeakRenderer || !hasWebGL2
    }
  } catch {
    weakGpu = true
  }

  return { cores, oldAndroidUA, weakGpu }
}

function detectLowEndDevice() {
  const { cores, oldAndroidUA, weakGpu } = detectSignals()
  const signalCount = [cores, oldAndroidUA, weakGpu].filter(Boolean).length
  return signalCount >= 2
}

export const useDeviceStore = create(() => ({
  isLowEndDevice: detectLowEndDevice(),
}))
