import { Plus } from 'lucide-react'
import { motion, useDragControls, type PanInfo } from 'motion/react'
import { Children, useEffect, useRef, useState, type ReactNode } from 'react'
import { IconoRed } from '@/components/IconoRed'
import { Portada } from '@/components/Portada'
import { PortadaPieza } from '@/components/PortadaPieza'
import { Esqueleto } from '@/components/ui/Esqueleto'
import { situacionDe } from '@/domain/publicacion'
import { hora } from '@/lib/fecha'
import { textoRazon } from '@/lib/formato'
import { NOMBRE_RED } from '@/lib/redes'
import { cn } from '@/lib/utils'
import { formatoDe, nombreDia, type ItemCalendario } from './agrupar'
import { ESTADO, textoDeEstado } from './estado'
import { COLOR_PUNTO, type Rendimiento } from './formato'
import type { Rendimientos } from './Grilla'

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

interface Props {
  /** Los 7 días (lunes a domingo). */
  dias: readonly string[]
  hoy: string
  porDia: ReadonlyMap<string, ItemCalendario[]>
  rendimientos: Rendimientos
  /** De qué lado entra la semana: 1 si se avanzó, -1 si se volvió, 0 al abrir. */
  direccion: number
  /** Hay tipos ocultos: un día vacío puede no estarlo. */
  conFiltros: boolean
  /** El otro mes de una semana que cruza, mientras no están sus datos. */
  sinDatos?: { mes: string; error: boolean }
  onItem: (it: ItemCalendario) => void
  /** Abre «Nueva publicación» en ese día. Solo con publicar y programar prendido. */
  onProgramar?: (dia: string) => void
  onPaso: (delta: -1 | 1) => void
}

/**
 * La semana en pantallas angostas: una fila por día con las portadas una al lado de la otra; los datos
 * se ven al tocar cada una. Deslizar a los lados cambia de semana, salvo sobre una fila con más
 * portadas de las que entran: ahí se desplaza esa fila.
 */
export function VistaSemanaFilas({
  dias,
  hoy,
  porDia,
  rendimientos,
  direccion,
  conFiltros,
  sinDatos,
  onItem,
  onProgramar,
  onPaso,
}: Props) {
  const controles = useDragControls()
  // Si hubo arrastre, el click que suelta el dedo sobre una portada no la abre.
  const arrastrando = useRef(false)
  const alSoltar = (_: unknown, { offset, velocity }: PanInfo) => {
    if (Math.abs(offset.x) < Math.abs(offset.y)) return
    if (offset.x < -60 || velocity.x < -500) onPaso(1)
    else if (offset.x > 60 || velocity.x > 500) onPaso(-1)
  }
  const vacio = (dia: string) => {
    if (sinDatos && dia.startsWith(sinDatos.mes))
      return sinDatos.error ? 'No pudimos cargar este día' : 'Cargando…'
    return conFiltros ? 'Nada con estos filtros' : 'Sin publicaciones'
  }
  return (
    <motion.div
      initial={{ opacity: 0, x: direccion * 28 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      drag="x"
      dragControls={controles}
      dragListener={false}
      dragDirectionLock
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.18}
      dragSnapToOrigin
      onPointerDown={(e) => {
        arrastrando.current = false
        if (!(e.target as Element).closest('[data-desplazable="true"]')) controles.start(e)
      }}
      onDrag={(_, { offset }) => {
        // Un toque con el dedo apenas corrido sigue siendo un toque.
        if (Math.abs(offset.x) > 10) arrastrando.current = true
      }}
      onDragEnd={alSoltar}
      onClickCapture={(e) => {
        // `detail` 0 es un click de teclado: nunca viene de un arrastre.
        if (!arrastrando.current || e.detail === 0) return
        e.stopPropagation()
        e.preventDefault()
      }}
      className="touch-pan-y select-none"
    >
      <ul aria-label="Semana" className="m-0 flex list-none flex-col p-0">
        {dias.map((dia, i) => {
          const items = porDia.get(dia) ?? []
          const esHoy = dia === hoy
          const puedeProgramar = Boolean(onProgramar) && dia >= hoy
          return (
            <li
              key={dia}
              aria-label={`${nombreDia(dia)}${esHoy ? ', hoy' : ''}`}
              className="flex min-h-16 items-center gap-1.5 border-b border-line py-2 last:border-b-0"
            >
              <div className={cn('w-11 shrink-0', esHoy ? 'text-accent-ink' : 'text-muted')}>
                <span className="block text-xs font-semibold">{esHoy ? 'Hoy' : DIAS[i]}</span>
                <span
                  className={cn(
                    'cifra block text-xl leading-tight font-extrabold',
                    !esHoy && items.length > 0 && 'text-ink',
                  )}
                >
                  {Number(dia.slice(8))}
                </span>
              </div>
              <Fila>
                {items.map((it) => (
                  <PortadaDeItem
                    key={it.id}
                    item={it}
                    rendimiento={rendimientos.get(it.id)}
                    onClick={() => onItem(it)}
                  />
                ))}
                {items.length === 0 && (!puedeProgramar || sinDatos?.mes === dia.slice(0, 7)) && (
                  <span className="self-center text-sm font-medium text-muted">{vacio(dia)}</span>
                )}
                {puedeProgramar && (
                  <button
                    type="button"
                    onClick={() => onProgramar?.(dia)}
                    aria-label={`Programar una publicación el ${nombreDia(dia)}`}
                    className={cn(
                      'grid shrink-0 place-items-center rounded-lg border border-dashed border-line-strong text-muted transition-colors duration-(--dur-fast) hover:border-accent hover:text-ink',
                      items.length ? 'w-11' : 'h-11 w-16',
                    )}
                  >
                    <Plus className="size-4" strokeWidth={2.5} aria-hidden="true" />
                  </button>
                )}
              </Fila>
            </li>
          )
        })}
      </ul>
    </motion.div>
  )
}

/** Las portadas de un día. Solo si no entran se queda con el gesto horizontal (`data-desplazable`). */
function Fila({ children }: { children: ReactNode }) {
  const cantidad = Children.toArray(children).length
  const ref = useRef<HTMLDivElement>(null)
  const [desplazable, setDesplazable] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver !== 'function') return
    const ro = new ResizeObserver(() => setDesplazable(el.scrollWidth > el.clientWidth + 1))
    ro.observe(el)
    return () => ro.disconnect()
  }, [cantidad])
  return (
    <div
      ref={ref}
      data-desplazable={desplazable}
      className={cn(
        '-mr-4 flex min-w-0 flex-1 gap-2 overflow-x-auto overscroll-x-contain py-1 pr-4 pl-1',
        // Con mouse la barra es la forma de llegar a lo que no entra; con el dedo sobra.
        '[scrollbar-width:none] pointer-fine:[scrollbar-width:thin]',
        desplazable ? '[touch-action:pan-x_pan-y]' : 'touch-pan-y',
      )}
    >
      {children}
    </div>
  )
}

const CLASE_PORTADA =
  'relative block h-[5.25rem] w-[4.25rem] shrink-0 overflow-hidden rounded-lg border-[1.5px] transition-[border-color,transform] duration-(--dur-fast) ease-brand active:scale-[0.97]'

function PortadaDeItem({
  item,
  rendimiento,
  onClick,
}: {
  item: ItemCalendario
  rendimiento?: Rendimiento
  onClick: () => void
}) {
  const red = item.tipo === 'idea' ? null : item.red
  const nombre = `${hora(item.fecha)} ${formatoDe(item)}${red ? ` en ${NOMBRE_RED[red]}` : ''}`
  const situacion = item.tipo === 'programada' ? situacionDe(item) : null
  const estado = situacion ? ESTADO[situacion] : null
  const contenido = (
    <>
      <span className="pointer-events-none block size-full">
        {item.tipo === 'programada' ? (
          <PortadaPieza pieza={item} />
        ) : (
          <Portada
            url={item.tipo === 'idea' ? null : item.portadaUrl}
            idea={item.tipo === 'idea'}
            formato={item.tipo === 'historia' ? 'Historia' : item.formato}
          />
        )}
      </span>
      {estado && situacion !== 'programada' && (
        <span className="absolute top-1 left-1 grid size-5 place-items-center rounded-full bg-raised">
          <estado.Icono
            className={cn('size-3', estado.color, estado.gira && 'motion-safe:animate-spin')}
            strokeWidth={2.5}
            aria-hidden="true"
          />
        </span>
      )}
      {red && (
        <IconoRed
          red={red}
          className="absolute top-1 right-1 size-5 rounded-full bg-raised p-1 text-ink"
        />
      )}
      <span className="cifra absolute bottom-1 left-1 flex items-center gap-1 rounded-md bg-raised px-1 font-mono text-[11px] leading-4 font-medium text-ink">
        {rendimiento && (
          <span
            aria-hidden="true"
            data-rendimiento={rendimiento.clase}
            className={cn('size-2 rounded-full', COLOR_PUNTO[rendimiento.clase])}
          />
        )}
        {hora(item.fecha)}
      </span>
    </>
  )
  // Una historia no tiene detalle: con enlace abre Instagram; sin él, es solo una marca.
  if (item.tipo === 'historia')
    return item.url ? (
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        draggable={false}
        aria-label={`${nombre}, se abre en Instagram`}
        className={cn(CLASE_PORTADA, 'border-line')}
      >
        {contenido}
      </a>
    ) : (
      <div role="group" aria-label={nombre} className={cn(CLASE_PORTADA, 'border-line')}>
        {contenido}
      </div>
    )
  const detalle = situacion
    ? textoDeEstado(situacion)
    : item.tipo === 'idea'
      ? 'sugerida'
      : `publicada${rendimiento ? `, ${textoRazon(rendimiento.razon)}` : ''}`
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${nombre}, ${detalle}`}
      className={cn(
        CLASE_PORTADA,
        item.tipo === 'publicada' && 'border-line',
        item.tipo === 'idea' && 'border-dashed border-accent',
        situacion === 'programada' ? 'border-accent' : estado?.borde,
      )}
    >
      {contenido}
    </button>
  )
}

/** Misma silueta que las filas mientras carga la semana. */
export function FilasEsqueleto() {
  return (
    <div aria-hidden>
      {DIAS.map((dia, i) => (
        <div key={dia} className="flex min-h-16 items-center gap-3 border-b border-line py-3">
          <Esqueleto className="h-9 w-9" />
          {i % 3 === 1 && <Esqueleto className="h-[5.25rem] w-[4.25rem]" />}
        </div>
      ))}
    </div>
  )
}
