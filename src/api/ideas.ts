import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Idea } from '@/domain/types'
import { ApiError, apiFetch } from './http'

/** Pide las ideas de la semana. Tarda: el modelo escribe los copys. */
export function usePedirIdeas() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<Idea[]>('/api/ideas', { method: 'POST' }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['calendario'] }),
  })
}

/** Mensaje para la pantalla. 409, 422, 429 y 503 traen un `detalle` pensado para mostrarse. */
export function mensajeDePedirIdeas(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 404) return 'Las ideas todavía no están disponibles.'
    if ([409, 422, 429, 503].includes(error.status) && error.message) return error.message
  }
  return 'No pudimos armar las ideas. Probá de nuevo en un rato.'
}
