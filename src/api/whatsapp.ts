import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { whatsappHabilitado } from '@/app/whatsapp'
import type { ContactoWhatsapp } from '@/domain/whatsapp'
import { mensajeDeApi } from './errores'
import { ApiError, apiFetch, reintentarConsulta } from './http'

const CLAVE = ['whatsapp']

/** Con la bandera apagada no pregunta nada. */
export const useContactoWhatsapp = () =>
  useQuery({
    queryKey: CLAVE,
    queryFn: () => apiFetch<ContactoWhatsapp>('/api/whatsapp'),
    enabled: whatsappHabilitado(),
    retry: reintentarConsulta,
  })

/** Activa los avisos. Sin `telefono`, en el número ya guardado. Solo se llama con la casilla marcada. */
export function useActivarWhatsapp() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (telefono?: string) =>
      apiFetch<ContactoWhatsapp>('/api/whatsapp', {
        method: 'PUT',
        json: { ...(telefono ? { telefono } : {}), acepta: true },
      }),
    onSuccess: (contacto) => cliente.setQueryData(CLAVE, contacto),
  })
}

export function useApagarWhatsapp() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<void>('/api/whatsapp', { method: 'DELETE' }),
    onSuccess: () =>
      cliente.setQueryData<ContactoWhatsapp>(
        CLAVE,
        (c) => c && { ...c, acepta: false, baja: true },
      ),
  })
}

/** Los 422 traen un `detalle` pensado para mostrarse. */
export function mensajeDeWhatsapp(error: unknown): string {
  if (error instanceof ApiError && error.status === 422) return error.message
  return mensajeDeApi(error, 'No pudimos guardar el cambio. Probá de nuevo.')
}
