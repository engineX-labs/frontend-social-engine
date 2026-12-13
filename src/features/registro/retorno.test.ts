import { leerRetorno, limpiarRetorno } from './retorno'

describe('retorno', () => {
  const ID = '3f2b8c1a-9d4e-4f6a-8b7c-2d1e0f9a8b7c'
  afterEach(() => window.history.replaceState(null, '', '/'))

  it('sin parámetros no hay vuelta', () => {
    expect(leerRetorno()).toBeNull()
  })

  it('lee el id del intento y limpiar lo saca de la URL', () => {
    window.history.replaceState(null, '', `/?conexion=${ID}&otro=1`)
    expect(leerRetorno()).toEqual({ conexionId: ID, error: null })
    limpiarRetorno()
    expect(window.location.search).toBe('?otro=1')
  })

  it('un error en la URL es una vuelta cancelada', () => {
    window.history.replaceState(null, '', '/?error=access_denied')
    expect(leerRetorno()).toEqual({ conexionId: null, error: 'cancelada' })
  })

  it('un id con forma inválida no se manda al backend', () => {
    window.history.replaceState(null, '', '/?conexion=../../yo')
    expect(leerRetorno()).toBeNull()
  })
})
