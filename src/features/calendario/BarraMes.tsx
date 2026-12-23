import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Boton } from '@/components/ui/Boton'
import { nombreMes, desplazarMes } from '@/lib/fecha'
import { cn } from '@/lib/utils'

interface Props {
  mes: string
  onMes: (mes: string) => void
  onHoy: () => void
  /** Abre «Nueva publicación». Solo con publicar y programar prendido. */
  onNueva?: () => void
  /** Con `onVista` se dibuja el selector «Mes | Semana». */
  vista?: 'mes' | 'semana'
  onVista?: (vista: 'mes' | 'semana') => void
  /** Pantalla angosta: selector con alto para el dedo, a la izquierda de «Nueva», y título de semana más chico. */
  angosta?: boolean
  /** En la vista Semana: el rango en lugar del mes, y ‹ › mueven de a una semana. */
  semana?: { titulo: string; onPaso: (delta: -1 | 1) => void }
}

/**
 * Barra del calendario, en dos zonas: a la izquierda dónde estás (‹ › y el mes, «Hoy») y a la
 * derecha qué hacés («Nueva publicación», siempre en la misma esquina). Los filtros viven en la
 * `Leyenda`, pegada a la grilla.
 */
export function BarraMes({
  mes,
  onMes,
  onHoy,
  onNueva,
  vista = 'mes',
  onVista,
  angosta = false,
  semana,
}: Props) {
  const nombre = semana ? semana.titulo : nombreMes(mes)
  const corte = nombre.lastIndexOf(' ')
  const titulo = corte < 0 ? nombre : nombre.slice(0, corte)
  const anio = corte < 0 ? '' : nombre.slice(corte + 1)
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
      <div className="flex min-w-0 items-center gap-1">
        <Boton
          tamano="icono"
          variante="fantasma"
          aria-label={
            semana ? 'Semana anterior' : `Mes anterior, ${nombreMes(desplazarMes(mes, -1))}`
          }
          onClick={() => (semana ? semana.onPaso(-1) : onMes(desplazarMes(mes, -1)))}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Boton>
        <Boton
          tamano="icono"
          variante="fantasma"
          aria-label={
            semana ? 'Semana siguiente' : `Mes siguiente, ${nombreMes(desplazarMes(mes, 1))}`
          }
          onClick={() => (semana ? semana.onPaso(1) : onMes(desplazarMes(mes, 1)))}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </Boton>
        <h2
          aria-live="polite"
          className={cn(
            'mx-1.5 font-extrabold tracking-tight @min-[560px]:min-w-52',
            angosta && semana ? 'text-lg whitespace-nowrap @max-[359px]:mx-0' : 'text-2xl',
          )}
        >
          {titulo} <span className="font-semibold text-muted">{anio}</span>
        </h2>
        <Boton onClick={onHoy}>Hoy</Boton>
      </div>
      <div
        className={cn(
          'ml-auto flex items-center gap-2',
          angosta && 'justify-between @max-[559px]:w-full',
        )}
      >
        {onVista && (
          <div
            role="group"
            aria-label="Vista del calendario"
            className="flex rounded-lg border border-line-strong p-0.5"
          >
            {(['mes', 'semana'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={vista === v}
                onClick={() => onVista(v)}
                className={cn(
                  'rounded-md px-3 text-sm font-bold transition-colors duration-(--dur-fast)',
                  angosta ? 'min-h-11' : 'min-h-8',
                  vista === v ? 'bg-accent text-on-accent' : 'text-muted hover:text-ink',
                )}
              >
                {v === 'mes' ? 'Mes' : 'Semana'}
              </button>
            ))}
          </div>
        )}
        {onNueva && (
          <Boton variante="primario" onClick={onNueva} aria-label="Nueva publicación">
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
    </div>
  )
}
