import type { ModoMocks } from '@/api/http'
import { calendarioHandlers } from './calendario'
import { chatHandlers } from './chat'
import { contextoHandlers } from './contexto'
import { feedHandlers } from './feed'
import { ideasHandlers } from './ideas'
import { informeHandlers } from './informe'
import { publicacionHandlers } from './publicacion'
import { registroHandlers } from './registro'
import { whatsappHandlers } from './whatsapp'

export const handlers = [
  ...calendarioHandlers,
  ...feedHandlers,
  ...ideasHandlers,
  ...informeHandlers,
  ...publicacionHandlers,
  ...registroHandlers,
  ...contextoHandlers,
  ...whatsappHandlers,
  ...chatHandlers,
]

/** Los handlers que corresponden al modo de mocks (ver `MODO_MOCKS` en `api/http.ts`). */
export function handlersPara(modo: ModoMocks) {
  if (modo === 'todo') return handlers
  if (modo === 'chat') return chatHandlers
  return []
}
