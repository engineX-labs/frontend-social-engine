import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { Red } from '@/domain/types'
import { apiFetch } from './http'
import { marcarEsperandoPrimerSync } from './primerSync'
import type { EstadoComercio, RedDeConexion } from './registro'

/** Estado de un intento de conexión. */
export type EstadoIntento =
  'awaiting_authorization' | 'awaiting_selection' | 'connected' | 'failed' | 'expired'

/** Solo Instagram: `facebook_login` es para las cuentas vinculadas a una página de Facebook. */
export type MetodoDeIngreso = 'instagram_login' | 'facebook_login'

/** Una cuenta elegible cuando el acceso alcanza varias. */
export interface Opcion {
  id: string
  nombre: string
  detalle: string | null
}

export interface EstadoOnboarding {
  estado: EstadoComercio
  profileId: string | null
  maxRedes: number
  redes: RedDeConexion[]
  plataformasFaltantes: Red[]
  /** Un intento sin resolver (por ejemplo, se cerró la pestaña al volver). */
  conexionPendiente: string | null
}

export interface PedidoConectar {
  plataforma: Red
  reconectarRedId?: string
  loginMethod?: MetodoDeIngreso
}

export interface ConexionIniciada {
  conexionId: string
  status: EstadoIntento
  authUrl: string | null
  opciones: Opcion[]
}

export interface ResultadoConexion {
  status: EstadoIntento
  nuevas: number
  redes: RedDeConexion[]
  opciones: Opcion[]
  /** Qué decirle a la persona cuando no quedó conectada, o entró solo una parte. */
  detalle: string | null
}

/** Lo que cambia en la app cuando un intento se resuelve. */
async function refrescar(consultas: QueryClient, resultado: ResultadoConexion) {
  if (resultado.nuevas > 0) marcarEsperandoPrimerSync() // el backend baja sus publicaciones en segundo plano
  // Se cancela antes: un pedido que ya está en vuelo trae lo de antes, y si todavía no hay datos
  // `invalidateQueries` lo reaprovecha en lugar de pedir de nuevo.
  await consultas.cancelQueries({ queryKey: ['conexion'] })
  void consultas.invalidateQueries({ queryKey: ['conexion'] })
  void consultas.invalidateQueries({ queryKey: ['yo'] })
}

/** `GET /api/onboarding/status`. */
export const useEstadoOnboarding = () =>
  useQuery({
    queryKey: ['conexion', 'onboarding'],
    queryFn: () => apiFetch<EstadoOnboarding>('/api/onboarding/status'),
    staleTime: 0,
  })

/** `POST /api/onboarding/connect`: la URL a la que hay que mandar al navegador. */
export const useConectar = () =>
  useMutation({
    mutationFn: (pedido: PedidoConectar) =>
      apiFetch<ConexionIniciada>('/api/onboarding/connect', { method: 'POST', json: pedido }),
  })

/**
 * `GET /api/onboarding/callback`: resuelve un intento. Es una consulta (y no una mutación) para que se haga
 * una sola vez aunque el componente se monte dos; su clave queda fuera de `conexion` para no repetirse.
 */
export function useVueltaDelOAuth(conexionId: string | null) {
  const consultas = useQueryClient()
  return useQuery({
    queryKey: ['vuelta-oauth', conexionId],
    queryFn: async () => {
      const resultado = await apiFetch<ResultadoConexion>('/api/onboarding/callback', {
        params: { conexion: conexionId! },
      })
      await refrescar(consultas, resultado)
      return resultado
    },
    enabled: conexionId !== null,
    staleTime: Infinity,
    retry: false,
  })
}

/** `POST /api/onboarding/complete-selection`. */
export function useCompletarSeleccion() {
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (pedido: { conexionId: string; optionIds: string[] }) =>
      apiFetch<ResultadoConexion>('/api/onboarding/complete-selection', {
        method: 'POST',
        json: pedido,
      }),
    onSuccess: (resultado) => refrescar(consultas, resultado),
  })
}
