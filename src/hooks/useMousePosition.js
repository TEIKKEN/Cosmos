// Devuelve un ref (no state) con la posición normalizada del mouse (-1 a 1
// en x e y). Se usa dentro de un useFrame de R3F para el parallax de cámara
// del Hero, que lee el valor cada frame; con useState dispararíamos un
// re-render de React en cada mousemove (decenas por segundo) solo para un
// valor que ya se consume fuera del ciclo de render de React.
import { useEffect, useRef } from 'react'

export function useMousePosition() {
  const position = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const handleMouseMove = (event) => {
      position.current.x = (event.clientX / window.innerWidth) * 2 - 1
      position.current.y = (event.clientY / window.innerHeight) * 2 - 1
    }

    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [])

  return position
}
