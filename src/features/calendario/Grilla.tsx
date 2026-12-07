import { Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { IconoRed } from '@/components/IconoRed'
import { Portada } from '@/components/Portada'
import { Esqueleto } from '@/components/ui/Esqueleto'
import type { ClaseRendimiento } from '@/domain/metrics'
import { situacionDe } from '@/domain/publicacion'
import type { Publicada, Idea } from '@/domain/types'
import { diasDeGrilla, hora } from '@/lib/fecha'
import { NOMBRE_RED } from '@/lib/redes'
import { useAlto } from '@/lib/useAncho'
import { cn } from '@/lib/utils'
import { nombreDia, resumenDia, type ItemCalendario } from './agrupar'
import { chipsQueEntran, conFallosPrimero } from './capacidad'
import { ChipProgramada } from './ChipProgramada'
import { ChipHistoria } from './Historias'
import { TIPO_ARRASTRE } from './panelMes'
import { IndicadorRendimiento } from './Rendimiento'

const SEMANA = [
  ['Lun', 'L'],
  ['Mar', 'M'],
  ['Mié', 'X'],
  ['Jue', 'J'],
  ['Vie', 'V'],
  ['Sáb', 'S'],
  ['Dom', 'D'],
] as const

/** Rendimiento de cada publicada contra la mediana, por id. */
export type Rendimientos = ReadonlyMap<string, { razon: number; clase: ClaseRendimiento }>

interface Props {
  mes: string
  hoy: string
  /** Día resaltado (YYYY-MM-DD) o null. */
  seleccionado: string | null
  porDia: Map<string, ItemCalendario[]>
  rendimientos: Rendimientos
  escritorio: boolean
  /** La grilla ocupa todo el alto que le deja la pantalla; sin esto, las filas tienen alto fijo. */
  llena?: boolean
  /** «+» de un día futuro: abre «Nueva publicación» en ese día. Sin esto no se ofrece. */
  onProgramar?: (dia: string) => void
  /** Se soltó un borrador sin fecha (arrastrado desde «Tu mes») sobre un día desde hoy. Sin esto no se acepta. */
  onSoltar?: (id: string, dia: string) => void
  onDia: (dia: string) => void
  /** "+N más": elige el día sin alternar (siempre abre su agenda). */
  onMas: (dia: string) => void
  onItem: (item: ItemCalendario) => void
}

/** Alto mínimo de una fila de la grilla a todo el alto, en rem (6,5 rem = `minmax(6.5rem, 1fr)`). */
const ALTO_MINIMO_FILA = 6.5

function Encabezado({ escritorio }: { escritorio: boolean }) {
  return (
    <div className="grid grid-cols-7 pb-2 text-center rotulo" aria-hidden>
      {SEMANA.map(([largo, corto]) => (
        <span key={corto}>{escritorio ? largo : corto}</span>
      ))}
    </div>
  )
}

export function Grilla({
  mes,
  hoy,
  seleccionado,
  porDia,
  rendimientos,
  escritorio,
  llena = false,
  onProgramar,
  onSoltar,
  onDia,
  onMas,
  onItem,
}: Props) {
  const lista = useRef<HTMLUListElement>(null)
  /** Día sobre el que está el borrador que se arrastra. */
  const [sobre, setSobre] = useState<string | null>(null)
  const alto = useAlto(lista)
  const dias = diasDeGrilla(mes)
  const filas = dias.length / 7
  // Con la grilla a todo el alto, los chips que entran dependen del alto real de cada fila.
  const altoFila = llena && escritorio && alto ? alto / filas : null
  return (
    <div className={llena ? 'flex flex-1 flex-col' : undefined}>
      <Encabezado escritorio={escritorio} />
      <ul
        ref={lista}
        aria-label="Días del mes"
        style={llena && escritorio ? { minHeight: `${filas * ALTO_MINIMO_FILA}rem` } : undefined}
        className={cn(
          'grid grid-cols-7',
          escritorio
            ? 'overflow-hidden rounded-xl border-t border-l border-line bg-surface shadow-card'
            : 'gap-y-1',
          llena && escritorio && 'flex-1 [grid-auto-rows:minmax(6.5rem,1fr)]',
        )}
      >
        {dias.map((dia, indice) => {
          const delMes = dia.startsWith(mes)
          const items = porDia.get(dia) ?? []
          const esHoy = dia === hoy
          const nombre = `${nombreDia(dia)}${esHoy ? ', hoy' : ''}: ${resumenDia(items)}`
          const numero = Number(dia.slice(8))
          const marcado = dia === seleccionado
          const pasado = delMes && dia < hoy
          const puedeProgramar = Boolean(onProgramar) && delMes && dia >= hoy
          const aceptaSoltar = Boolean(onSoltar) && delMes && dia >= hoy
          const ordenados = conFallosPrimero(items)
          const caben = chipsQueEntran(altoFila, items.length)
          if (!escritorio)
            return (
              <li key={dia} className="flex justify-center">
                {delMes ? (
                  <button
                    type="button"
                    aria-label={nombre}
                    aria-pressed={marcado}
                    onClick={() => onDia(dia)}
                    className={cn(
                      'flex min-h-14 w-full flex-col items-center gap-1.5 rounded-lg py-1.5 transition-[background-color,box-shadow,transform] duration-(--dur-fast) ease-brand active:scale-95',
                      marcado && 'bg-raised shadow-card ring-1 ring-line-strong',
                    )}
                  >
                    <NumeroDia numero={numero} esHoy={esHoy} />
                    <Puntos items={items} rendimientos={rendimientos} />
                  </button>
                ) : (
                  <span className="flex min-h-14 w-full flex-col items-center py-1.5" aria-hidden>
                    <NumeroDia numero={numero} fuera />
                  </span>
                )}
              </li>
            )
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
              className={cn(
                'group/celda relative flex flex-col gap-1 border-r border-b border-line p-1.5 transition-colors duration-(--dur-fast) ease-brand',
                llena ? 'min-h-0 overflow-hidden' : 'min-h-32',
                !delMes && 'bg-inset/40',
                pasado && !marcado && 'bg-inset/30',
                esHoy &&
                  !marcado &&
                  'bg-[color-mix(in_oklab,var(--accent)_6%,var(--surface-raised))]',
                delMes && !marcado && !esHoy && 'hover:bg-raised/60',
                marcado && 'bg-raised',
              )}
            >
              {marcado && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 ring-2 ring-accent/70 ring-inset"
                />
              )}
              {sobre === dia && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-1 z-10 grid place-items-center rounded-lg border-[1.5px] border-dashed border-accent bg-accent-soft/80 px-1 text-center text-xs font-bold text-accent-ink"
                >
                  Soltá para programar
                </span>
              )}
              {delMes ? (
                <>
                  <div className="flex min-h-7 items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={nombre}
                      aria-pressed={marcado}
                      onClick={() => onDia(dia)}
                      className="rounded-full transition-colors duration-(--dur-fast) hover:bg-inset"
                    >
                      <NumeroDia numero={numero} esHoy={esHoy} />
                    </button>
                    {puedeProgramar && !items.length && (
                      <span
                        aria-hidden="true"
                        className="text-[11px] font-bold text-muted opacity-0 transition-opacity duration-(--dur-fast) group-focus-within/celda:opacity-100 group-hover/celda:opacity-100"
                      >
                        Sin publicar
                      </span>
                    )}
                    {puedeProgramar && (
                      <button
                        type="button"
                        onClick={() => onProgramar?.(dia)}
                        aria-label={`Programar una publicación el ${nombreDia(dia)}`}
                        className="ml-auto grid size-6 place-items-center rounded-md text-muted opacity-0 transition-[opacity,background-color,color] duration-(--dur-fast) group-focus-within/celda:opacity-100 group-hover/celda:opacity-100 hover:bg-inset hover:text-ink focus-visible:opacity-100"
                      >
                        <Plus className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {ordenados.slice(0, caben).map((it, i) => {
                    const retraso = Math.min(indice, 34) * 12 + i * 30
                    if (it.tipo === 'historia')
                      return <ChipHistoria key={it.id} historia={it} retraso={retraso} />
                    return it.tipo === 'programada' ? (
                      <ChipProgramada
                        key={it.id}
                        pieza={it}
                        retraso={retraso}
                        onClick={() => onItem(it)}
                      />
                    ) : (
                      <Chip
                        key={it.id}
                        item={it}
                        rendimiento={rendimientos.get(it.id)}
                        retraso={retraso}
                        onClick={() => onItem(it)}
                      />
                    )
                  })}
                  {items.length > caben && (
                    <button
                      type="button"
                      onClick={() => onMas(dia)}
                      aria-label={`Ver ${items.length - caben} ${items.length - caben === 1 ? 'publicación más' : 'publicaciones más'} del ${nombreDia(dia)}`}
                      className="self-start rounded-md px-1.5 py-0.5 text-xs font-bold text-muted transition-colors duration-(--dur-fast) hover:bg-inset hover:text-ink"
                    >
                      +{items.length - caben} más
                    </button>
                  )}
                </>
              ) : (
                <span aria-hidden className="self-start">
                  <NumeroDia numero={numero} fuera />
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Misma silueta que la grilla mientras carga el mes. */
export function GrillaEsqueleto({ escritorio }: { escritorio: boolean }) {
  return (
    <div aria-hidden>
      <Encabezado escritorio={escritorio} />
      <div
        className={cn(
          'grid grid-cols-7',
          escritorio ? 'overflow-hidden rounded-xl border-t border-l border-line' : 'gap-y-1',
        )}
      >
        {Array.from({ length: 35 }, (_, i) =>
          escritorio ? (
            <div
              key={i}
              className="flex min-h-32 flex-col gap-1.5 border-r border-b border-line p-1.5"
            >
              <Esqueleto className="size-7 rounded-full" />
              {i % 3 === 1 && <Esqueleto className="h-9 w-full" />}
            </div>
          ) : (
            <div key={i} className="flex min-h-14 flex-col items-center gap-1.5 py-1.5">
              <Esqueleto className="size-7 rounded-full" />
            </div>
          ),
        )}
      </div>
    </div>
  )
}

function NumeroDia({ numero, esHoy, fuera }: { numero: number; esHoy?: boolean; fuera?: boolean }) {
  return (
    <span
      className={cn(
        'cifra grid size-7 place-items-center rounded-full text-sm font-semibold',
        esHoy && 'bg-accent font-extrabold text-on-accent',
        fuera && 'font-medium text-muted/55',
      )}
    >
      {numero}
    </span>
  )
}

const COLOR_PUNTO: Record<ClaseRendimiento, string> = {
  sube: 'bg-success',
  normal: 'bg-muted',
  baja: 'bg-danger',
}

/**
 * Un punto por pieza: las publicadas con el color de su rendimiento, las ideas con el de Fidel y las
 * guardadas desde la app como un aro hueco (un fallo, con el aro rojo). Es decorativo: el botón del
 * día dice todo en su nombre.
 */
function Puntos({ items, rendimientos }: { items: ItemCalendario[]; rendimientos: Rendimientos }) {
  return (
    <span className="flex h-2 items-center gap-1" aria-hidden="true">
      {conFallosPrimero(items)
        .slice(0, 3)
        .map((it) => (
          <span
            key={it.id}
            className={cn(
              'size-1.5 rounded-full',
              it.tipo === 'publicada' && COLOR_PUNTO[rendimientos.get(it.id)?.clase ?? 'normal'],
              it.tipo === 'idea' && 'fidel-gradiente',
              it.tipo === 'historia' && 'bg-line-strong',
              it.tipo === 'programada' &&
                cn(
                  'border bg-transparent',
                  ['fallida', 'no-se-publico'].includes(situacionDe(it))
                    ? 'border-danger'
                    : 'border-accent',
                ),
            )}
          />
        ))}
    </span>
  )
}

function Chip({
  item,
  rendimiento,
  retraso,
  onClick,
}: {
  item: Publicada | Idea
  rendimiento?: { razon: number; clase: ClaseRendimiento }
  retraso: number
  onClick: () => void
}) {
  const publicada = item.tipo === 'publicada'
  // Toda publicada dice y muestra su red; las ideas todavía no tienen.
  const red = publicada ? item.red : null
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${hora(item.fecha)} ${item.formato}${red ? ` en ${NOMBRE_RED[red]}` : ''}, ${publicada ? 'publicada' : 'sugerida'}`}
      style={{ animationDelay: `${retraso}ms` }}
      className={cn(
        'flex w-full min-w-0 animate-aparecer items-center gap-2 rounded-lg border p-1 pr-1.5 text-left text-xs leading-tight [animation-duration:var(--dur-base)]',
        'transition-[border-color,background-color,transform] duration-(--dur-fast) ease-brand active:scale-[0.97]',
        publicada
          ? 'border-line bg-raised hover:border-line-strong'
          : 'border-dashed border-accent/70 bg-accent-soft/60 hover:border-accent',
      )}
    >
      <span className="aspect-[4/5] w-7 shrink-0 overflow-hidden rounded-[5px]">
        <Portada url={publicada ? item.portadaUrl : null} idea={!publicada} mini />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="cifra font-mono text-[11px] font-medium text-muted">
          {hora(item.fecha)}
        </span>
        <span className={cn('truncate font-semibold', !publicada && 'text-accent-ink')}>
          {item.formato}
        </span>
      </span>
      {red && <IconoRed red={red} className="size-3.5 shrink-0 text-muted" />}
      {publicada && rendimiento && <IndicadorRendimiento rendimiento={rendimiento} />}
    </button>
  )
}
