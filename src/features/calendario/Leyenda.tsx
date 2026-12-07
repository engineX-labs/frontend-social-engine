import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Tipo } from './agrupar'

interface Props {
  ocultar: readonly Tipo[]
  cuentas: Partial<Record<Tipo, number>> | null
  /** Publicar y programar prendido: suma el filtro «Programadas». */
  conProgramadas?: boolean
  onFiltro: (tipo: Tipo) => void
}

const FILTROS: { tipo: Tipo; texto: string; muestra: string }[] = [
  { tipo: 'publicada', texto: 'Publicadas', muestra: 'border-line-strong bg-raised' },
  { tipo: 'programada', texto: 'Programadas', muestra: 'border-accent bg-inset' },
  { tipo: 'idea', texto: 'Ideas de Fidel', muestra: 'border-dashed border-accent bg-accent-soft' },
]

/**
 * La leyenda de la grilla y, a la vez, sus filtros: cada pastilla lleva una muestra con el borde y
 * el relleno del chip de ese tipo de pieza (publicada: borde liso; programada: borde de acento; idea: punteado). Apagada queda con la muestra hueca y baja opacidad. Mismo
 * `aria-pressed` y mismo parámetro `ocultar` que los filtros de antes.
 */
export function Leyenda({ ocultar, cuentas, conProgramadas = false, onFiltro }: Props) {
  return (
    <div className="flex items-center gap-1">
      <div
        role="group"
        aria-label="Filtrar por tipo"
        className="-mx-1 -my-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1 py-1 @min-[720px]:overflow-visible"
      >
        {FILTROS.filter(({ tipo }) => conProgramadas || tipo !== 'programada').map(
          ({ tipo, texto, muestra }) => {
            const visible = !ocultar.includes(tipo)
            return (
              <button
                key={tipo}
                type="button"
                aria-pressed={visible}
                onClick={() => onFiltro(tipo)}
                className={cn(
                  'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap select-none @min-[720px]:min-h-8 @min-[720px]:px-2.5',
                  'transition-[background-color,opacity,transform] duration-(--dur-fast) ease-brand hover:bg-inset active:scale-[0.97] active:duration-(--dur-press)',
                  !visible && 'opacity-45',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-2.5 shrink-0 rounded-[3px] border-[1.5px]',
                    visible ? muestra : 'border-line-strong bg-transparent',
                  )}
                />
                {texto}
                {cuentas && (
                  <span className="cifra font-mono text-xs font-medium text-muted">
                    {cuentas[tipo] ?? 0}
                  </span>
                )}
              </button>
            )
          },
        )}
      </div>
      <p className="m-0 hidden shrink-0 items-center gap-1.5 text-xs text-muted @min-[720px]:flex">
        <Clock className="size-3.5" aria-hidden="true" />
        Hora de Buenos Aires
      </p>
    </div>
  )
}
