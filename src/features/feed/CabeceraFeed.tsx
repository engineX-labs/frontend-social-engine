import { ExternalLink } from 'lucide-react'
import { useCabeceraFeed } from '@/api/feed'
import { useYo } from '@/api/registro'
import { IconoRed } from '@/components/IconoRed'
import { LogoComercio } from '@/components/LogoComercio'
import { Esqueleto } from '@/components/ui/Esqueleto'
import type { RedDelFeed } from '@/domain/feed'
import { num } from '@/lib/formato'
import { NOMBRE_RED } from '@/lib/redes'

/** Cabecera al estilo del perfil de Instagram: la foto y el nombre, y las cifras de cada red. */
export function CabeceraFeed() {
  const comercio = useYo().data?.comercio ?? null
  const redes = useCabeceraFeed()
  return (
    <section aria-label="Perfil" className="flex flex-wrap items-center gap-x-8 gap-y-4">
      {comercio ? (
        <LogoComercio
          nombre={comercio.nombre}
          fotoUrl={comercio.marca.fotoUrl}
          tamano="lg"
          className="sm:size-24 sm:text-3xl"
        />
      ) : (
        <Esqueleto className="size-16 rounded-full sm:size-24" />
      )}
      <div className="min-w-0 flex-1 basis-64 space-y-3">
        <h1 className="truncate text-xl font-extrabold tracking-[-0.02em]">
          {comercio?.nombre ?? 'Publicaciones'}
        </h1>
        {redes.isPending ? (
          <div role="status" aria-label="Cargando las cuentas" className="flex gap-6">
            <Esqueleto className="h-10 w-40" />
            <Esqueleto className="h-10 w-40" />
          </div>
        ) : redes.isError ? null : (
          <ul className="flex flex-wrap gap-x-8 gap-y-3">
            {redes.data.redes.map((r) => (
              <li key={`${r.red}-${r.username}`}>
                <CuentaDelFeed cuenta={r} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function CuentaDelFeed({ cuenta }: { cuenta: RedDelFeed }) {
  const usuario = `@${cuenta.username}`
  return (
    <div className="space-y-1">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <IconoRed red={cuenta.red} className="size-4" />
        <span className="sr-only">{NOMBRE_RED[cuenta.red]}: </span>
        {cuenta.perfilUrl ? (
          <a
            href={cuenta.perfilUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-sm underline-offset-4 hover:underline"
          >
            {usuario}
            <ExternalLink className="size-3" aria-hidden="true" />
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </a>
        ) : (
          usuario
        )}
      </p>
      <p className="text-[13px] text-muted">
        <b className="cifra font-bold text-ink">{num(cuenta.publicaciones)}</b>{' '}
        {cuenta.publicaciones === 1 ? 'publicación' : 'publicaciones'}
        {cuenta.seguidores !== null && (
          <>
            {' · '}
            <b className="cifra font-bold text-ink">{num(cuenta.seguidores)}</b>{' '}
            {cuenta.seguidores === 1 ? 'seguidor' : 'seguidores'}
          </>
        )}
      </p>
    </div>
  )
}
