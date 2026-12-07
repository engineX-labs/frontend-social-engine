import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Boton } from '@/components/ui/Boton'
import { nombreMes, desplazarMes } from '@/lib/fecha'

interface Props {
  mes: string
  onMes: (mes: string) => void
  onHoy: () => void
  /** Abre «Nueva publicación». Solo con publicar y programar prendido. */
  onNueva?: () => void
}

/**
 * Barra del calendario, en dos zonas: a la izquierda dónde estás (‹ › y el mes, «Hoy») y a la
 * derecha qué hacés («Nueva publicación», siempre en la misma esquina). Los filtros viven en la
 * `Leyenda`, pegada a la grilla.
 */
export function BarraMes({ mes, onMes, onHoy, onNueva }: Props) {
  const nombre = nombreMes(mes)
  const corte = nombre.lastIndexOf(' ')
  const titulo = corte < 0 ? nombre : nombre.slice(0, corte)
  const anio = corte < 0 ? '' : nombre.slice(corte + 1)
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
      <div className="flex min-w-0 items-center gap-1">
        <Boton
          tamano="icono"
          variante="fantasma"
          aria-label={`Mes anterior, ${nombreMes(desplazarMes(mes, -1))}`}
          onClick={() => onMes(desplazarMes(mes, -1))}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Boton>
        <Boton
          tamano="icono"
          variante="fantasma"
          aria-label={`Mes siguiente, ${nombreMes(desplazarMes(mes, 1))}`}
          onClick={() => onMes(desplazarMes(mes, 1))}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </Boton>
        <h2
          aria-live="polite"
          className="mx-1.5 text-2xl font-extrabold tracking-tight @min-[560px]:min-w-52"
        >
          {titulo} <span className="font-semibold text-muted">{anio}</span>
        </h2>
        <Boton onClick={onHoy}>Hoy</Boton>
      </div>
      {onNueva && (
        <Boton
          variante="primario"
          onClick={onNueva}
          aria-label="Nueva publicación"
          className="ml-auto"
        >
          <Plus className="size-4" strokeWidth={2.5} aria-hidden="true" />
          <span aria-hidden="true" className="@max-[559px]:hidden">
            Nueva publicación
          </span>
          <span aria-hidden="true" className="@min-[560px]:hidden">
            Nueva
          </span>
        </Boton>
      )}
    </div>
  )
}
