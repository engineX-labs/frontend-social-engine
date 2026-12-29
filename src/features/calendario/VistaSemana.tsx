import { Plus } from 'lucide-react'
import { useState } from 'react'
import { IconoRed } from '@/components/IconoRed'
import { Portada } from '@/components/Portada'
import { PortadaPieza } from '@/components/PortadaPieza'
import { ETIQUETA_TIPO, situacionDe } from '@/domain/publicacion'
import { hora } from '@/lib/fecha'
import { NOMBRE_RED } from '@/lib/redes'
import { cn } from '@/lib/utils'
import { nombreDia, type ItemCalendario } from './agrupar'
import { ESTADO, textoDeEstado } from './estado'
import { ChipHistoria } from './Historias'
import { TIPO_ARRASTRE } from './panelMes'

const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']

interface Props {
  /** Los 7 días (lunes a domingo). */
  dias: readonly string[]
  hoy: string
  porDia: ReadonlyMap<string, ItemCalendario[]>
  onItem: (it: ItemCalendario) => void
  /** Abre «Nueva publicación» en ese día. Solo con publicar y programar prendido. */
  onProgramar?: (dia: string) => void
  /** Se soltó un borrador sin fecha sobre un día desde hoy. Sin esto no se acepta. */
  onSoltar?: (id: string, dia: string) => void
}

/** La semana en siete columnas, con la portada grande de cada pieza. En pantallas angostas va `VistaSemanaFilas`. */
export function VistaSemana({ dias, hoy, porDia, onItem, onProgramar, onSoltar }: Props) {
  const [sobre, setSobre] = useState<string | null>(null)
  return (
    <ul aria-label="Semana" className="grid min-h-[26rem] flex-1 list-none grid-cols-7 gap-2 p-0">
      {dias.map((dia, i) => {
        const items = porDia.get(dia) ?? []
        const esHoy = dia === hoy
        const pasado = dia < hoy
        const aceptaSoltar = Boolean(onSoltar) && !pasado
        return (
          <li
            key={dia}
            onDragOver={
              aceptaSoltar
                ? (e) => {
                    if (!e.dataTransfer.types.includes(TIPO_ARRASTRE)) return
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (sobre !== dia) setSobre(dia)
                  }
                : undefined
            }
            onDragLeave={
              aceptaSoltar
                ? (e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                      setSobre((actual) => (actual === dia ? null : actual))
                  }
                : undefined
            }
            onDrop={
              aceptaSoltar
                ? (e) => {
                    const id = e.dataTransfer.getData(TIPO_ARRASTRE)
                    setSobre(null)
                    if (!id) return
                    e.preventDefault()
                    onSoltar?.(id, dia)
                  }
                : undefined
            }
            aria-label={`${nombreDia(dia)}${esHoy ? ', hoy' : ''}`}
            className={cn(
              'relative flex min-w-0 flex-col gap-2 rounded-xl border p-2',
              esHoy ? 'border-accent bg-accent-soft/40' : 'border-line bg-raised',
              pasado && 'bg-inset/30',
            )}
          >
            {sobre === dia && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-1 z-10 grid place-items-center rounded-lg border-[1.5px] border-dashed border-accent bg-accent-soft/80 px-1 text-center text-xs font-bold text-accent-ink"
              >
                Soltá para programar
              </span>
            )}
            <div className="flex items-baseline gap-1.5 px-0.5">
              <span className="text-xs font-bold text-muted uppercase">{DIAS[i]}</span>
              <span className={cn('cifra text-lg font-extrabold', esHoy && 'text-accent-ink')}>
                {Number(dia.slice(8))}
              </span>
            </div>
            {items.map((it) => (
              <TarjetaSemana key={it.id} item={it} onClick={() => onItem(it)} />
            ))}
            {onProgramar && !pasado && (
              <button
                type="button"
                onClick={() => onProgramar(dia)}
                aria-label={`Programar una publicación el ${nombreDia(dia)}`}
                className={cn(
                  'flex items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong px-2 py-2 text-xs font-bold text-muted transition-colors duration-(--dur-fast) hover:border-accent hover:text-ink',
                  items.length ? 'mt-auto' : 'flex-1',
                )}
              >
                <Plus className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
                Programar
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function TarjetaSemana({ item, onClick }: { item: ItemCalendario; onClick: () => void }) {
  // Una historia no tiene detalle: se muestra como en la grilla.
  if (item.tipo === 'historia') return <ChipHistoria historia={item} retraso={0} />
  if (item.tipo === 'programada') {
    const situacion = situacionDe(item)
    const { texto, Icono, color, gira, borde } = ESTADO[situacion]
    const formato = ETIQUETA_TIPO[item.formato]
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`${hora(item.fecha)} ${formato} en ${NOMBRE_RED[item.red]}, ${textoDeEstado(situacion)}`}
        className={cn(
          'flex w-full min-w-0 flex-col gap-1.5 rounded-lg border bg-inset p-1.5 text-left text-xs transition-[border-color,transform] duration-(--dur-fast) ease-brand active:scale-[0.98]',
          situacion === 'programada' ? 'border-accent/55 hover:border-accent' : borde,
        )}
      >
        <span className="relative block aspect-[4/5] w-full overflow-hidden rounded-md bg-raised">
          <PortadaPieza pieza={item} />
          <IconoRed
            red={item.red}
            className="absolute right-1 bottom-1 size-4 rounded-full bg-raised p-0.5"
          />
        </span>
        <span className="cifra flex items-center gap-1 font-mono text-[11px] font-medium text-muted">
          {situacion === 'programada' && (
            <Icono className={cn('size-3 shrink-0', color)} strokeWidth={2.5} aria-hidden="true" />
          )}
          {hora(item.fecha)}
        </span>
        <span className="truncate font-semibold">{formato}</span>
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
      </button>
    )
  }
  const publicada = item.tipo === 'publicada'
  const red = publicada ? item.red : null
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${hora(item.fecha)} ${item.formato}${red ? ` en ${NOMBRE_RED[red]}` : ''}, ${publicada ? 'publicada' : 'sugerida'}`}
      className={cn(
        'flex w-full min-w-0 flex-col gap-1.5 rounded-lg border p-1.5 text-left text-xs transition-[border-color,transform] duration-(--dur-fast) ease-brand active:scale-[0.98]',
        publicada
          ? 'border-line bg-raised hover:border-line-strong'
          : 'border-dashed border-accent/70 bg-accent-soft/60 hover:border-accent',
      )}
    >
      <span className="relative block aspect-[4/5] w-full overflow-hidden rounded-md">
        <Portada
          url={publicada ? item.portadaUrl : null}
          idea={!publicada}
          formato={item.formato}
        />
        {red && (
          <IconoRed
            red={red}
            className="absolute right-1 bottom-1 size-4 rounded-full bg-raised p-0.5"
          />
        )}
      </span>
      <span className="cifra font-mono text-[11px] font-medium text-muted">{hora(item.fecha)}</span>
      <span className={cn('truncate font-semibold', !publicada && 'text-accent-ink')}>
        {item.formato}
      </span>
    </button>
  )
}
