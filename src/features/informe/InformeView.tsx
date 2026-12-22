import { getRouteApi } from '@tanstack/react-router'
import { MessageCircle, RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { mensajeDeApi } from '@/api/errores'
import { esSinInforme, mensajeDeReintentar, useInforme, useReintentarInforme } from '@/api/informe'
import { EstadoError } from '@/components/estados'
import { AvatarFidel } from '@/components/ui/AvatarFidel'
import { Boton } from '@/components/ui/Boton'
import { Esqueleto } from '@/components/ui/Esqueleto'
import type { InformeEnError, InformeListo } from '@/domain/informe'
import { InvitacionWhatsapp } from '@/features/avisos/InvitacionWhatsapp'
import { useFidel } from '@/features/chat/contexto'
import { NOMBRE_RED } from '@/lib/redes'
import { cn } from '@/lib/utils'
import { Aparecer } from './movimiento'
import { Chica, Destacada, EnFila } from './Publicaciones'
import { Veredicto } from './Veredicto'

const ruta = getRouteApi('/informe')

/**
 * El informe semanal: lo genera el backend los lunes y lo avisa por WhatsApp (botón «Ver informe» →
 * `/?informe=<lunes>` → acá). Sin `semana` muestra el último.
 */
export function InformeView() {
  const { semana } = ruta.useSearch()
  const informe = useInforme(semana)

  return (
    <div className="mx-auto max-w-2xl space-y-6">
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
    <div role="status" aria-label="Cargando el informe" className="space-y-6">
      <Esqueleto className="h-72 w-full rounded-3xl" />
      <Esqueleto className="h-5 w-56" />
      <Esqueleto className="aspect-[4/5] w-full rounded-2xl sm:aspect-auto sm:h-80" />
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
      <InvitacionWhatsapp />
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

/**
 * Estilo «resumen de app»: primero el veredicto de la semana y después un bloque grande por idea
 * (la mejor, las que le siguen, la que menos funcionó, qué hacer y cómo se mide).
 */
function Listo({ informe }: { informe: InformeListo }) {
  const [mejor, ...siguientes] = informe.mejores
  const unaSola = mejor !== undefined && siguientes.length === 0 && !informe.peor
  return (
    <>
      <Veredicto informe={informe} />

      {mejor && (
        <Bloque titulo={unaSola ? 'Tu publicación de la semana' : 'La mejor de la semana'}>
          <Destacada pub={mejor} />
        </Bloque>
      )}

      {siguientes.length > 0 && (
        <Bloque titulo="También anduvieron">
          <div className="grid grid-cols-2 gap-3">
            {siguientes.map((p) => (
              <Chica key={p.id} pub={p} />
            ))}
          </div>
        </Bloque>
      )}

      {informe.peor && (
        <Bloque titulo="La que menos funcionó">
          <EnFila pub={informe.peor} />
        </Bloque>
      )}

      <Bloque titulo="Para esta semana">
        <Recomendacion texto={informe.recomendacion.texto} />
      </Bloque>

      <Bloque titulo="Cómo medimos">
        <ComoMedimos loHabitual={informe.loHabitual} />
      </Bloque>

      <InvitacionWhatsapp />
    </>
  )
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Aparecer>
      <section aria-label={titulo} className="space-y-3 border-t border-hairline pt-6">
        <h2 className="m-0 text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
          {titulo}
        </h2>
        {children}
      </section>
    </Aparecer>
  )
}

function Recomendacion({ texto }: { texto: string }) {
  const { abrir } = useFidel()
  return (
    <div className="rounded-2xl bg-fidel-soft p-5">
      <p className="m-0 flex items-center gap-2.5 text-[13px] font-bold">
        <AvatarFidel tamano="sm" />
        Fidel
      </p>
      <p className="m-0 mt-3 text-lg leading-snug font-semibold tracking-tight">{texto}</p>
      <Boton variante="primario" tamano="lg" className="mt-4 w-full sm:w-auto" onClick={abrir}>
        <MessageCircle className="size-4" aria-hidden="true" />
        Preguntale a Fidel
      </Boton>
    </div>
  )
}

/** Con pocas publicaciones la mediana puede tener decimales (4,5): se muestran. */
const MEDIANA = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })

function ComoMedimos({ loHabitual }: { loHabitual: InformeListo['loHabitual'] }) {
  return (
    <div className="space-y-3 text-[13px] leading-relaxed text-muted">
      <p className="m-0">
        Comparamos cada publicación con lo habitual de su red en {loHabitual.periodoTexto}.
      </p>
      {loHabitual.porRed.length > 0 && (
        <ul className="m-0 list-none space-y-1 p-0">
          {loHabitual.porRed.map((r) => (
            <li key={r.red}>
              En <b className="text-ink">{NOMBRE_RED[r.red]}</b> contamos{' '}
              {r.baseTexto === 'vistas' ? 'las vistas' : 'el alcance'}: lo habitual es{' '}
              <b className="cifra text-ink">{MEDIANA.format(r.mediana)}</b>.
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
