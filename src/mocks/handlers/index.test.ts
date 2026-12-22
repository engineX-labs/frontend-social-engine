import { calendarioHandlers } from './calendario'
import { chatHandlers } from './chat'
import { contextoHandlers } from './contexto'
import { feedHandlers } from './feed'
import { ideasHandlers } from './ideas'
import { informeHandlers } from './informe'
import { publicacionHandlers } from './publicacion'
import { registroHandlers } from './registro'
import { whatsappHandlers } from './whatsapp'
import { handlersPara } from './index'

describe('handlersPara', () => {
  it('"todo" simula calendario, feed, ideas, informe, publicar, alta, contexto, whatsapp y chat (demo y tests)', () => {
    expect(handlersPara('todo')).toEqual([
      ...calendarioHandlers,
      ...feedHandlers,
      ...ideasHandlers,
      ...informeHandlers,
      ...publicacionHandlers,
      ...registroHandlers,
      ...contextoHandlers,
      ...whatsappHandlers,
      ...chatHandlers,
    ])
  })

  it('"chat" simula solo el chat: el calendario va al backend real', () => {
    expect(handlersPara('chat')).toEqual(chatHandlers)
  })

  it('"ninguno" no simula nada', () => {
    expect(handlersPara('ninguno')).toEqual([])
  })
})
