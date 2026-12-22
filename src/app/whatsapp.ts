/**
 * Bandera de los avisos por WhatsApp: prendida por defecto; `VITE_WHATSAPP_HABILITADO=false` los esconde. El backend
 * tiene la suya (`WHATSAPP_HABILITADO`, también prendida): apagada, `GET /api/whatsapp` responde 404.
 */
export function whatsappHabilitado(): boolean {
  return import.meta.env.VITE_WHATSAPP_HABILITADO !== 'false'
}
