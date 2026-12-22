/**
 * Bandera de los avisos por WhatsApp: **apagada** por defecto. Se prende con `VITE_WHATSAPP_HABILITADO=true` recién
 * cuando el número propio ande: el de prueba de Meta solo llega a 5 teléfonos y la gente activaría un aviso que no le
 * llega. El backend tiene la suya (`WHATSAPP_HABILITADO`): apagada, `GET /api/whatsapp` responde 404.
 */
export function whatsappHabilitado(): boolean {
  return import.meta.env.VITE_WHATSAPP_HABILITADO === 'true'
}
