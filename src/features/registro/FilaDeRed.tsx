import { Check, Loader2, RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'
import type { RedDeConexion } from '@/api/registro'
import { IconoRed } from '@/components/IconoRed'
import { Boton } from '@/components/ui/Boton'
import type { Red } from '@/domain/types'
import { NOMBRE_RED } from '@/lib/redes'
import { cn } from '@/lib/utils'

/** Las redes que se conectan en la entrada, siempre en este orden. */
export const PLATAFORMAS: readonly Red[] = ['instagram', 'tiktok']

/** Una sola tarjeta con las filas separadas por una línea (como un listado de ajustes). */
export function ListaAgrupada({ children, etiqueta }: { children: ReactNode; etiqueta?: string }) {
  return (
    <ul
      aria-label={etiqueta}
      className="m-0 list-none divide-y divide-line overflow-hidden rounded-lg border border-line bg-raised p-0"
    >
      {children}
    </ul>
  )
}

/** La fila de una red, igual para todas: ícono, nombre, estado y, a la derecha, lo que se puede hacer. */
export function FilaVisual({
  plataforma,
  estado,
  accesorio,
  apagada = false,
}: {
  plataforma: Red
  estado: ReactNode
  accesorio?: ReactNode
  apagada?: boolean
}) {
  return (
    <div className={cn('flex min-h-16 items-center gap-3 px-4 py-3', apagada && 'opacity-60')}>
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-inset">
        <IconoRed red={plataforma} className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="m-0 font-bold">{NOMBRE_RED[plataforma]}</p>
        <p className="m-0 truncate text-sm text-muted">{estado}</p>
      </div>
      {accesorio}
    </div>
  )
}

export function FilaDeRed({
  plataforma,
  red,
  ocupado,
  conectando,
  onConectar,
}: {
  plataforma: Red
  red: RedDeConexion | undefined
  ocupado: boolean
  /** Se está abriendo la página de esta red. */
  conectando: boolean
  onConectar: (red?: RedDeConexion) => void
}) {
  const nombre = NOMBRE_RED[plataforma]
  const estado =
    red?.estado === 'hay_que_reconectar' ? (
      <>
        <span>@{red.username}</span> · <span className="text-danger">Hay que reconectarla</span>
      </>
    ) : red ? (
      `@${red.username}`
    ) : (
      'Sin conectar'
    )
  return (
    <FilaVisual
      plataforma={plataforma}
      estado={estado}
      accesorio={
        red?.estado === 'conectada' ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
            <Check className="size-4" aria-hidden="true" />
            Conectada
          </span>
        ) : (
          <BotonConectar
            reconectar={Boolean(red)}
            nombre={nombre}
            ocupado={ocupado}
            conectando={conectando}
            onClick={() => onConectar(red)}
          />
        )
      }
    />
  )
}

function BotonConectar({
  reconectar,
  nombre,
  ocupado,
  conectando,
  onClick,
}: {
  reconectar: boolean
  nombre: string
  ocupado: boolean
  conectando: boolean
  onClick: () => void
}) {
  const texto = reconectar ? 'Reconectar' : 'Conectar'
  return (
    <Boton
      variante={reconectar ? 'secundario' : 'primario'}
      aria-label={`${texto} ${nombre}`}
      aria-busy={conectando || undefined}
      disabled={ocupado}
      className="min-w-28"
      onClick={onClick}
    >
      {conectando ? (
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <>
          {reconectar && <RotateCw className="size-3.5" aria-hidden="true" />}
          {texto}
        </>
      )}
    </Boton>
  )
}
