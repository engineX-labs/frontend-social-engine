import { getRouteApi, Link } from '@tanstack/react-router'
import { ArrowUpRight, RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { mensajeDeApi } from '@/api/errores'
import { esSinInforme, mensajeDeReintentar, useInforme, useReintentarInforme } from '@/api/informe'
import { IconoRed } from '@/components/IconoRed'
import { Portada } from '@/components/Portada'
import { EstadoError } from '@/components/estados'
import { AvatarFidel } from '@/components/ui/AvatarFidel'
import { Boton } from '@/components/ui/Boton'
import { Esqueleto } from '@/components/ui/Esqueleto'
import {
  type InformeEnError,
  type InformeListo,
  mesDelEnlace,
  type PublicacionDelInforme,
  type Rendimiento,
  TEXTO_RENDIMIENTO,
  textoVeces,
} from '@/domain/informe'
import { num } from '@/lib/formato'
import { NOMBRE_RED } from '@/lib/redes'
import { cn } from '@/lib/utils'

const ruta = getRouteApi('/informe')

/**
 * El informe semanal: lo genera el backend los lunes y lo avisa por WhatsApp (botón «Ver informe» →
 * `/?informe=<lunes>` → acá). Sin `semana` muestra el último.
 */
export function InformeView() {
  const { semana } = ruta.useSearch()
  const informe = useInforme(semana)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {informe.isPending ? (
        <Cargando />
      ) : informe.isError ? (
        esSinInforme(informe.error) ? (
          <SinInforme />
        ) : (
          <EstadoError
            mensaje={mensajeDeApi(informe.error, 'No pudimos cargar el informe.')}
            onReintentar={() => void informe.refetch()}
          />
        )
      ) : informe.data.estado === 'error' ? (
        <EnError informe={informe.data} />
      ) : (
        <Listo informe={informe.data} />
      )}
    </div>
  )
}

function Titulo({ children }: { children?: ReactNode }) {
  return (
    <header className="space-y-1">
      <h1 className="m-0 text-2xl font-bold tracking-tight">Tu informe semanal</h1>
      {children && <p className="m-0 text-sm text-muted">{children}</p>}
    </header>
  )
}

function Cargando() {
  return (
    <div role="status" aria-label="Cargando el informe" className="space-y-4">
      <Esqueleto className="h-8 w-64" />
      <Esqueleto className="h-16 w-full" />
      {Array.from({ length: 3 }, (_, i) => (
        <Esqueleto key={i} className="h-32 w-full" />
      ))}
    </div>
  )
}

function SinInforme() {
  return (
    <>
      <Titulo />
      <p className="rounded-lg border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
        Todavía no hay informe de esta semana. Llega los lunes, con lo que pasó en tus redes la
        semana anterior.
      </p>
    </>
  )
}

function EnError({ informe }: { informe: InformeEnError }) {
  const reintentar = useReintentarInforme(informe.semana)
  return (
    <>
      <Titulo />
      <div
        role="alert"
        className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-raised p-4 text-sm"
      >
        <span className="min-w-0 flex-1 basis-48">{informe.mensaje}</span>
        <Boton tamano="sm" onClick={() => reintentar.mutate()} disabled={reintentar.isPending}>
          <RotateCw
            className={cn('size-3.5', reintentar.isPending && 'animate-spin')}
            aria-hidden="true"
          />
          {reintentar.isPending ? 'Reintentando…' : 'Reintentar'}
        </Boton>
      </div>
      {reintentar.isError && (
        <p role="status" className="m-0 text-sm text-danger">
          {mensajeDeReintentar(reintentar.error)}
        </p>
      )}
    </>
  )
}

function Listo({ informe }: { informe: InformeListo }) {
  const { resumen, loHabitual } = informe
  return (
    <>
      <Titulo>Semana {informe.semanaTexto}</Titulo>

      <section aria-label="Resumen de la semana" className="space-y-3">
        <p className="m-0 text-[15px] leading-relaxed">{informe.saludo}</p>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-[13px]">
          <Dato>
            {resumen.cantidad} {resumen.cantidad === 1 ? 'publicación' : 'publicaciones'}
          </Dato>
          {resumen.rindieron > 0 && <Dato>{resumen.rindieron} rindieron sobre lo habitual</Dato>}
          {loHabitual.porRed.map((r) => (
            <Dato key={r.red}>
              Lo habitual en {NOMBRE_RED[r.red]}: {num(r.mediana)} de {r.baseTexto}
            </Dato>
          ))}
        </ul>
        {loHabitual.pocasPublicaciones && (
          <p className="m-0 rounded-lg border border-line bg-raised px-4 py-3 text-sm text-muted">
            Todavía hay pocas publicaciones para comparar
            {loHabitual.usaHistorialPorFaltaDeDatos ? ' (se usó todo el historial)' : ''}: tomalo
            como una referencia.
          </p>
        )}
      </section>

      <Seccion titulo="Lo que mejor funcionó">
        <ol className="m-0 list-none space-y-3 p-0">
          {informe.mejores.map((p) => (
            <TarjetaPublicacion key={p.id} pub={p} />
          ))}
        </ol>
      </Seccion>

      {informe.peor && (
        <Seccion titulo="Lo que menos funcionó">
          <ol className="m-0 list-none p-0">
            <TarjetaPublicacion pub={informe.peor} />
          </ol>
        </Seccion>
      )}

      <Seccion titulo="Para esta semana">
        <div className="flex gap-3 rounded-lg bg-fidel-soft p-4">
          <AvatarFidel tamano="sm" />
          <p className="m-0 text-[15px] leading-relaxed">{informe.recomendacion.texto}</p>
        </div>
      </Seccion>
    </>
  )
}

function Dato({ children }: { children: ReactNode }) {
  return (
    <li className="rounded-full border border-hairline bg-raised px-3 py-1 font-semibold">
      {children}
    </li>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="space-y-3">
      <h2 className="m-0 text-base font-bold">{titulo}</h2>
      {children}
    </section>
  )
}

const ESTILO_RENDIMIENTO: Record<Rendimiento, string> = {
  rindio: 'bg-accent-soft text-accent-ink',
  normal: 'bg-inset text-muted',
  no_rindio: 'bg-inset text-danger',
}

function TarjetaPublicacion({ pub }: { pub: PublicacionDelInforme }) {
  return (
    <li className="flex gap-3 rounded-lg border border-hairline bg-raised p-3">
      <div className="aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-md sm:w-24">
        <Portada url={pub.portadaUrl ?? null} />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <IconoRed red={pub.red} className="size-3.5" />
          <span>
            {pub.formato} de {NOMBRE_RED[pub.red]} · {pub.diaSemana} {pub.fecha}
          </span>
          {pub.rendimiento && (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[11px] font-bold',
                ESTILO_RENDIMIENTO[pub.rendimiento],
              )}
            >
              {TEXTO_RENDIMIENTO[pub.rendimiento]}
            </span>
          )}
        </p>
        <p className="m-0 text-sm font-semibold">
          {pub.base !== undefined && pub.baseTexto ? (
            <>
              <span className="cifra">{num(pub.base)}</span> de {pub.baseTexto}
            </>
          ) : (
            'Sin métricas todavía'
          )}
          {pub.vecesLoHabitual !== undefined && (
            <span className="font-normal text-muted"> · {textoVeces(pub.vecesLoHabitual)}</span>
          )}
        </p>
        {pub.porQue && <p className="m-0 text-sm leading-relaxed">{pub.porQue}</p>}
        <Link
          to="/"
          search={{ item: pub.id, mes: mesDelEnlace(pub.enlace) }}
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-ink underline-offset-2 hover:underline"
        >
          Ver en el calendario
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </li>
  )
}
