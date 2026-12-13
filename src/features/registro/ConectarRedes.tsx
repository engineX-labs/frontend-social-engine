import type { RedDeConexion } from '@/api/registro'
import { EstadoError } from '@/components/estados'
import { Boton } from '@/components/ui/Boton'
import { Esqueleto } from '@/components/ui/Esqueleto'
import type { Red } from '@/domain/types'
import { BarraDeAcciones } from './BarraDeAcciones'
import { FilaDeRed, ListaAgrupada } from './FilaDeRed'
import { PLATAFORMAS } from './plataformas'
import { ResultadoDeLaVuelta } from './ResultadoDeLaVuelta'
import type { Retorno } from './retorno'
import { SelectorDeCuenta } from './SelectorDeCuenta'
import { mensajeDe, useAsistente } from './useAsistente'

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

type Asistente = ReturnType<typeof useAsistente>

/** El resultado del intento y, si el acceso alcanza varias cuentas, la elección. */
function ComoTermino({ asistente, retorno }: { asistente: Asistente; retorno: Retorno | null }) {
  const { completar, vuelta, resultado, retomado } = asistente
  // Un intento retomado que nunca se autorizó no es algo que avisar.
  const callar = retomado && resultado?.status === 'awaiting_authorization'
  return (
    <>
      <ResultadoDeLaVuelta
        resultado={callar ? null : resultado}
        verificando={vuelta.isFetching && !retomado}
        error={vuelta.error}
        cancelada={Boolean(retorno?.error && !retorno.conexionId)}
        onReintentar={() => void vuelta.refetch()}
      />
      {completar.isError && (
        <p role="alert" className="m-0 text-sm text-danger">
          {mensajeDe(completar.error, 'No pudimos conectar esa cuenta. Probá de nuevo.')}
        </p>
      )}
      {resultado?.status === 'awaiting_selection' && (
        <SelectorDeCuenta
          opciones={resultado.opciones}
          ocupado={completar.isPending}
          onElegir={asistente.elegir}
        />
      )}
    </>
  )
}

/** Instagram y TikTok con su botón, y el error al abrir la conexión. */
function Redes({ asistente }: { asistente: Asistente }) {
  const { estado, conectar, ocupado } = asistente
  if (estado.isPending)
    return (
      <div role="status" aria-label="Cargando tus redes" className="flex flex-col gap-3">
        <Esqueleto className="h-16" />
        <Esqueleto className="h-16" />
      </div>
    )
  if (estado.isError)
    return (
      <EstadoError
        mensaje="No pudimos cargar tus redes."
        onReintentar={() => void estado.refetch()}
      />
    )
  return (
    <>
      <ListaDeRedes
        redes={estado.data.redes}
        ocupado={ocupado}
        conectando={ocupado ? conectar.variables?.plataforma : undefined}
        onConectar={asistente.empezar}
      />
      {conectar.isError && (
        <p role="alert" className="m-0 text-sm text-danger">
          {mensajeDe(conectar.error, 'No pudimos abrir la conexión. Probá de nuevo.')}
        </p>
      )}
    </>
  )
}

function ListaDeRedes({
  redes,
  ocupado,
  conectando,
  onConectar,
}: {
  redes: RedDeConexion[]
  ocupado: boolean
  conectando: Red | undefined
  onConectar: Asistente['empezar']
}) {
  return (
    <div className="flex flex-col gap-1">
      <ListaAgrupada etiqueta="Tus redes">
        {PLATAFORMAS.map((plataforma) => (
          <li key={plataforma}>
            <FilaDeRed
              plataforma={plataforma}
              red={redes.find((r) => r.plataforma === plataforma)}
              ocupado={ocupado}
              conectando={conectando === plataforma}
              onConectar={(previa) => onConectar({ plataforma, reconectarRedId: previa?.id })}
            />
          </li>
        ))}
      </ListaAgrupada>
      {!redes.some((r) => r.plataforma === 'instagram') && (
        <Boton
          variante="fantasma"
          className="-ml-4 self-start text-left whitespace-normal"
          disabled={ocupado}
          onClick={() => onConectar({ plataforma: 'instagram', loginMethod: 'facebook_login' })}
        >
          ¿Tu Instagram está vinculado a una página de Facebook?
        </Boton>
      )}
    </div>
  )
}
