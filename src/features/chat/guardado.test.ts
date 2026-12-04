import {
  borrarConversacion,
  borrarTodasLasConversaciones,
  cargarConversacion,
  claveDeConversacion,
  guardarConversacion,
  MAX_MENSAJES_GUARDADOS,
} from './guardado'
import type { MensajeChat } from './tipos'

const clave = claveDeConversacion('c1')
const msg = (n: number, extra: Partial<MensajeChat> = {}): MensajeChat => ({
  id: `m${n}`,
  rol: n % 2 ? 'usuario' : 'fidel',
  texto: `texto ${n}`,
  estado: 'listo',
  ...extra,
})

beforeEach(() => localStorage.clear())

describe('conversación guardada', () => {
  it('guarda y recupera lo ya cerrado', () => {
    guardarConversacion(clave, [msg(1), msg(2)])
    expect(cargarConversacion(clave).map((m) => m.texto)).toEqual(['texto 1', 'texto 2'])
  })

  it('no guarda una respuesta a medias', () => {
    guardarConversacion(clave, [msg(1), msg(2, { estado: 'streaming', texto: 'Tu mej' })])
    expect(cargarConversacion(clave).map((m) => m.id)).toEqual(['m1'])
  })

  it('conserva respuestas detenidas y con error (se puede reintentar)', () => {
    guardarConversacion(clave, [
      msg(1),
      msg(2, { estado: 'error', error: 'x' }),
      msg(3),
      msg(4, { estado: 'detenido' }),
    ])
    expect(cargarConversacion(clave).map((m) => m.estado)).toEqual([
      'listo',
      'error',
      'listo',
      'detenido',
    ])
  })

  it('guarda como mucho los últimos mensajes', () => {
    const muchos = Array.from({ length: MAX_MENSAJES_GUARDADOS + 10 }, (_, i) => msg(i + 1))
    guardarConversacion(clave, muchos)
    const vuelta = cargarConversacion(clave)
    expect(vuelta).toHaveLength(MAX_MENSAJES_GUARDADOS)
    expect(vuelta.at(-1)?.id).toBe(`m${MAX_MENSAJES_GUARDADOS + 10}`)
  })

  it('cada comercio tiene la suya', () => {
    guardarConversacion(claveDeConversacion('a'), [msg(1)])
    expect(cargarConversacion(claveDeConversacion('b'))).toEqual([])
  })

  it('un contenido roto, de otra versión o sin clave arranca vacío', () => {
    localStorage.setItem(clave, '{no es json')
    expect(cargarConversacion(clave)).toEqual([])
    localStorage.setItem(clave, JSON.stringify({ v: 99, mensajes: [msg(1)] }))
    expect(cargarConversacion(clave)).toEqual([])
    localStorage.setItem(clave, JSON.stringify({ v: 1, mensajes: [msg(1), { id: 5 }, null, 'x'] }))
    expect(cargarConversacion(clave).map((m) => m.id)).toEqual(['m1'])
    expect(cargarConversacion(null)).toEqual([])
  })

  it('sin mensajes borra lo guardado', () => {
    guardarConversacion(clave, [msg(1)])
    guardarConversacion(clave, [])
    expect(localStorage.getItem(clave)).toBeNull()
    guardarConversacion(clave, [msg(1)])
    borrarConversacion(clave)
    expect(localStorage.getItem(clave)).toBeNull()
  })

  it('al cerrar sesión se borran todas las conversaciones y nada más', () => {
    guardarConversacion(claveDeConversacion('a'), [msg(1)])
    guardarConversacion(claveDeConversacion('b'), [msg(1)])
    localStorage.setItem('fidel:ancho', '400')
    borrarTodasLasConversaciones()
    expect(localStorage.getItem(claveDeConversacion('a'))).toBeNull()
    expect(localStorage.getItem(claveDeConversacion('b'))).toBeNull()
    expect(localStorage.getItem('fidel:ancho')).toBe('400')
  })

  it('si el almacenamiento falla no rompe', () => {
    const roto = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    expect(cargarConversacion(clave)).toEqual([])
    roto.mockRestore()
    const lleno = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('lleno')
    })
    expect(() => guardarConversacion(clave, [msg(1)])).not.toThrow()
    lleno.mockRestore()
  })
})
