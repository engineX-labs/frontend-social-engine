import type {
  ConexionIniciada,
  EstadoOnboarding,
  Opcion,
  PedidoConectar,
  ResultadoConexion,
} from '@/api/onboarding'
import {
  ErrorRegistroMock,
  PLATAFORMAS,
  agregarRedMock,
  estaAprobada,
  estadoDelComercio,
  exigirComercio,
  guardarRegistro,
  intentos,
  redesActuales,
  redesDeConexion,
  type Intento,
} from './registro'

/** El onboarding de redes del backend, en memoria: mismos estados, códigos y mensajes. */
const MAX_REDES = 2
const CUPO = 'Alcanzaste el límite de cuentas conectadas de tu plan'
const PENDIENTE = 'Tu cuenta todavía está pendiente de habilitación'
const NO_ENCONTRADO = 'No encontrado'

const OPCIONES: Opcion[] = [
  { id: 'pagina-1', nombre: 'Casa Álamo', detalle: '@casaalamo.demo' },
  { id: 'pagina-2', nombre: 'Casa Álamo Tienda', detalle: '@alamotienda.demo' },
]

export function estadoOnboarding(): EstadoOnboarding {
  const { redes, plataformasFaltantes } = redesDeConexion()
  const abierto = [...intentos()].reverse().find(([, i]) => i.estado !== 'connected')
  return {
    estado: estadoDelComercio(),
    profileId: estaAprobada() ? 'perfil-demo' : null,
    maxRedes: MAX_REDES,
    redes,
    plataformasFaltantes,
    conexionPendiente: abierto?.[0] ?? null,
  }
}

/** La «red social» del mock vuelve directo a la app, con el id del intento, como la real. */
export function conectar(pedido: PedidoConectar): ConexionIniciada {
  exigirComercio()
  if (!estaAprobada()) throw new ErrorRegistroMock(409, PENDIENTE)
  if (!PLATAFORMAS.includes(pedido.plataforma))
    throw new ErrorRegistroMock(400, 'Plataforma no soportada')
  const reconectar = pedido.reconectarRedId ?? null
  if (reconectar && !redesActuales().some((r) => r.id === reconectar))
    throw new ErrorRegistroMock(404, NO_ENCONTRADO)
  if (!reconectar && redesActuales().length >= MAX_REDES) throw new ErrorRegistroMock(403, CUPO)
  const conexionId = crypto.randomUUID()
  intentos().set(conexionId, {
    plataforma: pedido.plataforma,
    reconectarRedId: reconectar,
    porFacebook: pedido.loginMethod === 'facebook_login',
    estado: 'awaiting_authorization',
  })
  guardarRegistro()
  return {
    conexionId,
    status: 'awaiting_authorization',
    authUrl: `${window.location.origin}/?conexion=${conexionId}`,
    opciones: [],
  }
}

function buscar(conexionId: string): Intento {
  exigirComercio()
  const intento = intentos().get(conexionId)
  if (!intento) throw new ErrorRegistroMock(404, NO_ENCONTRADO)
  return intento
}

function resultado(intento: Intento, nuevas = 0): ResultadoConexion {
  return {
    status: intento.estado,
    nuevas,
    redes: redesActuales(),
    opciones: intento.estado === 'awaiting_selection' ? OPCIONES : [],
    detalle: null,
  }
}

/** Deja la red conectada y devuelve cuántas son nuevas. */
function registrar(intento: Intento, username: string): number {
  intento.estado = 'connected'
  const nuevas = sumarRed(intento, username)
  guardarRegistro()
  return nuevas
}

function sumarRed(intento: Intento, username: string): number {
  const previa = redesActuales().find(
    (r) => r.id === intento.reconectarRedId || r.plataforma === intento.plataforma,
  )
  if (previa) {
    previa.estado = 'conectada'
    return 0
  }
  agregarRedMock({
    id: `red-${intento.plataforma}`,
    plataforma: intento.plataforma,
    username,
    estado: 'conectada',
    sincronizando: false,
  })
  return 1
}

export function volverDelOAuth(conexionId: string): ResultadoConexion {
  const intento = buscar(conexionId)
  if (intento.estado !== 'awaiting_authorization') return resultado(intento)
  if (intento.porFacebook) {
    intento.estado = 'awaiting_selection'
    guardarRegistro()
    return resultado(intento)
  }
  const nuevas = registrar(intento, `${intento.plataforma}.demo`)
  return resultado(intento, nuevas)
}

export function completarSeleccion(cuerpo: {
  conexionId: string
  optionIds: string[]
}): ResultadoConexion {
  const intento = buscar(cuerpo.conexionId)
  if (intento.estado !== 'awaiting_selection')
    throw new ErrorRegistroMock(409, 'Esa conexión ya no espera una elección')
  const elegida = OPCIONES.find((o) => cuerpo.optionIds.includes(o.id))
  if (!elegida) throw new ErrorRegistroMock(400, 'Esa opción no está disponible')
  const nuevas = registrar(intento, elegida.detalle!.slice(1))
  return resultado(intento, nuevas)
}
