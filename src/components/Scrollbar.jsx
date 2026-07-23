// Scrollbar personalizada (Fase 21): la nativa se oculta en CSS
// (theme/global.css) y esta barra delgada la reemplaza, ligada al progreso
// REAL de Lenis (su propio evento 'scroll' expone { progress } de 0 a 1, no
// hace falta leer window.scrollY/document.height a mano). `lenis` se lee
// del store en vez de por prop -useSmoothScroll lo publica ahí, Fase 16-;
// si todavía es null (primer render, antes de que ese hook monte) el efecto
// no hace nada hasta que la selección del store lo entregue y dispare un
// nuevo render.
import { useEffect, useRef } from 'react'
import { useThemeStore } from '../theme/useThemeStore'
import './Scrollbar.css'

export function Scrollbar() {
  const lenis = useThemeStore((state) => state.lenis)
  const fillRef = useRef(null)

  useEffect(() => {
    if (!lenis) return undefined

    const handleScroll = ({ progress }) => {
      if (fillRef.current) fillRef.current.style.transform = `scaleY(${progress})`
    }

    lenis.on('scroll', handleScroll)
    return () => lenis.off('scroll', handleScroll)
  }, [lenis])

  return (
    <div className="cosmos-scrollbar-track" aria-hidden="true">
      <div className="cosmos-scrollbar-fill" ref={fillRef} />
    </div>
  )
}
