import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Informe } from '@/domain/informe'
import { ApiError, apiFetch } from './http'

/** Sin `semana`, el último informe. */
export const informeQuery = (semana?: string) =>
  queryOptions({
    queryKey: ['informe', semana ?? 'ultimo'],
    queryFn: () => apiFetch<Informe>('/api/informe', { params: semana ? { semana } : {} }),
    // Un 404 es «todavía no hay informe»: reintentar no lo cambia.
    retry: (intentos, error) =>
      !(error instanceof ApiError && [401, 403, 404].includes(error.status)) && intentos < 2,
    staleTime: 5 * 60_000,
  })

export const useInforme = (semana?: string) => useQuery(informeQuery(semana))

/** Vuelve a generar un informe que quedó en error. Tarda: el modelo escribe los textos. */
export function useReintentarInforme(semana: string) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<Informe>('/api/informe/reintentar', { method: 'POST', params: { semana } }),
    onSuccess: (informe) => {
      cliente.setQueryData(['informe', semana], informe)
      void cliente.invalidateQueries({ queryKey: ['informe', 'ultimo'] })
    },
  })
}

export function esSinInforme(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

/** El 429 (límite de reintentos) trae un `detalle` pensado para mostrarse. */
export function mensajeDeReintentar(error: unknown): string {
  if (error instanceof ApiError && error.status === 429 && error.message) return error.message
  return 'No pudimos volver a armar el informe. Probá de nuevo en unos minutos.'
}
