/**
 * Bandera de «Pedir ideas»: prendida por defecto; `VITE_IDEAS_HABILITADAS=false` esconde el botón. El backend
 * tiene la suya (`IDEAS_HABILITADAS`, también prendida): apagada, `POST /api/ideas` responde 404 y el front lo avisa.
 */
export function ideasHabilitadas(): boolean {
  return import.meta.env.VITE_IDEAS_HABILITADAS !== 'false'
}
