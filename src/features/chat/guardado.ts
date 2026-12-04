import type { MensajeChat } from './tipos'

/**
 * La conversación con Fidel se guarda en este navegador (`localStorage`), una por comercio, para que no se pierda
 * al recargar. No viaja al backend. Sin almacenamiento (modo privado, bloqueado) se comporta como antes: vive en
 * memoria.
 */
const PREFIJO = 'fidel:conversacion:'
const VERSION = 1
/** Tope de mensajes guardados: los más nuevos. */
export const MAX_MENSAJES_GUARDADOS = 50

export const claveDeConversacion = (comercioId: string) => `${PREFIJO}${comercioId}`

const ESTADOS = new Set(['listo', 'error', 'detenido'])

function valido(m: unknown): m is MensajeChat {
  if (typeof m !== 'object' || m === null) return false
  const x = m as Record<string, unknown>
  return (
    typeof x.id === 'string' &&
    (x.rol === 'usuario' || x.rol === 'fidel') &&
    typeof x.texto === 'string' &&
    typeof x.estado === 'string' &&
    ESTADOS.has(x.estado)
  )
}

export function cargarConversacion(clave: string | null): MensajeChat[] {
  if (!clave) return []
  try {
    const crudo = localStorage.getItem(clave)
    if (!crudo) return []
    const dato = JSON.parse(crudo) as { v?: number; mensajes?: unknown }
    if (dato.v !== VERSION || !Array.isArray(dato.mensajes)) return []
    return dato.mensajes.filter(valido).slice(-MAX_MENSAJES_GUARDADOS)
  } catch {
    return []
  }
}

/** Guarda solo lo ya cerrado: una respuesta a medias (`streaming`) no se guarda. */
export function guardarConversacion(clave: string | null, mensajes: MensajeChat[]): void {
  if (!clave) return
  try {
    const cerrados = mensajes.filter((m) => ESTADOS.has(m.estado)).slice(-MAX_MENSAJES_GUARDADOS)
    if (cerrados.length === 0) localStorage.removeItem(clave)
    else localStorage.setItem(clave, JSON.stringify({ v: VERSION, mensajes: cerrados }))
  } catch {
    // Sin almacenamiento o lleno: la conversación dura lo que la pestaña.
  }
}

export function borrarConversacion(clave: string | null): void {
  if (!clave) return
  try {
    localStorage.removeItem(clave)
  } catch {
    // nada que borrar
  }
}

/** Al cerrar sesión: que otra persona en el mismo navegador no vea conversaciones ajenas. */
export function borrarTodasLasConversaciones(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIJO)) localStorage.removeItem(k)
  } catch {
    // sin almacenamiento
  }
}
