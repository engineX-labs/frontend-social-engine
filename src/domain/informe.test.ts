import { mesDelEnlace, textoVeces } from './informe'

describe('informe', () => {
  it('escribe las veces con coma decimal', () => {
    expect(textoVeces(2)).toBe('2 veces lo habitual')
    expect(textoVeces(0.6)).toBe('0,6 veces lo habitual')
  })

  it('saca el mes del enlace al calendario', () => {
    expect(mesDelEnlace('/?item=abc&mes=2026-11')).toBe('2026-11')
    expect(mesDelEnlace('/?item=abc')).toBeUndefined()
    expect(mesDelEnlace('/?item=abc&mes=2026-13')).toBeUndefined()
  })
})
