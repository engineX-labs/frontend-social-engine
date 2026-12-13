import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Red } from '@/domain/types'
import { apiFetch } from './http'

/** Estado de la cuenta de un comercio (lo calcula el backend; el front solo lo lee). */
export type EstadoComercio = 'pending_approval' | 'ready_for_oauth' | 'completed'

/** Cada cuánto se vuelve a preguntar mientras la cuenta espera que la habilitemos. */
export const CADA_MS_PENDIENTE = 10_000

/** El cuestionario de contexto (`GET /api/contexto`); `/api/yo` lo adelanta para decidir la entrada. */
export type EstadoContexto = 'pendiente' | 'completo' | 'salteado'

/** La red de la que sale el usuario que se muestra (Instagram antes que TikTok). */
export interface RedPrincipal {
  plataforma: Red
  username: string
  perfilUrl: string | null
}

/** Cómo se ve el comercio en la app. */
export interface Marca {
  /** Ruta firmada de la foto de perfil (relativa al backend); `null` hasta que el sync la guarda. */
  fotoUrl: string | null
  /** Cambia cuando cambia la foto: sirve para saber si hay que volver a subirla a Clerk. */
  fotoVersion: string | null
  redPrincipal: RedPrincipal | null
}

export interface ComercioPropio {
  id: string
  nombre: string
  estado: EstadoComercio
  contexto: EstadoContexto
  marca: Marca
}

/** `GET /api/yo`: `comercio` es `null` para un usuario que todavía no hizo la bienvenida. */
export interface Yo {
  comercio: ComercioPropio | null
}

export type EstadoRed = 'conectada' | 'hay_que_reconectar'

export interface RedDeConexion {
  id: string
  plataforma: Red
  username: string
  estado: EstadoRed
  /** Todavía no terminó su primer sync: sus publicaciones pueden no estar en el calendario. */
  sincronizando: boolean
}

export interface RedesDeConexion {
  redes: RedDeConexion[]
  plataformasFaltantes: Red[]
}

export const yoQuery = () =>
  queryOptions({
    queryKey: ['yo'],
    queryFn: () => apiFetch<Yo>('/api/yo'),
    staleTime: 30_000,
  })

const esperaHabilitacion = (yo: Yo | undefined) => yo?.comercio?.estado === 'pending_approval'

/** Mientras la cuenta está pendiente pregunta sola, así el asistente se abre apenas la habilitamos. */
export const useYo = () =>
  useQuery({
    ...yoQuery(),
    refetchInterval: (q) => (esperaHabilitacion(q.state.data) ? CADA_MS_PENDIENTE : false),
    refetchOnWindowFocus: (q) => (esperaHabilitacion(q.state.data) ? 'always' : false),
  })

/** `POST /api/comercio`: idempotente (201 si lo crea, 200 si ya existía). */
export function useCrearComercio() {
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (nombre: string) =>
      apiFetch<ComercioPropio>('/api/comercio', { method: 'POST', json: { nombre } }),
    onSuccess: (comercio) => consultas.setQueryData<Yo>(yoQuery().queryKey, { comercio }),
  })
}

/** `PATCH /api/comercio`: cambia el nombre que se ve en la cabecera. */
export function useRenombrarComercio() {
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (nombre: string) =>
      apiFetch<ComercioPropio>('/api/comercio', { method: 'PATCH', json: { nombre } }),
    onSuccess: (comercio) => consultas.setQueryData<Yo>(yoQuery().queryKey, { comercio }),
  })
}

export const redesDeConexionQuery = () =>
  queryOptions({
    queryKey: ['conexion', 'redes'],
    queryFn: () => apiFetch<RedesDeConexion>('/api/conexion/redes'),
    staleTime: 0,
  })

export const useRedesDeConexion = (habilitada = true) =>
  useQuery({ ...redesDeConexionQuery(), enabled: habilitada })
