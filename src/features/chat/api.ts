import { cabecerasConAuth, errorDeRespuesta, urlApi } from '@/api/http'
import { leerEventosSse } from './sse'
import type { PeticionChat } from './tipos'

/** El stream falló a mitad de camino o el servidor mandó `event: error`. */
export class ChatStreamError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ChatStreamError'
  }
}

function mensajeDeError(datos: string): string {
  try {
    const v = JSON.parse(datos) as { detalle?: unknown; mensaje?: unknown }
    if (typeof v.detalle === 'string') return v.detalle
    if (typeof v.mensaje === 'string') return v.mensaje
  } catch {
    if (datos) return datos
  }
  return 'Fidel tuvo un problema.'
}

/**
 * `POST /api/chat` con respuesta `text/event-stream`. Emite cada `delta` de texto.
 * Si Fidel generó las ideas de la semana llega `data: {"ideasGeneradas": true}` y se llama `alGenerarIdeas`.
 * Termina con `data: [DONE]`; si el stream se corta antes, lanza `ChatStreamError`.
 * Cancelar con `signal` corta la conexión (lanza `AbortError`).
 */
export async function* streamChat(
  peticion: PeticionChat,
  signal?: AbortSignal,
  /** Fidel generó las ideas de la semana en esta respuesta: hay que refrescar el calendario. */
  alGenerarIdeas?: () => void,
): AsyncGenerator<string> {
  const url = urlApi('/api/chat')
  const res = await fetch(url, {
    method: 'POST',
    headers: await cabecerasConAuth({
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    }),
    body: JSON.stringify(peticion),
    signal,
  })
  if (!res.ok) throw await errorDeRespuesta(res)
  if (!res.body) throw new ChatStreamError('La respuesta no trae contenido.')

  for await (const ev of leerEventosSse(res.body)) {
    if (ev.evento === 'error') throw new ChatStreamError(mensajeDeError(ev.datos))
    if (ev.datos === '[DONE]') return
    let carga: { delta?: unknown; ideasGeneradas?: unknown }
    try {
      carga = JSON.parse(ev.datos) as { delta?: unknown; ideasGeneradas?: unknown }
    } catch {
      throw new ChatStreamError('Fidel mandó una respuesta ilegible.')
    }
    if (carga.ideasGeneradas === true) alGenerarIdeas?.()
    if (typeof carga.delta === 'string' && carga.delta) yield carga.delta
  }
  throw new ChatStreamError('Se cortó la conexión con Fidel.')
}
