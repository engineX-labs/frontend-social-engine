import { Check } from 'lucide-react'
import { useId } from 'react'
import { esErrorDeAcceso, mensajeDeApi } from '@/api/errores'
import { useRedes } from '@/api/publicacion'
import { IconoRed } from '@/components/IconoRed'
import { EstadoError } from '@/components/estados'
import { Esqueleto } from '@/components/ui/Esqueleto'
import { NOMBRE_RED } from '@/lib/redes'
import { cn } from '@/lib/utils'

/**
 * Marca las redes donde se publica: una cuenta de cada una como máximo (lo decide quien recibe `onAlternar`). Una red con la conexión con problemas se puede elegir igual: el
 * permiso real de publicar lo dice el backend (409 «reconectar») al enviar.
 */
export function SelectorRed({
  valores,
  onAlternar,
  disabled,
  listas = [],
}: {
  /** Los ids de las redes marcadas. */
  valores: readonly string[]
  /** Se marcó o desmarcó esa red. */
  onAlternar: (redId: string) => void
  disabled?: boolean
  /** Redes a las que ya se envió: muestran «Lista». */
  listas?: readonly string[]
}) {
  const redes = useRedes()
  const nombre = useId()
  const titulo = `${nombre}-titulo`

  if (redes.isPending)
    return (
      <div role="status" aria-label="Cargando redes" className="grid gap-2">
        <Esqueleto className="h-11" />
        <Esqueleto className="h-11" />
      </div>
    )

  if (redes.isError)
    return (
      <EstadoError
        mensaje={mensajeDeApi(redes.error, 'No pudimos cargar tus redes.')}
        onReintentar={esErrorDeAcceso(redes.error) ? undefined : () => void redes.refetch()}
      />
    )

  if (!redes.data.length)
    return (
      <p className="m-0 rounded-lg border border-line bg-raised p-4 text-sm text-muted">
        Todavía no hay redes conectadas.
      </p>
    )

  const hayDos = new Set(redes.data.map((r) => r.red)).size > 1

  return (
    <div role="group" aria-labelledby={titulo} className="grid gap-2">
      <span id={titulo} className="text-sm font-bold">
        {hayDos ? 'Redes' : 'Red'}
      </span>
      {hayDos && !disabled && (
        <p className="m-0 text-[13px] text-muted">
          Marcá las dos para publicar lo mismo en Instagram y TikTok.
        </p>
      )}
      {redes.data.map((red) => {
        const conProblemas = red.salud !== null && red.salud !== 'healthy'
        const marcada = valores.includes(red.id)
        const ayuda = `${nombre}-${red.id}-ayuda`
        return (
          <label
            key={red.id}
            className={cn(
              'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border bg-raised px-3 py-2 transition-colors duration-(--dur-fast) ease-brand',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--focus-ring)',
              marcada ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong',
              disabled && 'cursor-not-allowed opacity-60',
            )}
          >
            <input
              type="checkbox"
              name={nombre}
              value={red.id}
              checked={marcada}
              disabled={disabled}
              onChange={() => onAlternar(red.id)}
              aria-describedby={conProblemas ? ayuda : undefined}
              className="size-5 shrink-0 accent-(--accent)"
            />
            <IconoRed red={red.red} className="size-5 shrink-0 text-muted" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {NOMBRE_RED[red.red]}{' '}
                <span className="font-normal text-muted">@{red.username}</span>
              </span>
              {conProblemas && (
                <span id={ayuda} className="mt-0.5 block text-xs text-danger">
                  La conexión tiene problemas. Si falta el permiso para publicar, te lo vamos a
                  avisar.
                </span>
              )}
            </span>
            {listas.includes(red.id) && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-success">
                <Check className="size-3.5" aria-hidden="true" />
                Lista
              </span>
            )}
          </label>
        )
      })}
    </div>
  )
}
