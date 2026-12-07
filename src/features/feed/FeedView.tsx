import { getRouteApi } from '@tanstack/react-router'
import { useEffect, useMemo, useRef } from 'react'
import { useFeed } from '@/api/feed'
import { mensajeDeApi } from '@/api/errores'
import { EstadoError } from '@/components/estados'
import { Boton } from '@/components/ui/Boton'
import { Esqueleto } from '@/components/ui/Esqueleto'
import { FILTROS_RED, type FiltroRed } from '@/domain/feed'
import { NOMBRE_RED } from '@/lib/redes'
import { cn } from '@/lib/utils'
import { CabeceraFeed } from './CabeceraFeed'
import { CuadroFeed } from './CuadroFeed'

const ruta = getRouteApi('/feed')
const GRILLA = 'grid grid-cols-3 gap-0.5 sm:gap-1'

/** Todas las publicaciones de todas las redes, mezcladas por fecha, como el perfil de Instagram. */
export function FeedView() {
  const { red = 'todas' } = ruta.useSearch()
  const navigate = ruta.useNavigate()
  const feed = useFeed(red)
  const publicaciones = useMemo(
    () => feed.data?.pages.flatMap((p) => p.publicaciones) ?? [],
    [feed.data],
  )

  const abrir = (id: string) =>
    void navigate({ search: (prev) => ({ ...prev, item: id }), resetScroll: false })
  const filtrar = (nuevo: FiltroRed) =>
    void navigate({
      search: (prev) => ({ ...prev, red: nuevo === 'todas' ? undefined : nuevo }),
      resetScroll: false,
    })

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <CabeceraFeed />
      <FiltroDeRed activo={red} alElegir={filtrar} />
      {feed.isPending ? (
        <div role="status" aria-label="Cargando las publicaciones" className={GRILLA}>
          {Array.from({ length: 9 }, (_, i) => (
            <Esqueleto key={i} className="aspect-[4/5] rounded-none" />
          ))}
        </div>
      ) : feed.isError && publicaciones.length === 0 ? (
        <EstadoError
          mensaje={mensajeDeApi(feed.error, 'No pudimos cargar las publicaciones.')}
          onReintentar={() => void feed.refetch()}
        />
      ) : publicaciones.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
          {red === 'todas'
            ? 'Todavía no hay publicaciones sincronizadas.'
            : `Todavía no hay publicaciones de ${NOMBRE_RED[red]} sincronizadas.`}
        </p>
      ) : (
        <>
          <ul className={GRILLA} aria-label="Publicaciones">
            {publicaciones.map((p) => (
              <CuadroFeed key={p.id} pub={p} alAbrir={abrir} />
            ))}
          </ul>
          <PieDeLaGrilla
            hayMas={feed.hasNextPage}
            cargando={feed.isFetchingNextPage}
            error={feed.isFetchNextPageError}
            cargarMas={() => void feed.fetchNextPage()}
          />
        </>
      )}
    </div>
  )
}

function FiltroDeRed({
  activo,
  alElegir,
}: {
  activo: FiltroRed
  alElegir: (red: FiltroRed) => void
}) {
  return (
    <div role="group" aria-label="Filtrar por red" className="flex flex-wrap gap-2">
      {FILTROS_RED.map((f) => (
        <button
          key={f}
          type="button"
          aria-pressed={activo === f}
          onClick={() => alElegir(f)}
          className={cn(
            'min-h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-colors duration-(--dur-fast) ease-brand',
            activo === f
              ? 'border-transparent bg-ink text-surface'
              : 'border-hairline bg-raised text-muted hover:border-line-strong hover:text-ink',
          )}
        >
          {f === 'todas' ? 'Todas' : NOMBRE_RED[f]}
        </button>
      ))}
    </div>
  )
}

/** Pide la página que sigue al llegar al final de la grilla; el botón es el respaldo (y el reintento). */
function PieDeLaGrilla({
  hayMas,
  cargando,
  error,
  cargarMas,
}: {
  hayMas: boolean
  cargando: boolean
  error: boolean
  cargarMas: () => void
}) {
  const marca = useRef<HTMLDivElement>(null)
  const pedir = useRef(cargarMas)
  useEffect(() => {
    pedir.current = cargarMas
  })
  useEffect(() => {
    const el = marca.current
    if (!el || !hayMas || cargando || error || typeof IntersectionObserver !== 'function') return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) pedir.current()
      },
      { rootMargin: '400px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [hayMas, cargando, error])

  if (!hayMas) return null
  return (
    <div ref={marca} className="flex flex-col items-center gap-3 py-2">
      {error && (
        <p role="alert" className="text-sm text-muted">
          No pudimos cargar más publicaciones.
        </p>
      )}
      <Boton onClick={cargarMas} disabled={cargando}>
        {cargando ? 'Cargando…' : error ? 'Reintentar' : 'Cargar más'}
      </Boton>
    </div>
  )
}
