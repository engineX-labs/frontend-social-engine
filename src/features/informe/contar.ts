import { useEffect, useState } from 'react'

/** Con «reducir movimiento» del sistema (o sin `matchMedia`) no se anima nada. */
export const sinMovimiento = () =>
  typeof window === 'undefined' ||
  typeof window.matchMedia !== 'function' ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Cuenta de 0 hasta `valor` en `ms` (con movimiento reducido, directo al valor). */
export function useContar(valor: number, ms = 700): number {
  const [quieto] = useState(sinMovimiento)
  const [actual, setActual] = useState(0)

  useEffect(() => {
    if (quieto) return
    let cuadro = 0
    const inicio = performance.now()
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / ms)
      const suave = 1 - (1 - t) ** 3
      setActual(t === 1 ? valor : Math.round(valor * suave * 10) / 10)
      if (t < 1) cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [valor, ms, quieto])

  return quieto ? valor : actual
}
