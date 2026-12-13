import type { ReactNode } from 'react'

/**
 * Los botones de una pantalla de la entrada, siempre en el mismo lugar: abajo. Si el contenido es
 * corto queda al pie (`mt-auto`); si es largo sigue a la vista al hacer scroll (`sticky`). Respeta la
 * barra de gestos del celular. El principal va con `tamano="lg"` y `className="flex-1"`.
 */
export function BarraDeAcciones({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto flex gap-2 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:border-t-0 sm:px-0 sm:pb-10">
      {children}
    </div>
  )
}
