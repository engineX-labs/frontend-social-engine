/**
 * Bandera de «Pedir ideas». Con la bandera apagada no se ofrece el botón. El backend tiene la suya
 * (`IDEAS_HABILITADAS`): apagada, `POST /api/ideas` responde 404 y el front lo avisa sin romperse.
 */
export function ideasHabilitadas(): boolean {
  return import.meta.env.VITE_IDEAS_HABILITADAS === 'true'
}
