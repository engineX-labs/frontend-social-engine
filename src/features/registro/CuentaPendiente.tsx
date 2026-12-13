import { Clock } from 'lucide-react'
import { useYo } from '@/api/registro'
import { Boton } from '@/components/ui/Boton'
import { BarraDeAcciones } from './BarraDeAcciones'
import { FilaVisual, ListaAgrupada } from './FilaDeRed'
import { PLATAFORMAS } from './plataformas'

/** Registrado pero sin aprobar: las integraciones quedan bloqueadas hasta que habilitemos la cuenta. */
export function CuentaPendiente({ nombre }: { nombre: string }) {
  const yo = useYo()
  return (
    <section aria-labelledby="titulo-pendiente" className="flex flex-1 flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-raised text-accent">
          <Clock className="size-5" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h1 id="titulo-pendiente" className="m-0 text-2xl font-extrabold tracking-tight">
            Cuenta pendiente de habilitación
          </h1>
          <p className="m-0 text-sm text-muted">
            Gracias, {nombre}. Cuando habilitemos tu cuenta vas a poder conectar Instagram y TikTok
            desde acá.
          </p>
        </div>
      </div>

      <p className="m-0 flex items-center gap-2 text-sm font-semibold text-muted">
        <span
          aria-hidden="true"
          className="size-2 animate-pulse rounded-full bg-accent motion-reduce:animate-none"
        />
        Revisando automáticamente
      </p>

      <div className="flex flex-col gap-2">
        <h2 className="m-0 text-sm font-bold">Lo que sigue</h2>
        <ListaAgrupada etiqueta="Lo que sigue">
          {PLATAFORMAS.map((plataforma) => (
            <li key={plataforma}>
              <FilaVisual
                plataforma={plataforma}
                estado="Disponible cuando habilitemos tu cuenta"
                apagada
              />
            </li>
          ))}
        </ListaAgrupada>
      </div>

      <BarraDeAcciones>
        <Boton
          tamano="lg"
          className="flex-1"
          disabled={yo.isFetching}
          onClick={() => void yo.refetch()}
        >
          {yo.isFetching ? 'Revisando…' : 'Revisar ahora'}
        </Boton>
      </BarraDeAcciones>
    </section>
  )
}
