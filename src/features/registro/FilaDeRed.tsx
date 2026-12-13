import { Check, RotateCw } from 'lucide-react'
import type { RedDeConexion } from '@/api/registro'
import { IconoRed } from '@/components/IconoRed'
import { Boton } from '@/components/ui/Boton'
import type { Red } from '@/domain/types'
import { NOMBRE_RED } from '@/lib/redes'

export function FilaDeRed({
  plataforma,
  red,
  ocupado,
  onConectar,
}: {
  plataforma: Red
  red: RedDeConexion | undefined
  ocupado: boolean
  onConectar: (red?: RedDeConexion) => void
}) {
  const nombre = NOMBRE_RED[plataforma]
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-raised p-4">
      <IconoRed red={plataforma} className="size-6 shrink-0" />
      <div className="min-w-0 flex-1 basis-40">
        <p className="m-0 font-bold">{nombre}</p>
        <p className="m-0 truncate text-sm text-muted">
          {red ? `@${red.username}` : 'Sin conectar'}
        </p>
      </div>
      {red?.estado === 'conectada' && (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
          <Check className="size-4" aria-hidden="true" />
          Conectada
        </span>
      )}
      {red?.estado === 'hay_que_reconectar' && (
        <>
          <span className="text-sm font-semibold text-danger">Hay que reconectarla</span>
          <Boton tamano="sm" disabled={ocupado} onClick={() => onConectar(red)}>
            <RotateCw className="size-3.5" aria-hidden="true" />
            Reconectar {nombre}
          </Boton>
        </>
      )}
      {!red && (
        <Boton variante="primario" tamano="sm" disabled={ocupado} onClick={() => onConectar()}>
          Conectar {nombre}
        </Boton>
      )}
    </div>
  )
}
