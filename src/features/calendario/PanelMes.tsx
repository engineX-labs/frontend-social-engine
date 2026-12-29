import { Link } from '@tanstack/react-router'
import {
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Sparkles,
  RotateCw,
  TriangleAlert,
} from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { usePedirIdeas, mensajeDePedirIdeas } from '@/api/ideas'
import { ideasHabilitadas } from '@/app/ideas'
import { IconoRed } from '@/components/IconoRed'
import { Portada } from '@/components/Portada'
import { PortadaPieza } from '@/components/PortadaPieza'
import { AvatarFidel } from '@/components/ui/AvatarFidel'
import { Boton } from '@/components/ui/Boton'
import { botonClases } from '@/components/ui/boton-clases'
import { Esqueleto } from '@/components/ui/Esqueleto'
import { claseRendimiento } from '@/domain/metrics'
import { ETIQUETA_TIPO, situacionDe } from '@/domain/publicacion'
import type { CalendarioMes, Programada } from '@/domain/types'
import { claveDia, hora } from '@/lib/fecha'
import { num } from '@/lib/formato'
import { NOMBRE_RED } from '@/lib/redes'
import { cn } from '@/lib/utils'
import { nombreDia, type ProgramadaConFecha } from './agrupar'
import { EtiquetaEstado } from './EtiquetaEstado'
import { mesEnMinuscula } from './formato'
import {
  fallosDelMes,
  ideasPorFecha,
  proximasProgramadas,
  ritmoDelMes,
  TIPO_ARRASTRE,
} from './panelMes'
import { IndicadorRendimiento } from './Rendimiento'
import { useConteo } from './useConteo'

const CLAVE_RENDIMIENTO = 'calendario:rendimiento-abierto'

function leerAbierto(): boolean {
  try {
    return localStorage.getItem(CLAVE_RENDIMIENTO) === '1'
  } catch {
    return false
  }
}
function guardarAbierto(abierto: boolean) {
  try {
    localStorage.setItem(CLAVE_RENDIMIENTO, abierto ? '1' : '0')
  } catch {
    // Sin almacenamiento (ventana privada, bloqueado): el panel sigue funcionando, no recuerda.
  }
}

interface Props {
  datos: CalendarioMes
  mes: string
  /** Hoy, YYYY-MM-DD en hora de Buenos Aires. */
  hoy: string
  /** A la derecha de la grilla (escritorio ancho) o debajo, en tarjetas. */
  lateral: boolean
  /** Publicar y programar prendido: hay borradores y se puede programar. */
  conPublicar: boolean
  /** Borradores sin fecha. Con `null` no se dibuja el bloque (filtro apagado o publicar apagado). */
  borradores: Programada[] | null
  borradoresError?: boolean
  onReintentarBorradores?: () => void
  /** Abre el detalle de una pieza, idea o publicación. */
  onItem: (id: string) => void
  /** Deja solo las ideas de Fidel en el calendario. */
  onSoloIdeas: () => void
  /** Cambia a la vista Semana. Sin esto no se ofrece. */
  onVerSemana?: () => void
  onNueva?: () => void
  /** Lleva un borrador a un día (YYYY-MM-DD): abre su edición con esa fecha puesta. */
  onElegirDia: (id: string, dia: string) => void
  /** Lo que va arriba de todo: la agenda del día elegido. */
  agenda?: ReactNode
}

/** «Tu mes»: lo que un CM mira al lado de la grilla, en orden de urgencia. */
export function PanelMes({
  datos,
  mes,
  hoy,
  lateral,
  conPublicar,
  borradores,
  borradoresError = false,
  onReintentarBorradores,
  onItem,
  onSoloIdeas,
  onVerSemana,
  onNueva,
  onElegirDia,
  agenda,
}: Props) {
  const nombre = mesEnMinuscula(datos.mes)
  const fallos = conPublicar ? fallosDelMes(datos) : []
  return (
    <aside
      aria-label="Tu mes"
      className={cn(
        lateral
          ? 'flex flex-col gap-3.5'
          : 'grid grid-cols-[minmax(0,1fr)] items-start gap-3.5 min-[760px]:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]',
      )}
    >
      <h2 className="col-span-full m-0 text-[15px] font-extrabold tracking-tight">Tu {nombre}</h2>
      {agenda}
      {fallos.length > 0 && <Atencion fallos={fallos} onItem={onItem} />}
      <Ritmo datos={datos} mes={mes} hoy={hoy} />
      {conPublicar && (
        <Proximas
          datos={datos}
          hoy={hoy}
          onItem={onItem}
          onVerSemana={onVerSemana}
          onNueva={onNueva}
        />
      )}
      <IdeasDeFidel datos={datos} onItem={onItem} onSoloIdeas={onSoloIdeas} />
      {conPublicar && borradores && (
        <Borradores
          borradores={borradores}
          error={borradoresError}
          hoy={hoy}
          onReintentar={onReintentarBorradores}
          onAbrir={onItem}
          onElegirDia={onElegirDia}
        />
      )}
      <Rendimiento datos={datos} onItem={onItem} />
    </aside>
  )
}

function Bloque({
  titulo,
  derecha,
  children,
  className,
  region,
}: {
  titulo: ReactNode
  derecha?: ReactNode
  children: ReactNode
  className?: string
  /** Nombre de la región para lectores de pantalla, si el título visible no alcanza. */
  region?: string
}) {
  const id = useId()
  return (
    <section
      aria-labelledby={region ? undefined : id}
      aria-label={region}
      className={cn(
        'flex min-w-0 animate-aparecer flex-col gap-2.5 rounded-xl border border-line bg-raised p-3.5',
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <h3 id={id} className="m-0 flex min-w-0 items-center gap-2 text-sm font-extrabold">
          {titulo}
        </h3>
        {derecha && <div className="ml-auto shrink-0 text-xs">{derecha}</div>}
      </div>
      {children}
    </section>
  )
}

/** Miniatura 30×38 de una pieza guardada, una publicada o una idea. */
function Miniatura({ children }: { children: ReactNode }) {
  return (
    <span className="block aspect-[4/5] w-8 shrink-0 overflow-hidden rounded-md">{children}</span>
  )
}

/** «vie 13»: el día de la semana abreviado y el número. */
const diaCorto = (dia: string): string => {
  const [semana = '', numero = ''] = nombreDia(dia).split(' ')
  return `${semana.slice(0, 3)} ${numero}`
}

function FilaPieza({
  pieza,
  conDia,
  onClick,
}: {
  pieza: ProgramadaConFecha
  conDia: boolean
  onClick: () => void
}) {
  const situacion = situacionDe(pieza)
  const formato = ETIQUETA_TIPO[pieza.formato]
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full min-w-0 items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors duration-(--dur-fast) ease-brand hover:bg-inset"
    >
      <Miniatura>
        <PortadaPieza pieza={pieza} />
      </Miniatura>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1.5 truncate text-[13px] font-bold">
          {formato}
          <span className="inline-flex items-center gap-1 font-semibold text-muted">
            <IconoRed red={pieza.red} className="size-3.5" />
            {NOMBRE_RED[pieza.red]}
          </span>
        </span>
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted">
          <span className="cifra truncate">
            {conDia ? `${diaCorto(claveDia(pieza.fecha))}, ` : ''}
            {hora(pieza.fecha)}
          </span>
          <EtiquetaEstado situacion={situacion} className="bg-transparent px-0" />
        </span>
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-muted transition-transform duration-(--dur-fast) ease-brand group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </button>
  )
}

/** Lo que falló: primero, porque es lo que no puede esperar. */
function Atencion({
  fallos,
  onItem,
}: {
  fallos: ProgramadaConFecha[]
  onItem: (id: string) => void
}) {
  const n = fallos.length
  return (
    <Bloque
      className="border-danger/50 bg-[color-mix(in_oklab,var(--danger)_9%,var(--surface-raised))]"
      titulo={
        <span className="flex items-center gap-2 text-danger">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          {n === 1 ? '1 pieza no se publicó' : `${n} piezas no se publicaron`}
        </span>
      }
    >
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
        {fallos.slice(0, 3).map((p) => (
          <li key={p.id}>
            <FilaPieza pieza={p} conDia onClick={() => onItem(p.id)} />
          </li>
        ))}
      </ul>
      {n > 3 && <p className="m-0 text-xs text-muted">Y {n - 3} más en el calendario.</p>}
      <Boton
        tamano="sm"
        variante="primario"
        className="self-start"
        onClick={() => onItem(fallos[0]!.id)}
      >
        Revisar
      </Boton>
    </Bloque>
  )
}

const SEGMENTOS = [
  { clave: 'publicadas', clase: 'bg-ink', texto: 'publicadas' },
  { clave: 'programadas', clase: 'bg-accent', texto: 'programadas' },
  { clave: 'ideas', clase: 'fidel-gradiente opacity-60', texto: 'ideas sin confirmar' },
] as const

/** Cuánto hay en el mes y cómo se reparte por semana. No juzga: el backend no tiene una meta. */
function Ritmo({ datos, mes, hoy }: { datos: CalendarioMes; mes: string; hoy: string }) {
  const r = ritmoDelMes(datos, mes)
  const total = r.publicadas + r.programadas + r.ideas
  const nombre = mesEnMinuscula(datos.mes)
  return (
    <Bloque titulo="Ritmo del mes">
      <p className="m-0 flex items-baseline gap-1.5">
        <span className="cifra text-3xl leading-none font-extrabold tracking-tight">
          {r.confirmadas}
        </span>
        <span className="text-[13px] text-muted">
          {r.confirmadas === 1 ? 'publicación' : 'publicaciones'} en {nombre}
        </span>
      </p>
      <div aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-inset">
        {total > 0 &&
          SEGMENTOS.map(({ clave, clase }) =>
            r[clave] > 0 ? (
              <i
                key={clave}
                className={cn('block h-full', clase)}
                style={{ width: `${(r[clave] / total) * 100}%` }}
              />
            ) : null,
          )}
      </div>
      <p className="m-0 text-xs text-muted">
        {SEGMENTOS.map(({ clave, texto }) => `${r[clave]} ${texto}`).join(' · ')}
      </p>
      <ol
        aria-label="Publicaciones por semana"
        className="m-0 grid list-none auto-cols-fr grid-flow-col gap-1 p-0"
      >
        {r.semanas.map((s) => (
          <li
            key={s.desde}
            aria-current={hoy >= s.desde && hoy <= s.hasta ? 'date' : undefined}
            className={cn(
              'rounded-lg bg-inset px-1 py-1.5 text-center text-[11px] text-muted',
              hoy >= s.desde && hoy <= s.hasta && 'ring-1 ring-line-strong',
            )}
          >
            <b className="cifra block text-[15px] font-extrabold text-ink">{s.cantidad}</b>
            <span className="sr-only">Semana del </span>
            {Number(s.desde.slice(8))}–{Number(s.hasta.slice(8))}
          </li>
        ))}
      </ol>
    </Bloque>
  )
}

function Proximas({
  datos,
  hoy,
  onItem,
  onVerSemana,
  onNueva,
}: {
  datos: CalendarioMes
  hoy: string
  onItem: (id: string) => void
  onVerSemana?: () => void
  onNueva?: () => void
}) {
  const proximas = proximasProgramadas(datos, hoy, 3)
  return (
    <Bloque
      titulo="Próximas"
      derecha={
        onVerSemana && (
          <button
            type="button"
            onClick={onVerSemana}
            className="font-bold text-muted transition-colors duration-(--dur-fast) hover:text-ink"
          >
            Ver semana
          </button>
        )
      }
    >
      {proximas.length ? (
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {proximas.map((p) => (
            <li key={p.id}>
              <FilaPieza pieza={p} conDia onClick={() => onItem(p.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="m-0 text-[13px] text-muted">
            No tenés nada programado desde hoy en {mesEnMinuscula(datos.mes)}.
          </p>
          {onNueva && (
            <Boton tamano="sm" className="self-start" onClick={onNueva}>
              <CalendarPlus className="size-3.5" aria-hidden="true" />
              Programar una
            </Boton>
          )}
        </>
      )}
    </Bloque>
  )
}

/** «Pedir ideas»: las arma Fidel a pedido (tarda unos segundos). Sin la bandera no se ofrece. */
function PedirIdeas({ otras }: { otras: boolean }) {
  const pedir = usePedirIdeas()
  if (!ideasHabilitadas()) return null
  const texto = otras ? 'Pedir otras ideas' : 'Pedir ideas'
  return (
    <>
      <Boton
        tamano="sm"
        variante={otras ? 'secundario' : 'primario'}
        disabled={pedir.isPending}
        aria-busy={pedir.isPending}
        onClick={() => pedir.mutate()}
      >
        <Sparkles className="size-3.5" aria-hidden="true" />
        {pedir.isPending ? 'Fidel está pensando…' : texto}
      </Boton>
      {pedir.isError && (
        <p role="alert" className="m-0 basis-full text-xs text-danger">
          {mensajeDePedirIdeas(pedir.error)}
        </p>
      )}
    </>
  )
}

/** Las ideas de Fidel para el mes, con las dos primeras a mano. */
function IdeasDeFidel({
  datos,
  onItem,
  onSoloIdeas,
}: {
  datos: CalendarioMes
  onItem: (id: string) => void
  onSoloIdeas: () => void
}) {
  if (!datos.ideas.length) {
    if (!ideasHabilitadas()) return null
    return (
      <section
        aria-label="Sugerencia de Fidel"
        className="flex min-w-0 animate-aparecer flex-col gap-2.5 rounded-xl border border-hairline bg-fidel-soft p-3.5"
      >
        <h3 className="m-0 flex items-center gap-2.5 text-sm font-extrabold">
          <AvatarFidel tamano="sm" />
          <span>Fidel puede armarte ideas para esta semana.</span>
        </h3>
        <p className="m-0 text-xs text-muted">
          Las arma con lo que mejor te funcionó. Leé el copy antes de publicarlo.
        </p>
        <div className="flex flex-wrap gap-2">
          <PedirIdeas otras={false} />
        </div>
      </section>
    )
  }
  const ideas = ideasPorFecha(datos.ideas)
  const n = ideas.length
  return (
    <section
      aria-label="Sugerencia de Fidel"
      className="flex min-w-0 animate-aparecer flex-col gap-2.5 rounded-xl border border-hairline bg-fidel-soft p-3.5"
    >
      <h3 className="m-0 flex items-center gap-2.5 text-sm font-extrabold">
        <AvatarFidel tamano="sm" />
        <span>
          Fidel te sugiere {n} {n === 1 ? 'idea' : 'ideas'} para este mes.
        </span>
      </h3>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {ideas.slice(0, 2).map((idea) => (
          <li
            key={idea.id}
            className="flex items-center gap-2.5 rounded-lg border border-line bg-raised p-1.5"
          >
            <Miniatura>
              <Portada url={null} idea mini />
            </Miniatura>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px] font-bold">{idea.ideaPortada}</span>
              <span className="truncate text-xs text-muted">
                {idea.formato} · {nombreDia(claveDia(idea.fecha))}, {hora(idea.fecha)}
              </span>
            </span>
            <Boton
              tamano="sm"
              variante="primario"
              aria-label={`Ver idea: ${idea.ideaPortada}`}
              onClick={() => onItem(idea.id)}
            >
              Ver
            </Boton>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Boton tamano="sm" onClick={onSoloIdeas}>
          <CalendarDays className="size-3.5" aria-hidden="true" />
          Ver todas en el calendario
        </Boton>
        <Link
          to="/"
          search={(prev) => ({ ...prev, fidel: 'abierto' })}
          resetScroll={false}
          className={botonClases({ tamano: 'sm' })}
        >
          Hablar con Fidel
        </Link>
        <PedirIdeas otras />
      </div>
    </section>
  )
}

/**
 * Borradores sin fecha. No son de ningún día, así que no caben en la grilla: se arrastran a un día
 * (escritorio) o se lleva con «Elegir día» (teclado y táctil). Los dos abren su edición con esa fecha.
 */
function Borradores({
  borradores,
  error,
  hoy,
  onReintentar,
  onAbrir,
  onElegirDia,
}: {
  borradores: Programada[]
  error: boolean
  hoy: string
  onReintentar?: () => void
  onAbrir: (id: string) => void
  onElegirDia: (id: string, dia: string) => void
}) {
  if (error)
    return (
      <p
        role="status"
        className="m-0 flex flex-wrap items-center gap-2 rounded-xl bg-inset/60 px-3 py-2 text-sm text-muted"
      >
        No pudimos cargar los borradores sin fecha.
        {onReintentar && (
          <Boton tamano="sm" onClick={onReintentar}>
            <RotateCw className="size-3.5" aria-hidden="true" />
            Reintentar
          </Boton>
        )}
      </p>
    )
  if (!borradores.length) return null
  return (
    <Bloque
      region="Borradores sin fecha"
      titulo={
        <>
          Borradores sin fecha
          <span className="cifra font-mono text-xs font-medium text-muted">
            {borradores.length}
          </span>
        </>
      }
    >
      <p className="m-0 text-xs text-muted">Arrastralos a un día o elegí uno para programarlos.</p>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {borradores.map((b) => (
          <FilaBorrador
            key={b.id}
            borrador={b}
            hoy={hoy}
            onAbrir={() => onAbrir(b.id)}
            onElegirDia={(dia) => onElegirDia(b.id, dia)}
          />
        ))}
      </ul>
    </Bloque>
  )
}

function FilaBorrador({
  borrador,
  hoy,
  onAbrir,
  onElegirDia,
}: {
  borrador: Programada
  hoy: string
  onAbrir: () => void
  onElegirDia: (dia: string) => void
}) {
  const [eligiendo, setEligiendo] = useState(false)
  const formato = ETIQUETA_TIPO[borrador.formato]
  const nombre = `${formato} en ${NOMBRE_RED[borrador.red]}`
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(TIPO_ARRASTRE, borrador.id)
        e.dataTransfer.setData('text/plain', borrador.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      className="cursor-grab rounded-lg border border-dashed border-line-strong bg-inset/50 p-1.5 transition-colors duration-(--dur-fast) hover:border-accent active:cursor-grabbing"
    >
      <div className="flex items-center gap-1.5">
        <GripVertical className="size-4 shrink-0 text-muted" aria-hidden="true" />
        <button
          type="button"
          onClick={onAbrir}
          aria-label={`${nombre}, borrador`}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md text-left"
        >
          <Miniatura>
            <PortadaPieza pieza={borrador} />
          </Miniatura>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[13px] font-bold">{formato}</span>
            <span className="truncate text-xs text-muted">{borrador.texto || 'Sin texto'}</span>
          </span>
        </button>
        <Boton
          tamano="sm"
          aria-expanded={eligiendo}
          aria-label={`Elegir día para ${nombre}`}
          onClick={() => setEligiendo((v) => !v)}
        >
          Elegir día
        </Boton>
      </div>
      {eligiendo && (
        <label className="mt-2 grid gap-1 text-xs font-semibold text-muted">
          Día para {nombre}
          <input
            type="date"
            min={hoy}
            autoFocus
            onChange={(e) => {
              if (e.target.value && e.target.value >= hoy) onElegirDia(e.target.value)
            }}
            className="min-h-10 w-full rounded-md border border-line bg-raised px-3 text-base text-ink outline-none focus-visible:border-accent"
          />
        </label>
      )}
    </li>
  )
}

function Cifra({ valor, sufijo }: { valor: number; sufijo?: string }) {
  const n = useConteo(valor)
  // El lector de pantalla oye el valor final, no la cuenta.
  return (
    <>
      <span aria-hidden="true">
        {num(n)}
        {sufijo}
      </span>
      <span className="sr-only">
        {num(valor)}
        {sufijo}
      </span>
    </>
  )
}

/**
 * Las métricas de siempre, plegadas: lo del mes (la mejor publicación) sale de las publicaciones del
 * mes; la mediana y el horario vienen de `resumen`, que es de todo el historial, y se rotulan así.
 */
function Rendimiento({ datos, onItem }: { datos: CalendarioMes; onItem: (id: string) => void }) {
  const [abierto, setAbierto] = useState(leerAbierto)
  const idLista = useId()
  const r = datos.resumen
  if (!r?.cantidad) return null
  const mes = mesEnMinuscula(datos.mes)
  const mejor = datos.publicadas.reduce<(typeof datos.publicadas)[number] | null>(
    (m, p) => (m && m.alcance >= p.alcance ? m : p),
    null,
  )
  const razon = mejor && r.medianaAlcance ? mejor.alcance / r.medianaAlcance : 1
  const alternar = () => {
    guardarAbierto(!abierto)
    setAbierto(!abierto)
  }
  return (
    <section
      aria-label="Rendimiento"
      className="animate-aparecer rounded-xl border border-line bg-raised"
    >
      <h3 className="m-0 text-sm">
        <button
          type="button"
          aria-expanded={abierto}
          aria-controls={idLista}
          onClick={alternar}
          className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3.5 text-left font-extrabold transition-colors duration-(--dur-fast) hover:bg-inset/60"
        >
          Rendimiento
          <ChevronDown
            className={cn(
              'ml-auto size-4 shrink-0 text-muted transition-transform duration-(--dur-fast) ease-brand',
              abierto && 'rotate-180',
            )}
            aria-hidden="true"
          />
        </button>
      </h3>
      {abierto && (
        <div id={idLista} className="flex flex-col gap-3 px-3.5 pb-3.5">
          {mejor ? (
            <button
              type="button"
              onClick={() => onItem(mejor.id)}
              aria-label={`Tu mejor publicación de ${mes}: ${mejor.formato} del ${nombreDia(claveDia(mejor.fecha))}, ${num(mejor.alcance)} de alcance. Ver detalle`}
              className="group flex min-w-0 items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors duration-(--dur-fast) hover:bg-inset"
            >
              <Miniatura>
                <Portada url={mejor.portadaUrl} formato={mejor.formato} mini />
              </Miniatura>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="cifra text-xl leading-none font-extrabold tracking-tight">
                  <Cifra valor={mejor.alcance} />
                  <span className="ml-1.5 text-xs font-medium text-muted">de alcance</span>
                </span>
                <span className="truncate text-[13px] font-semibold">
                  Tu mejor publicación del mes
                </span>
                <span className="flex min-w-0 items-center gap-2 text-xs text-muted">
                  <IndicadorRendimiento
                    conTexto
                    rendimiento={{ razon, clase: claseRendimiento(razon) }}
                  />
                  <span className="truncate">
                    {mejor.formato} del {nombreDia(claveDia(mejor.fecha))}
                  </span>
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden="true" />
            </button>
          ) : (
            <p className="m-0 text-[13px] text-muted">
              Sin publicaciones en {mes}. Cuando publiques, acá vas a ver cuál rindió mejor.
            </p>
          )}
          <dl className="m-0 grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-inset p-2.5">
              <dd className="cifra m-0 text-lg font-bold tracking-tight">
                <Cifra valor={r.medianaAlcance} />
              </dd>
              <dt className="text-xs leading-snug">
                <span className="font-semibold">Mediana de alcance</span>
                <span className="block text-muted">tus últimas {r.cantidad} publicaciones</span>
              </dt>
            </div>
            <div className="rounded-lg bg-inset p-2.5">
              <dd className="cifra m-0 text-lg font-bold tracking-tight">
                <Cifra valor={r.mejorHora} sufijo=" h" />
              </dd>
              <dt className="text-xs leading-snug">
                <span className="font-semibold">Mejor horario</span>
                <span className="block text-muted">el de tu publicación más vista</span>
              </dt>
            </div>
          </dl>
        </div>
      )}
    </section>
  )
}

/** Misma silueta que el panel mientras llegan los datos, para que no salte el layout. */
export function PanelMesEsqueleto() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3.5">
      <Esqueleto className="h-5 w-28" />
      <Esqueleto className="h-40" />
      <Esqueleto className="h-36" />
      <Esqueleto className="h-28" />
    </div>
  )
}
