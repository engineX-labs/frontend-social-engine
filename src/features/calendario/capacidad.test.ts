import { describe, expect, it } from 'vitest'
import type { Programada } from '@/domain/types'
import { calendarioDelMes } from '@/mocks/datos'
import type { ItemCalendario } from './agrupar'
import { CHIPS_POR_DEFECTO, chipsQueEntran, conFallosPrimero } from './capacidad'

describe('chipsQueEntran', () => {
  it('sin medir usa el valor por defecto', () => {
    expect(chipsQueEntran(null, 7)).toBe(CHIPS_POR_DEFECTO)
  })

  it('si entran todas, devuelve al menos el total y no reserva el «+N más»', () => {
    expect(chipsQueEntran(200, 2)).toBeGreaterThanOrEqual(2)
    expect(chipsQueEntran(200, 3)).toBeGreaterThanOrEqual(3)
  })

  it('si no entran todas, deja lugar al «+N más»: entra uno menos que sin él', () => {
    const sinMas = chipsQueEntran(200, 1)
    expect(chipsQueEntran(200, 99)).toBeLessThanOrEqual(sinMas)
    expect(chipsQueEntran(200, 99)).toBeGreaterThanOrEqual(1)
  })

  it('crece con el alto de la fila', () => {
    const a = chipsQueEntran(130, 99)
    const b = chipsQueEntran(200, 99)
    const c = chipsQueEntran(320, 99)
    expect(a).toBeLessThanOrEqual(b)
    expect(b).toBeLessThanOrEqual(c)
    expect(c).toBeGreaterThan(a)
  })

  it('con una fila muy baja igual muestra uno', () => {
    expect(chipsQueEntran(40, 5)).toBe(1)
    expect(chipsQueEntran(0, 1)).toBe(1)
  })
})

describe('conFallosPrimero', () => {
  const pieza = (id: string, estado: Programada['estado'], error: string | null = null) =>
    ({
      tipo: 'programada',
      id,
      red: 'instagram',
      redId: 'r',
      estado,
      formato: 'reel',
      texto: '',
      medios: [],
      fecha: '2026-11-18T15:00:00Z',
      error,
      urlPublicada: null,
      itemId: null,
    }) as unknown as ItemCalendario

  it('sube los fallos (fallida y «no se publicó») sin tocar el orden del resto', () => {
    const [pub, idea] = [
      calendarioDelMes('2026-11').publicadas[0]!,
      calendarioDelMes('2026-11').ideas[0]!,
    ]
    const lista: ItemCalendario[] = [
      pub,
      pieza('prog', 'programada'),
      pieza('mal', 'fallida'),
      idea,
      pieza('no', 'fallida', 'No se publicó'),
      pieza('conf', 'fallida', 'estado_desconocido'),
    ]
    expect(conFallosPrimero(lista).map((i) => i.id)).toEqual([
      'mal',
      'no',
      pub.id,
      'prog',
      idea.id,
      'conf',
    ])
  })

  it('no modifica la lista original', () => {
    const lista = [pieza('a', 'programada'), pieza('b', 'fallida')]
    conFallosPrimero(lista)
    expect(lista.map((i) => i.id)).toEqual(['a', 'b'])
  })
})
