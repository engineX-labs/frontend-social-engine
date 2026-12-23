import { IconoRed } from '@/components/IconoRed'
import { PortadaPieza } from '@/components/PortadaPieza'
import { ETIQUETA_TIPO, situacionDe } from '@/domain/publicacion'
import { hora } from '@/lib/fecha'
import { cn } from '@/lib/utils'
import { NOMBRE_RED } from '@/lib/redes'
import type { ProgramadaConFecha } from './agrupar'
import { arrastreDeProgramada } from './arrastreDeProgramada'
import { ESTADO, textoDeEstado } from './estado'

/**
 * Pieza guardada desde la app, en la celda de un día. Se distingue de una publicada (portada, borde
 * suave) y de una idea (borde punteado de acento) por el relleno hundido, el borde de acento y el
 * reloj junto a la hora. «Programada» es lo común y no repite el texto; cualquier otro estado
 * (publicándose, «Confirmando…», fallos) lo dice con ícono de forma propia y texto, así «No se
 * publicó» no se corta. El ícono de la red va en la esquina, sobre la fila de la hora.
 */
export function ChipProgramada({
  pieza,
  retraso,
  arrastrable = false,
  moviendo = false,
  onClick,
}: {
  pieza: ProgramadaConFecha
  retraso: number
  /** Se puede llevar a otro día; solo cuenta si está «Programada». */
  arrastrable?: boolean
  /** Se está guardando su día nuevo. */
  moviendo?: boolean
  onClick: () => void
}) {
  const situacion = situacionDe(pieza)
  const { texto, Icono, color, gira, borde } = ESTADO[situacion]
  const formato = ETIQUETA_TIPO[pieza.formato]
  const seArrastra = arrastrable && situacion === 'programada' && !moviendo
  return (
    <button
      type="button"
      {...(seArrastra ? arrastreDeProgramada(pieza.id) : {})}
      onClick={onClick}
      aria-busy={moviendo || undefined}
      aria-label={`${hora(pieza.fecha)} ${formato} en ${NOMBRE_RED[pieza.red]}, ${textoDeEstado(situacion)}`}
      style={{ animationDelay: `${retraso}ms` }}
      className={cn(
        'relative flex w-full min-w-0 animate-aparecer items-center gap-2 rounded-lg border bg-inset p-1 pr-1.5 text-left text-xs leading-tight [animation-duration:var(--dur-base)]',
        'transition-[border-color,background-color,transform] duration-(--dur-fast) ease-brand hover:bg-raised active:scale-[0.97]',
        situacion === 'programada' ? 'border-accent/55 hover:border-accent' : borde,
        seArrastra && 'cursor-grab active:cursor-grabbing',
        moviendo && 'opacity-50',
      )}
    >
      <span className="pointer-events-none block aspect-[4/5] w-8 shrink-0 overflow-hidden rounded-md">
        <PortadaPieza pieza={pieza} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="cifra flex items-center gap-1 font-mono text-[11px] font-medium text-muted">
          {situacion === 'programada' && (
            <Icono className={cn('size-3 shrink-0', color)} strokeWidth={2.5} aria-hidden="true" />
          )}
          {hora(pieza.fecha)}
        </span>
        <span className="truncate font-semibold">{formato}</span>
        {/* «Programada» es lo común y lo dice el reloj junto a la hora; el resto dice su estado con texto. */}
        {situacion !== 'programada' && (
          <span className="flex min-w-0 items-center gap-1 text-[11px] font-semibold">
            <Icono
              className={cn('size-3 shrink-0', color, gira && 'motion-safe:animate-spin')}
              strokeWidth={2.5}
              aria-hidden="true"
            />
            <span className="truncate">{texto}</span>
          </span>
        )}
      </span>
      <IconoRed red={pieza.red} className="absolute top-1.5 right-1.5 size-3.5 text-muted" />
    </button>
  )
}
