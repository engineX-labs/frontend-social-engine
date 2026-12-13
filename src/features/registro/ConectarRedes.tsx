import { Boton } from '@/components/ui/Boton'
import { BarraDeAcciones } from './BarraDeAcciones'
import { ComoTermino, Redes } from './RedesConectables'
import type { Retorno } from './retorno'
import { useAsistente } from './useAsistente'

/**
 * El asistente «Conectá tus redes»: conecta Instagram y TikTok y reconecta las que hay que volver a
 * autorizar. Con `retorno` se está volviendo del OAuth y muestra cómo terminó. Si el acceso alcanza
 * varias cuentas, la elección reemplaza a la lista («Elegí la cuenta»).
 */
export function ConectarRedes({
  retorno = null,
  onContinuar,
}: {
  retorno?: Retorno | null
  /** «Ir al calendario»: se ofrece con alguna red conectada. */
  onContinuar?: () => void
}) {
  const asistente = useAsistente(retorno)
  const lista = asistente.estado.data?.redes ?? []
  const eligiendo = asistente.resultado?.status === 'awaiting_selection'

  return (
    <section aria-labelledby="titulo-redes" className="flex w-full flex-1 flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 id="titulo-redes" className="m-0 text-2xl font-extrabold tracking-tight">
          {eligiendo ? 'Elegí la cuenta' : 'Conectá tus redes'}
        </h1>
        <p className="m-0 text-sm text-muted">
          {eligiendo
            ? 'Tu acceso alcanza varias cuentas. Elegí cuál conectar.'
            : 'Conectá al menos una. La otra la podés sumar después.'}
        </p>
      </header>

      <ComoTermino asistente={asistente} retorno={retorno} />
      {!eligiendo && <Redes asistente={asistente} />}

      {!eligiendo && onContinuar && lista.some((r) => r.estado === 'conectada') && (
        <BarraDeAcciones>
          <Boton variante="primario" tamano="lg" className="flex-1" onClick={onContinuar}>
            Ir al calendario
          </Boton>
        </BarraDeAcciones>
      )}
    </section>
  )
}
