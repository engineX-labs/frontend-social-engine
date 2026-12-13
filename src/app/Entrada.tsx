import { useState, type ReactNode } from 'react'
import { useYo, type ComercioPropio } from '@/api/registro'
import { EstadoError } from '@/components/estados'
import { Marca } from '@/components/Marca'
import { Bienvenida } from '@/features/registro/Bienvenida'
import { ConectarRedes } from '@/features/registro/ConectarRedes'
import { CuentaPendiente } from '@/features/registro/CuentaPendiente'
import { PantallaEntrada } from '@/features/registro/PantallaEntrada'
import { leerRetorno } from '@/features/registro/retorno'
import { PASOS_DE_ENTRADA, type PasoDeEntrada } from './pasosDeEntrada'

/**
 * Lo primero que ve alguien con sesión: según `GET /api/yo`, la bienvenida (sin comercio), los
 * pasos extra (ver `pasosDeEntrada.ts`), «cuenta pendiente de habilitación», el asistente para
 * conectar las redes o, con el onboarding completo, la app (`children`). Reemplaza al 403 «Tu usuario todavía no tiene un
 * comercio asignado», que ya no es lo primero que ve un usuario nuevo.
 */
export function Entrada({
  children,
  pasos = PASOS_DE_ENTRADA,
}: {
  children: ReactNode
  pasos?: readonly PasoDeEntrada[]
}) {
  const yo = useYo()
  // Se lee una sola vez al montar (no se modifica nada acá, por StrictMode); `ConectarRedes`
  // limpia el rastro.
  const [retorno] = useState(leerRetorno)
  const [retornoVisto, setRetornoVisto] = useState(false)
  // El estado con el que se volvió del OAuth: conectar la primera red completa el onboarding, pero
  // eso no la vuelve una reconexión (que no habla de pasos).
  const [estadoAlVolver, setEstadoAlVolver] = useState<ComercioPropio['estado'] | null>(null)
  const estadoActual = yo.data?.comercio?.estado
  if (retorno && estadoActual && !estadoAlVolver) setEstadoAlVolver(estadoActual)

  if (yo.isPending) return <Cargando />
  if (yo.isError)
    return (
      <PantallaEntrada>
        <EstadoError
          mensaje="No pudimos cargar tu cuenta."
          onReintentar={() => void yo.refetch()}
        />
      </PantallaEntrada>
    )

  const comercio = yo.data.comercio
  if (!comercio)
    return (
      <PantallaEntrada paso={1}>
        <Bienvenida />
      </PantallaEntrada>
    )

  // Volviendo del OAuth: se muestra el resultado aunque el onboarding ya esté completo. Si ya lo
  // estaba al volver, es una reconexión desde el calendario y no tiene sentido hablar de pasos.
  if (retorno && !retornoVisto)
    return (
      <PantallaEntrada paso={(estadoAlVolver ?? comercio.estado) === 'completed' ? undefined : 3}>
        <ConectarRedes retorno={retorno} onContinuar={() => setRetornoVisto(true)} />
      </PantallaEntrada>
    )

  return pasos.reduceRight<ReactNode>(
    (siguiente, Paso) => <Paso comercio={comercio}>{siguiente}</Paso>,
    <SegunEstado comercio={comercio}>{children}</SegunEstado>,
  )
}

function SegunEstado({ comercio, children }: { comercio: ComercioPropio; children: ReactNode }) {
  // El asistente se abre solo y sigue abierto aunque la primera red complete el onboarding:
  // se cierra con «Ir al calendario», así se ve el resultado y se puede sumar la otra red.
  const [asistente, setAsistente] = useState(false)
  if (comercio.estado === 'ready_for_oauth' && !asistente) setAsistente(true)

  if (comercio.estado === 'pending_approval')
    return (
      <PantallaEntrada paso={3}>
        <CuentaPendiente nombre={comercio.nombre} />
      </PantallaEntrada>
    )
  if (asistente)
    return (
      <PantallaEntrada paso={3}>
        <ConectarRedes onContinuar={() => setAsistente(false)} />
      </PantallaEntrada>
    )
  return children
}

function Cargando() {
  return (
    <div
      role="status"
      aria-label="Cargando tu cuenta"
      className="grid min-h-dvh place-items-center bg-surface text-ink"
    >
      <span className="animate-aparecer">
        <Marca />
      </span>
    </div>
  )
}
