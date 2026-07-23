// Cursor personalizado (Fase 21): anillo + punto que siguen al mouse con
// inercia (gsap.quickTo, nunca posición instantánea), y crecen + cambian a
// var(--color-primary) sobre cualquier elemento marcado data-cursor="hover".
// Un solo listener delegado en document detecta el atributo -ningún botón,
// link o tarjeta necesita su propio listener de cursor-, más un puente de
// store (cursorHoverCanvas) para el único caso que no es DOM: las esferas
// de SolarSystem, meshes de Three.js dentro de un <Canvas> (ver
// SolarSystem.jsx). No se monta en dispositivos táctiles (pointer: coarse):
// ahí no hay cursor real que reemplazar, y quedaría un anillo fantasma
// clavado en (0,0).
import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useThemeStore } from '../theme/useThemeStore'
import './Cursor.css'

const RING_FOLLOW_DURATION = 0.45
const DOT_FOLLOW_DURATION = 0.12
const HOVER_SCALE_RING = 1.7
const HOVER_SCALE_DOT = 0.4
const SCALE_DURATION = 0.3

export function Cursor() {
  const [supportsCursor, setSupportsCursor] = useState(false)
  const [isHovering, setIsHovering] = useState(false)
  const ringRef = useRef(null)
  const dotRef = useRef(null)
  const cursorHoverCanvas = useThemeStore((state) => state.cursorHoverCanvas)

  useEffect(() => {
    setSupportsCursor(window.matchMedia('(pointer: fine)').matches)
  }, [])

  useEffect(() => {
    if (!supportsCursor) return undefined

    const moveRingX = gsap.quickTo(ringRef.current, 'x', { duration: RING_FOLLOW_DURATION, ease: 'power3.out' })
    const moveRingY = gsap.quickTo(ringRef.current, 'y', { duration: RING_FOLLOW_DURATION, ease: 'power3.out' })
    const moveDotX = gsap.quickTo(dotRef.current, 'x', { duration: DOT_FOLLOW_DURATION, ease: 'power3.out' })
    const moveDotY = gsap.quickTo(dotRef.current, 'y', { duration: DOT_FOLLOW_DURATION, ease: 'power3.out' })

    const handleMouseMove = (event) => {
      moveRingX(event.clientX)
      moveRingY(event.clientY)
      moveDotX(event.clientX)
      moveDotY(event.clientY)
    }

    // mouseover/mouseout (no mouseenter/mouseleave: esos no burbujean, y acá
    // hace falta delegación en document) + closest(): detecta el atributo
    // sin importar sobre qué hijo del elemento marcado esté el cursor.
    const handleMouseOver = (event) => {
      if (event.target.closest?.('[data-cursor="hover"]')) setIsHovering(true)
    }

    const handleMouseOut = (event) => {
      if (!event.target.closest?.('[data-cursor="hover"]')) return
      const related = event.relatedTarget
      if (related?.closest?.('[data-cursor="hover"]')) return
      setIsHovering(false)
    }

    window.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseover', handleMouseOver)
    document.addEventListener('mouseout', handleMouseOut)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseover', handleMouseOver)
      document.removeEventListener('mouseout', handleMouseOut)
    }
  }, [supportsCursor])

  useEffect(() => {
    if (!supportsCursor) return
    const hovering = isHovering || cursorHoverCanvas
    gsap.to(ringRef.current, { scale: hovering ? HOVER_SCALE_RING : 1, duration: SCALE_DURATION, ease: 'power3.out' })
    gsap.to(dotRef.current, { scale: hovering ? HOVER_SCALE_DOT : 1, duration: SCALE_DURATION, ease: 'power3.out' })
  }, [isHovering, cursorHoverCanvas, supportsCursor])

  if (!supportsCursor) return null

  const hovering = isHovering || cursorHoverCanvas

  return (
    <div className={`cosmos-cursor${hovering ? ' is-hovering' : ''}`} aria-hidden="true">
      <div className="cosmos-cursor-ring" ref={ringRef} />
      <div className="cosmos-cursor-dot" ref={dotRef} />
    </div>
  )
}
