import { armarTelefono, telefonoLegible, terminacion } from './whatsapp'

describe('armarTelefono', () => {
  it.each([
    '351 555 1234',
    '3515551234',
    '0351 555-1234',
    '(0351) 555-1234',
    '9 351 555 1234',
    '+54 9 351 555-1234',
    '+54 351 555 1234',
    '5493515551234',
  ])('%s queda con 549 adelante', (texto) => {
    expect(armarTelefono(texto)).toEqual({ telefono: '5493515551234' })
  })

  it('sirve para códigos de área de 2 y 4 dígitos', () => {
    expect(armarTelefono('11 5555 1234')).toEqual({ telefono: '5491155551234' })
    expect(armarTelefono('3548 55 1234')).toEqual({ telefono: '5493548551234' })
  })

  it.each(['351 15 555 1234', '0351 15 5551234', '11 15 5555 1234', '15 5555 1234'])(
    '%s: con el 15 no adivina, avisa',
    (texto) => {
      expect(armarTelefono(texto)).toEqual({
        error: 'Escribilo con el código de área y sin el 15',
      })
    },
  )

  it('un número con 15 en el medio, sin prefijo de más, es válido', () => {
    expect(armarTelefono('351 155 1234')).toEqual({ telefono: '5493511551234' })
  })

  it.each(['', '555 1234', '351 555 12345', '351 555 123'])('«%s» está incompleto', (texto) => {
    expect(armarTelefono(texto)).toHaveProperty('error')
  })

  it('con letras pide solo números', () => {
    expect(armarTelefono('351 555 123a')).toEqual({ error: 'Escribí solo números' })
  })

  it('uno de otro país va tal cual', () => {
    expect(armarTelefono('+598 99 123 456')).toEqual({ telefono: '59899123456' })
    expect(armarTelefono('+598 99')).toHaveProperty('error')
  })
})

it('telefonoLegible lo muestra completo', () => {
  expect(telefonoLegible('5493515551234')).toBe('+54 9 351555 1234')
  expect(telefonoLegible('59899123456')).toBe('+5989912 3456')
})

it('terminacion saca los puntos', () => {
  expect(terminacion('…1234')).toBe('1234')
})
