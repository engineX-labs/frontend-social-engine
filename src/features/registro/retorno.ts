/**
 * La vuelta del OAuth: el backend pone el id del intento en la URL de regreso (`/?conexion=<uuid>`), así que
 * no hace falta guardar nada en el navegador. Con ese id se le pregunta al backend cómo terminó.
 *
 * SIN VERIFICAR: qué parámetros agrega la red a la vuelta (hoy solo se reconoce `error`).
 */
const ID_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PARAMETROS_DE_ERROR = ['error', 'error_description']
const PARAMETROS = ['conexion', ...PARAMETROS_DE_ERROR]

export interface Retorno {
  conexionId: string | null
  /** Lo que informó el proveedor si el usuario canceló o falló el permiso. */
  error: string | null
}

/** No modifica nada: se puede llamar más de una vez (StrictMode). Ver `limpiarRetorno`. */
export function leerRetorno(): Retorno | null {
  const parametros = new URLSearchParams(window.location.search)
  const id = parametros.get('conexion')
  const conexionId = id && ID_VALIDO.test(id) ? id : null
  const error = PARAMETROS_DE_ERROR.some((p) => parametros.get(p)) ? 'cancelada' : null
  return conexionId || error ? { conexionId, error } : null
}

/** Deja la URL limpia, para que recargar la página no repita el aviso. */
export function limpiarRetorno() {
  const url = new URL(window.location.href)
  if (!PARAMETROS.some((p) => url.searchParams.has(p))) return
  for (const p of PARAMETROS) url.searchParams.delete(p)
  window.history.replaceState(window.history.state, '', url)
}
