/**
 * Bandera del informe semanal: prendida por defecto; `VITE_INFORME_HABILITADO=false` esconde la sección. El backend
 * tiene la suya (`INFORME_HABILITADO`, también prendida): apagada, `GET /api/informe` responde 404.
 */
export function informeHabilitado(): boolean {
  return import.meta.env.VITE_INFORME_HABILITADO !== 'false'
}
