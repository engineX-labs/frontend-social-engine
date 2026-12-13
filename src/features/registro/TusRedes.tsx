import { useId } from 'react'
import { ComoTermino, Redes } from './RedesConectables'
import { useAsistente } from './useAsistente'

/**
 * «Tus redes» en «Perfil de marca»: la misma lista del asistente de la entrada, para sumar la red que falta
 * o reconectar la que lo pide después del alta. La vuelta del OAuth llega a la entrada (`/?conexion=`),
 * que muestra cómo terminó.
 */
export function TusRedes() {
  const asistente = useAsistente(null)
  const idTitulo = useId()
  const eligiendo = asistente.resultado?.status === 'awaiting_selection'
  return (
    <section aria-labelledby={idTitulo} className="grid gap-4">
      <div className="grid gap-1">
        <h2 id={idTitulo} className="m-0 text-xl font-bold">
          Tus redes
        </h2>
        <p className="m-0 text-sm text-muted">
          {eligiendo
            ? 'Tu acceso alcanza varias cuentas. Elegí cuál conectar.'
            : 'Las cuentas de Instagram y TikTok de las que salen tus publicaciones.'}
        </p>
      </div>
      <ComoTermino asistente={asistente} retorno={null} />
      {!eligiendo && <Redes asistente={asistente} />}
    </section>
  )
}
