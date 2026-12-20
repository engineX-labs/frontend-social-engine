import { mesDelEnlace, textoVeces, veredicto } from './informe'

describe('informe', () => {
  it('escribe las veces con coma decimal', () => {
    expect(textoVeces(2)).toBe('2 veces lo habitual')
    expect(textoVeces(0.6)).toBe('0,6 veces lo habitual')
    expect(textoVeces(1)).toBe('1 vez lo habitual')
  })

  it('el veredicto usa los mismos cortes que cada publicación (1,1 y 0,9)', () => {
    expect(veredicto(1.1)).toBe('buena')
    expect(veredicto(2.4)).toBe('buena')
    expect(veredicto(1)).toBe('normal')
    expect(veredicto(0.9)).toBe('floja')
    expect(veredicto(0.8)).toBe('floja')
  })

  it('saca el mes del enlace al calendario', () => {
    expect(mesDelEnlace('/?item=abc&mes=2026-11')).toBe('2026-11')
    expect(mesDelEnlace('/?item=abc')).toBeUndefined()
    expect(mesDelEnlace('/?item=abc&mes=2026-13')).toBeUndefined()
  })
})
