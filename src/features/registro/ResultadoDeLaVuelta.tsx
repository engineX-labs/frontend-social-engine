import { CircleCheck, Info, Loader2 } from 'lucide-react'
import type { ResultadoConexion } from '@/api/onboarding'
import { EstadoError } from '@/components/estados'
import { mensajeDe } from './useAsistente'

const CANCELADA =
  'No se conectó la red: cancelaste o no se dio el permiso. Podés intentarlo de nuevo.'

function textoDe(resultado: ResultadoConexion): string | null {
  if (resultado.detalle) return resultado.detalle
  if (resultado.status !== 'connected') return null
  const { nuevas } = resultado
  if (nuevas === 0) return 'Listo: volvimos a conectar tu red.'
  return nuevas === 1 ? 'Listo: conectamos tu red.' : `Listo: conectamos ${nuevas} redes.`
}

export function ResultadoDeLaVuelta({
  resultado,
  verificando,
  error,
  cancelada,
  onReintentar,
}: {
  resultado: ResultadoConexion | null
  verificando: boolean
  error: unknown
  /** Volvió con un error en la URL y sin intento que consultar. */
  cancelada: boolean
  onReintentar: () => void
}) {
  if (verificando)
    return (
      <p
        role="status"
        className="m-0 flex items-center gap-2 rounded-lg border border-line bg-raised px-4 py-3 text-sm"
      >
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        Verificando tu conexión…
      </p>
    )
  if (error)
    return (
      <EstadoError
        mensaje={mensajeDe(error, 'No pudimos verificar tu conexión.')}
        onReintentar={onReintentar}
      />
    )
  const texto = resultado ? textoDe(resultado) : cancelada ? CANCELADA : null
  if (!texto) return null
  const bien = resultado?.status === 'connected' && !resultado.detalle
  const Icono = bien ? CircleCheck : Info
  return (
    <p
      role="status"
      className={`m-0 flex items-start gap-2 rounded-lg border border-line bg-raised px-4 py-3 text-sm ${bien ? 'text-success' : ''}`}
    >
      <Icono className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{texto}</span>
    </p>
  )
}
