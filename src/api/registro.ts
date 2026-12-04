import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Red } from '@/domain/types'
import { apiFetch } from './http'
import { marcarEsperandoPrimerSync } from './primerSync'

/** Estado de la cuenta de un comercio (lo calcula el backend; el front solo lo lee). */
export type EstadoComercio = 'en_preparacion' | 'sin_redes' | 'activo'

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

export interface ResultadoSincronizar {
  nuevas: number
  redes: RedDeConexion[]
}

export interface ResultadoCuenta {
  estado: EstadoComercio
  redes: RedDeConexion[]
}

export const yoQuery = () =>
  queryOptions({
    queryKey: ['yo'],
    queryFn: () => apiFetch<Yo>('/api/yo'),
    staleTime: 30_000,
  })

export const useYo = () => useQuery(yoQuery())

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

/** `POST /api/conexion/redes/{plataforma}`: la URL de Zernio a la que hay que mandar al navegador. */
export function useIniciarConexion() {
  return useMutation({
    mutationFn: ({ plataforma, reconectarRedId }: { plataforma: Red; reconectarRedId?: string }) =>
      apiFetch<{ authUrl: string }>(`/api/conexion/redes/${plataforma}`, {
        method: 'POST',
        json: { reconectarRedId: reconectarRedId ?? null },
      }),
  })
}

/** `POST /api/conexion/redes/sincronizar`: al volver del OAuth. Refresca las redes y el estado. */
export function useSincronizarRedes() {
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<ResultadoSincronizar>('/api/conexion/redes/sincronizar', { method: 'POST' }),
    onSuccess: (r) => {
      if (r.nuevas > 0) marcarEsperandoPrimerSync() // el backend baja sus publicaciones en segundo plano
      void consultas.invalidateQueries({ queryKey: ['conexion'] })
      void consultas.invalidateQueries({ queryKey: ['yo'] })
    },
  })
}

/**
 * `POST /api/conexion/cuenta` (alta de prueba, decisión 0007): la key de Zernio del comercio. Valida, guarda
 * cifrada y registra las redes. La key nunca se guarda en el front: solo viaja en este pedido.
 */
export function useCargarCuenta() {
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (apiKey: string) =>
      apiFetch<ResultadoCuenta>('/api/conexion/cuenta', { method: 'POST', json: { apiKey } }),
    onSuccess: (r) => {
      if (r.redes.length > 0) marcarEsperandoPrimerSync() // el backend baja sus publicaciones en segundo plano
      void consultas.invalidateQueries({ queryKey: ['conexion'] })
      void consultas.invalidateQueries({ queryKey: ['yo'] })
    },
  })
}
