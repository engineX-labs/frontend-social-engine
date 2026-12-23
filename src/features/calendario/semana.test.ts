import { describe, expect, it } from 'vitest'
import { desplazarSemana, diasDeSemana, mesesDeSemana, tituloDeSemana } from './semana'

describe('diasDeSemana', () => {
  it('va de lunes a domingo sea cual sea el día de partida', () => {
    const esperado = [
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]
    for (const dia of esperado) expect(diasDeSemana(dia)).toEqual(esperado)
  })

  it('cruza el fin de mes y de año', () => {
    expect(diasDeSemana('2026-12-03')[0]).toBe('2026-11-30')
    expect(diasDeSemana('2026-12-03')[6]).toBe('2026-12-06')
    expect(diasDeSemana('2027-01-01')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ])
  })

  it('un 29 de febrero bisiesto cae donde corresponde', () => {
    expect(diasDeSemana('2028-02-29')).toContain('2028-02-29')
    expect(diasDeSemana('2028-02-29')[0]).toBe('2028-02-28')
  })
})

describe('desplazarSemana', () => {
  it('suma y resta semanas, también entre meses y años', () => {
    expect(desplazarSemana('2026-12-06', 1)).toBe('2026-12-13')
    expect(desplazarSemana('2026-12-06', -1)).toBe('2026-11-29')
    expect(desplazarSemana('2026-12-28', 1)).toBe('2027-01-04')
    expect(desplazarSemana('2026-12-06', 0)).toBe('2026-12-06')
  })
})

describe('mesesDeSemana', () => {
  it('uno si la semana cabe en un mes, dos si cruza', () => {
    expect(mesesDeSemana(diasDeSemana('2026-12-10'))).toEqual(['2026-12'])
    expect(mesesDeSemana(diasDeSemana('2026-12-03'))).toEqual(['2026-11', '2026-12'])
  })
})

describe('tituloDeSemana', () => {
  it('dentro de un mes', () => {
    expect(tituloDeSemana(diasDeSemana('2026-12-10'))).toBe('7–13 de diciembre 2026')
  })
  it('cruzando de mes', () => {
    expect(tituloDeSemana(diasDeSemana('2026-12-03'))).toBe('30 nov – 6 dic 2026')
  })
  it('cruzando de año', () => {
    expect(tituloDeSemana(diasDeSemana('2027-01-01'))).toBe('28 dic 2026 – 3 ene 2027')
  })
  it('corto, para el celular: mes abreviado y el año una sola vez', () => {
    expect(tituloDeSemana(diasDeSemana('2026-12-10'), true)).toBe('7–13 dic 2026')
    expect(tituloDeSemana(diasDeSemana('2026-12-03'), true)).toBe('30 nov – 6 dic 2026')
    expect(tituloDeSemana(diasDeSemana('2027-01-01'), true)).toBe('28 dic – 3 ene 2027')
  })
  it('el año queda al final, para que la barra lo pinte aparte', () => {
    for (const dia of ['2026-12-10', '2026-12-03', '2027-01-01'])
      expect(tituloDeSemana(diasDeSemana(dia))).toMatch(/ \d{4}$/)
  })
})
