import { useYo } from '@/api/registro'
import { Boton } from '@/components/ui/Boton'

/** Registrado pero sin aprobar: las integraciones quedan bloqueadas hasta que habilitemos la cuenta. */
export function CuentaPendiente({ nombre }: { nombre: string }) {
  const yo = useYo()
  return (
    <section aria-labelledby="titulo-pendiente" className="flex flex-col gap-4">
      <h1 id="titulo-pendiente" className="m-0 text-2xl font-extrabold tracking-tight">
        Cuenta pendiente de habilitación
      </h1>
      <p className="m-0 text-sm text-muted">
        Gracias, {nombre}. Cuando habilitemos tu cuenta vas a poder conectar Instagram y TikTok
        desde acá. Esta pantalla se actualiza sola.
      </p>
      <Boton className="self-start" disabled={yo.isFetching} onClick={() => void yo.refetch()}>
        {yo.isFetching ? 'Revisando…' : 'Revisar de nuevo'}
      </Boton>
    </section>
  )
}
