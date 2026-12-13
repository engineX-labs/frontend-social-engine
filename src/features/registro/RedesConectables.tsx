import type { RedDeConexion } from '@/api/registro'
import { EstadoError } from '@/components/estados'
import { Boton } from '@/components/ui/Boton'
import { Esqueleto } from '@/components/ui/Esqueleto'
import type { Red } from '@/domain/types'
import { FilaDeRed, ListaAgrupada } from './FilaDeRed'
import { PLATAFORMAS } from './plataformas'
import { ResultadoDeLaVuelta } from './ResultadoDeLaVuelta'
import type { Retorno } from './retorno'
import { SelectorDeCuenta } from './SelectorDeCuenta'
import { mensajeDe, type useAsistente } from './useAsistente'

/** Lo compartido por el asistente de la entrada y «Tus redes» del perfil. */

export type Asistente = ReturnType<typeof useAsistente>

/** El resultado del intento y, si el acceso alcanza varias cuentas, la elección. */
export function ComoTermino({
  asistente,
  retorno,
}: {
  asistente: Asistente
  retorno: Retorno | null
}) {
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
export function Redes({ asistente }: { asistente: Asistente }) {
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
