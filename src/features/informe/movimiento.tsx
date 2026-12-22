import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { sinMovimiento } from './contar'

/**
 * Muestra el bloque con un fundido corto la primera vez que entra en pantalla. Sin
 * `IntersectionObserver` (o con movimiento reducido) se ve desde el principio.
 */
export function Aparecer({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visto, setVisto] = useState(
    () => typeof IntersectionObserver === 'undefined' || sinMovimiento(),
  )

  useEffect(() => {
    const el = ref.current
    if (visto || !el) return
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada?.isIntersecting) {
          setVisto(true)
          observador.disconnect()
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    observador.observe(el)
    return () => observador.disconnect()
  }, [visto])

  return (
    <div ref={ref} className={cn(visto ? 'animate-aparecer' : 'opacity-0', className)}>
      {children}
    </div>
  )
}
