import type { ComercioPropio, EstadoComercio, Marca, RedDeConexion, Yo } from '@/api/registro'
import { NOMBRE_COMERCIO_MAX } from '@/domain/registro'
import { verContexto } from './contexto'
import type { Red } from '@/domain/types'

/**
 * El alta y la conexión de redes del backend, en memoria. Copia el contrato de
 * `plans/registro-abierto.md` (mismos estados, códigos y mensajes) para el demo y los tests.
 *
 * El `estado` del comercio se calcula como en el backend: sin aprobar → `pending_approval`; aprobado y sin
 * redes → `ready_for_oauth`; con alguna red → `completed` (también si una pide reconectar).
 */
export class ErrorRegistroMock extends Error {
  status: number
  cuerpo: { detalle: string }
  constructor(status: number, detalle: string) {
    super(detalle)
    this.status = status
    this.cuerpo = { detalle }
  }
}

export const PLATAFORMAS: readonly Red[] = ['instagram', 'tiktok']

export interface Intento {
  plataforma: Red
  reconectarRedId: string | null
  porFacebook: boolean
  estado: 'awaiting_authorization' | 'awaiting_selection' | 'connected'
}

interface Estado {
  comercio: { id: string; nombre: string } | null
  /** `true` cuando el equipo aprobó la cuenta. */
  aprobada: boolean
  redes: RedDeConexion[]
  intentos: Map<string, Intento>
}

const ID_COMERCIO = '5a1f6c3e-8d2b-4f0a-9c7e-1b2d3e4f5a6b'

/** Los cuatro puntos de partida de la pantalla de entrada (ver `VITE_MOCK_ESTADO`). */
export type PuntoDePartida = 'sin_comercio' | EstadoComercio

const REDES_DEMO: RedDeConexion[] = [
  {
    id: 'red-ig',
    plataforma: 'instagram',
    username: 'casaalamo',
    estado: 'conectada',
    sincronizando: false,
  },
]

function partida(punto: PuntoDePartida): Estado {
  const comercio = punto === 'sin_comercio' ? null : { id: ID_COMERCIO, nombre: 'Casa Álamo' }
  return {
    comercio,
    aprobada: punto === 'ready_for_oauth' || punto === 'completed',
    redes: punto === 'completed' ? structuredClone(REDES_DEMO) : [],
    intentos: new Map(),
  }
}

function puntoInicial(): PuntoDePartida {
  const valor = import.meta.env.VITE_MOCK_ESTADO as string | undefined
  return valor === 'sin_comercio' ||
    valor === 'pending_approval' ||
    valor === 'ready_for_oauth' ||
    valor === 'completed'
    ? valor
    : 'completed'
}

/**
 * El OAuth sale de la página y vuelve, así que lo hecho se guarda en `sessionStorage`: si el mock viviera solo
 * en memoria, al volver no conocería el intento. Se borra al cerrar la pestaña.
 */
const CLAVE_GUARDADO = 'mock-registro'

export function guardarRegistro() {
  const plano = { ...estado, intentos: [...estado.intentos] }
  sessionStorage.setItem(CLAVE_GUARDADO, JSON.stringify(plano))
}

function recuperar(): Estado | null {
  const guardado = sessionStorage.getItem(CLAVE_GUARDADO)
  if (!guardado) return null
  const plano = JSON.parse(guardado) as Omit<Estado, 'intentos'> & { intentos: [string, Intento][] }
  return { ...plano, intentos: new Map(plano.intentos) }
}

let estado = recuperar() ?? partida(puntoInicial())

function volverAEmpezar(punto: PuntoDePartida) {
  sessionStorage.removeItem(CLAVE_GUARDADO)
  estado = partida(punto)
}

/** Para los tests: deja el mock en uno de los cuatro estados de partida. */
export function fijarRegistro(punto: PuntoDePartida) {
  volverAEmpezar(punto)
}

/** Para los tests: el equipo aprueba la cuenta. */
export function aprobarCuenta() {
  estado.aprobada = true
  guardarRegistro()
}

export const estaAprobada = () => estado.aprobada
export const redesActuales = () => estado.redes
export const intentos = () => estado.intentos

export function reiniciarRegistro() {
  volverAEmpezar(puntoInicial())
}

export function estadoDelComercio(): EstadoComercio {
  if (!estado.aprobada) return 'pending_approval'
  // Como el backend: con alguna red (aunque pida reconectar) el onboarding está completo.
  return estado.redes.length > 0 ? 'completed' : 'ready_for_oauth'
}

/** Como el backend: el usuario sale de la primera red (Instagram antes que TikTok); el mock no trae foto. */
function marcaActual(): Marca {
  const principal = PLATAFORMAS.map((p) => estado.redes.find((r) => r.plataforma === p)).find(
    Boolean,
  )
  return {
    fotoUrl: null,
    fotoVersion: null,
    redPrincipal: principal
      ? {
          plataforma: principal.plataforma,
          username: principal.username,
          perfilUrl: `https://www.${principal.plataforma}.com/${principal.username}`,
        }
      : null,
  }
}

function comercioActual(): ComercioPropio | null {
  return (
    estado.comercio && {
      ...estado.comercio,
      estado: estadoDelComercio(),
      contexto: verContexto().estado,
      marca: marcaActual(),
    }
  )
}

export function yo(): Yo {
  return { comercio: comercioActual() }
}

export function crearComercio(cuerpo: { nombre?: unknown }): {
  comercio: ComercioPropio
  estado: 200 | 201
} {
  if (estado.comercio) return { comercio: comercioActual()!, estado: 200 }
  const nombre = nombreValido(cuerpo)
  estado.comercio = { id: ID_COMERCIO, nombre }
  return { comercio: comercioActual()!, estado: 201 }
}

function nombreValido(cuerpo: { nombre?: unknown }): string {
  const nombre = typeof cuerpo.nombre === 'string' ? cuerpo.nombre.trim() : ''
  if (nombre.length < 1 || nombre.length > NOMBRE_COMERCIO_MAX)
    throw new ErrorRegistroMock(
      422,
      `El nombre debe tener entre 1 y ${NOMBRE_COMERCIO_MAX} caracteres`,
    )
  return nombre
}

export function renombrarComercio(cuerpo: { nombre?: unknown }): ComercioPropio {
  if (!estado.comercio)
    throw new ErrorRegistroMock(403, 'Tu usuario todavía no tiene un comercio asignado')
  estado.comercio.nombre = nombreValido(cuerpo)
  return comercioActual()!
}

export function exigirComercio() {
  if (!estado.comercio)
    throw new ErrorRegistroMock(403, 'Tu usuario todavía no tiene un comercio asignado')
}

export function redesDeConexion() {
  exigirComercio()
  return {
    redes: estado.redes,
    plataformasFaltantes: PLATAFORMAS.filter((p) => !estado.redes.some((r) => r.plataforma === p)),
  }
}

/** Para los tests: una red que quedó con el permiso vencido. */
export function marcarParaReconectar(plataforma: Red) {
  const red = estado.redes.find((r) => r.plataforma === plataforma)
  if (red) red.estado = 'hay_que_reconectar'
}

/** Para los tests: todas las redes siguen (o dejan de seguir) trayendo sus primeras publicaciones. */
export function fijarSincronizando(valor: boolean) {
  for (const red of estado.redes) red.sincronizando = valor
}

export function agregarRedMock(red: RedDeConexion) {
  estado.redes.push(red)
}
