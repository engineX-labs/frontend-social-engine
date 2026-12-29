import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconoRed } from '@/components/IconoRed'
import { Portada } from '@/components/Portada'
import type { Historia } from '@/domain/types'
import { hora } from '@/lib/fecha'
import { cn } from '@/lib/utils'

/** Una historia no tiene detalle propio: con enlace abre Instagram en otra pestaña; sin él, es solo una marca. */
function Envoltorio({
  historia,
  etiqueta,
  className,
  children,
}: {
  historia: Historia
  etiqueta: string
  className: string
  children: ReactNode
}) {
  return historia.url ? (
    <a
      href={historia.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${etiqueta}, se abre en Instagram`}
      className={className}
    >
      {children}
    </a>
  ) : (
    <div role="group" aria-label={etiqueta} className={className}>
      {children}
    </div>
  )
}

/** Marca de una historia en la celda de un día (escritorio). */
export function ChipHistoria({ historia, retraso }: { historia: Historia; retraso: number }) {
  return (
    <Envoltorio
      historia={historia}
      etiqueta={`${hora(historia.fecha)} Historia en Instagram`}
      className={cn(
        'flex w-full min-w-0 animate-aparecer items-center gap-2 rounded-lg border border-line bg-inset p-1 pr-1.5 text-left text-xs leading-tight [animation-duration:var(--dur-base)]',
        'transition-[border-color,background-color] duration-(--dur-fast) ease-brand',
        historia.url && 'hover:border-line-strong hover:bg-raised',
      )}
    >
      <span
        className="aspect-[4/5] w-7 shrink-0 overflow-hidden rounded-[5px]"
        style={{ animationDelay: `${retraso}ms` }}
      >
        <Portada url={historia.portadaUrl} formato="Historia" mini />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="cifra font-mono text-[11px] font-medium text-muted">
          {hora(historia.fecha)}
        </span>
        <span className="truncate font-semibold">Historia</span>
      </span>
      <IconoRed red={historia.red} className="size-3.5 shrink-0 text-muted" />
    </Envoltorio>
  )
}

/** Tarjeta de una historia en la agenda del día. */
export function TarjetaHistoria({ historia }: { historia: Historia }) {
  return (
    <Envoltorio
      historia={historia}
      etiqueta={`${hora(historia.fecha)} Historia en Instagram`}
      className={cn(
        'flex w-full items-center gap-3.5 rounded-xl border border-line bg-inset p-2.5 text-left',
        'transition-[border-color] duration-(--dur-fast) ease-brand',
        historia.url && 'hover:border-line-strong',
      )}
    >
      <span className="aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-lg">
        <Portada url={historia.portadaUrl} formato="Historia" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="cifra font-mono font-medium text-muted">{hora(historia.fecha)}</span>
          <span className="font-bold">Historia</span>
          <span className="inline-flex items-center gap-1 text-muted">
            <IconoRed red={historia.red} className="size-3.5" />
            Instagram
          </span>
        </span>
        <span className="text-sm leading-snug text-muted">
          Dura 24 horas y no tiene métricas acá.
        </span>
      </span>
      {historia.url && <ExternalLink className="size-4 shrink-0 text-muted" aria-hidden="true" />}
    </Envoltorio>
  )
}
