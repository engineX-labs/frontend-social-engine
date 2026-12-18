import { validarCalendarioSearch, validarInformeSearch } from './search'

describe('validarCalendarioSearch · ocultar', () => {
  it('acepta publicada, idea y programada', () => {
    expect(
      validarCalendarioSearch({ ocultar: ['publicada', 'idea', 'programada'] }).ocultar,
    ).toEqual(['publicada', 'idea', 'programada'])
  })
  it('descarta lo desconocido y deja lo válido', () => {
    expect(validarCalendarioSearch({ ocultar: ['programada', 'otra', 3, null] }).ocultar).toEqual([
      'programada',
    ])
  })
  it('sin valores válidos no hay `ocultar`', () => {
    expect(validarCalendarioSearch({ ocultar: ['otra'] }).ocultar).toBeUndefined()
    expect(validarCalendarioSearch({ ocultar: 'idea' }).ocultar).toBeUndefined()
    expect(validarCalendarioSearch({}).ocultar).toBeUndefined()
  })
})

describe('validarCalendarioSearch · programarEn y vista', () => {
  it('programarEn acepta un día real y descarta el resto', () => {
    expect(validarCalendarioSearch({ programarEn: '2026-11-20' }).programarEn).toBe('2026-11-20')
    expect(validarCalendarioSearch({ programarEn: '2026-02-30' }).programarEn).toBeUndefined()
    expect(validarCalendarioSearch({ programarEn: 'mañana' }).programarEn).toBeUndefined()
    expect(validarCalendarioSearch({ programarEn: 20261120 }).programarEn).toBeUndefined()
  })

  it('vista solo acepta «semana»; sin eso es el mes', () => {
    expect(validarCalendarioSearch({ vista: 'semana' }).vista).toBe('semana')
    expect(validarCalendarioSearch({ vista: 'mes' }).vista).toBeUndefined()
    expect(validarCalendarioSearch({ vista: 3 }).vista).toBeUndefined()
    expect(validarCalendarioSearch({}).vista).toBeUndefined()
  })
})

describe('informe semanal en la URL', () => {
  it('?informe= solo acepta un lunes real', () => {
    expect(validarCalendarioSearch({ informe: '2026-11-23' }).informe).toBe('2026-11-23')
    expect(validarCalendarioSearch({ informe: '2026-11-24' }).informe).toBeUndefined()
    expect(validarCalendarioSearch({ informe: '2026-02-30' }).informe).toBeUndefined()
    expect(validarCalendarioSearch({ informe: 20261123 }).informe).toBeUndefined()
  })

  it('/informe?semana= solo acepta un lunes real', () => {
    expect(validarInformeSearch({ semana: '2026-11-23' })).toEqual({ semana: '2026-11-23' })
    expect(validarInformeSearch({ semana: '2026-11-25' })).toEqual({})
    expect(validarInformeSearch({})).toEqual({})
  })
})
