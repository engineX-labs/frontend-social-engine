import { Link } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'
import { IconoRed } from '@/components/IconoRed'
import { Portada } from '@/components/Portada'
import {
  mesDelEnlace,
  type PublicacionDelInforme,
  type Rendimiento,
  TEXTO_RENDIMIENTO,
  textoVeces,
} from '@/domain/informe'
import { num } from '@/lib/formato'
import { NOMBRE_RED } from '@/lib/redes'
import { cn } from '@/lib/utils'

/* Tres tamaños de la misma publicación: la mejor de la semana (protagonista), las que le siguen
   (de a dos) y la que menos funcionó (en fila, con tono neutro). */

function Meta({ pub, corta = false }: { pub: PublicacionDelInforme; corta?: boolean }) {
  return (
    <p className="m-0 flex min-w-0 items-center gap-1.5 text-xs text-muted">
      <IconoRed red={pub.red} className="size-3.5 shrink-0" />
      <span className="truncate">
        {corta
          ? `${pub.formato} · ${pub.diaSemana.slice(0, 3)} ${pub.fecha.slice(0, 5)}`
          : `${pub.formato} de ${NOMBRE_RED[pub.red]} · ${pub.diaSemana} ${pub.fecha.slice(0, 5)}`}
      </span>
    </p>
  )
}

/** «154 vistas», «3 de alcance» o «Sin métricas todavía». */
function Cifra({ pub, className }: { pub: PublicacionDelInforme; className?: string }) {
  if (pub.base === undefined || !pub.baseTexto)
    return <p className="m-0 text-sm font-semibold text-muted">Sin métricas todavía</p>
  return (
    <p className={cn('m-0 leading-none font-extrabold tracking-tight', className)}>
      <span className="cifra">{num(pub.base)}</span>{' '}
      <span className="text-[0.4em] font-semibold tracking-normal text-muted">
        {pub.baseTexto === 'vistas' ? 'vistas' : 'de alcance'}
      </span>
    </p>
  )
}

const ESTILO_SELLO: Record<Rendimiento, string> = {
  rindio: 'bg-accent-soft text-accent-ink',
  normal: 'bg-inset text-muted',
  no_rindio: 'bg-inset text-muted',
}

/** «2,4 veces lo habitual», con el color según cómo rindió (sin rojo: el informe no reta). */
function Sello({ pub }: { pub: PublicacionDelInforme }) {
  if (pub.vecesLoHabitual === undefined) return null
  return (
    <span
      className={cn(
        'inline-block rounded-full px-2 py-0.5 text-[11px] font-bold',
        ESTILO_SELLO[pub.rendimiento ?? 'normal'],
      )}
      title={pub.rendimiento ? TEXTO_RENDIMIENTO[pub.rendimiento] : undefined}
    >
      {textoVeces(pub.vecesLoHabitual)}
    </span>
  )
}

function VerEnCalendario({ pub }: { pub: PublicacionDelInforme }) {
  return (
    <Link
      to="/"
      search={{ item: pub.id, mes: mesDelEnlace(pub.enlace) }}
      className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-ink underline-offset-2 hover:underline"
    >
      Ver en el calendario
      <ArrowUpRight className="size-3.5" aria-hidden="true" />
    </Link>
  )
}

export function Destacada({ pub }: { pub: PublicacionDelInforme }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-hairline bg-raised sm:flex">
      <div className="relative aspect-[4/5] sm:w-64 sm:shrink-0">
        <Portada url={pub.portadaUrl ?? null} formato={pub.formato} />
        {pub.vecesLoHabitual !== undefined && pub.rendimiento === 'rindio' && (
          <span className="absolute top-3 left-3 rounded-full bg-accent px-2.5 py-1 text-xs font-extrabold text-on-accent shadow-sm">
            {textoVeces(pub.vecesLoHabitual)}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:p-6">
        <Meta pub={pub} />
        <Cifra pub={pub} className="text-[40px]" />
        {pub.rendimiento !== 'rindio' && <Sello pub={pub} />}
        {pub.porQue && <p className="m-0 text-sm leading-relaxed">{pub.porQue}</p>}
        <div className="mt-auto">
          <VerEnCalendario pub={pub} />
        </div>
      </div>
    </article>
  )
}

export function Chica({ pub }: { pub: PublicacionDelInforme }) {
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-hairline bg-raised">
      <div className="aspect-[4/5]">
        <Portada url={pub.portadaUrl ?? null} formato={pub.formato} />
      </div>
      <div className="flex flex-1 flex-col items-start gap-2 p-3">
        <Meta pub={pub} corta />
        <Cifra pub={pub} className="text-2xl" />
        <Sello pub={pub} />
        {pub.porQue && <p className="m-0 text-[13px] leading-relaxed">{pub.porQue}</p>}
        <div className="mt-auto pt-1">
          <VerEnCalendario pub={pub} />
        </div>
      </div>
    </article>
  )
}

export function EnFila({ pub }: { pub: PublicacionDelInforme }) {
  return (
    <article className="flex gap-3 rounded-2xl border border-hairline bg-raised p-3">
      <div className="aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-lg">
        <Portada url={pub.portadaUrl ?? null} formato={pub.formato} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        <Meta pub={pub} />
        <Cifra pub={pub} className="text-2xl" />
        <Sello pub={pub} />
        {pub.porQue && <p className="m-0 text-[13px] leading-relaxed">{pub.porQue}</p>}
        <VerEnCalendario pub={pub} />
      </div>
    </article>
  )
}
