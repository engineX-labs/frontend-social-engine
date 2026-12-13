import type { RedDeConexion } from '@/api/registro'
import { EstadoError } from '@/components/estados'
import { Boton } from '@/components/ui/Boton'
import { Esqueleto } from '@/components/ui/Esqueleto'
import type { Red } from '@/domain/types'
import { FilaDeRed } from './FilaDeRed'
import { ResultadoDeLaVuelta } from './ResultadoDeLaVuelta'
import type { Retorno } from './retorno'
import { SelectorDeCuenta } from './SelectorDeCuenta'
import { mensajeDe, useAsistente } from './useAsistente'

const PLATAFORMAS: readonly Red[] = ['instagram', 'tiktok']

/**
 * El asistente «Conectá tus redes»: conecta Instagram y TikTok y reconecta las que hay que volver a
 * autorizar. Con `retorno` se está volviendo del OAuth y muestra cómo terminó.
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

  return (
    <section aria-labelledby="titulo-redes" className="flex w-full flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h1 id="titulo-redes" className="m-0 text-2xl font-extrabold tracking-tight">
          Conectá tus redes
        </h1>
        <p className="m-0 text-sm text-muted">
          Te llevamos a la página de la red para que des el permiso y volvés acá. Después vas a ver
          tu calendario.
        </p>
      </header>

      <ComoTermino asistente={asistente} retorno={retorno} />
      <Redes asistente={asistente} />

      {onContinuar && lista.some((r) => r.estado === 'conectada') && (
        <Boton variante="primario" onClick={onContinuar} className="self-start">
          Ir al calendario
        </Boton>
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
      {resultado?.status === 'awaiting_selection' && (
        <SelectorDeCuenta
          opciones={resultado.opciones}
          ocupado={completar.isPending}
          onElegir={asistente.elegir}
        />
      )}
      {completar.isError && (
        <p role="alert" className="m-0 text-sm text-danger">
          {mensajeDe(completar.error, 'No pudimos conectar esa cuenta. Probá de nuevo.')}
        </p>
      )}
    </>
  )
}

/** Instagram y TikTok con su botón, y el error al abrir la conexión. */
function Redes({ asistente }: { asistente: Asistente }) {
  const { estado, conectar } = asistente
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
        ocupado={asistente.ocupado}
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
  onConectar,
}: {
  redes: RedDeConexion[]
  ocupado: boolean
  onConectar: Asistente['empezar']
}) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {PLATAFORMAS.map((plataforma) => {
        const red = redes.find((r) => r.plataforma === plataforma)
        return (
          <li key={plataforma} className="flex flex-col gap-1">
            <FilaDeRed
              plataforma={plataforma}
              red={red}
              ocupado={ocupado}
              conectando={false}
              onConectar={(previa) => onConectar({ plataforma, reconectarRedId: previa?.id })}
            />
            {plataforma === 'instagram' && !red && (
              <Boton
                variante="fantasma"
                tamano="sm"
                className="self-start"
                disabled={ocupado}
                onClick={() => onConectar({ plataforma, loginMethod: 'facebook_login' })}
              >
                Mi Instagram está vinculado a una página de Facebook
              </Boton>
            )}
          </li>
        )
      })}
    </ul>
  )
}
