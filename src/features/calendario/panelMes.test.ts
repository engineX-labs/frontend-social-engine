import { describe, expect, it } from 'vitest'
import type { CalendarioMes, Programada } from '@/domain/types'
import { calendarioDelMes } from '@/mocks/datos'
import { fallosDelMes, ideasPorFecha, proximasProgramadas, ritmoDelMes } from './panelMes'

const pieza = (
  id: string,
  fecha: string,
  estado: Programada['estado'],
  error: string | null = null,
) =>
  ({
    tipo: 'programada',
    id,
    red: 'instagram',
    redId: 'r1',
    estado,
    formato: 'reel',
    texto: '',
    medios: [],
    fecha,
    error,
    urlPublicada: null,
    itemId: null,
  }) as unknown as Programada

function mes(programadas: Programada[]): CalendarioMes {
  return { ...calendarioDelMes('2026-11'), programadas }
}

describe('fallosDelMes', () => {
  it('trae las fallidas y las «no se publicó», no las confirmándose ni las programadas', () => {
    const datos = mes([
      pieza('a', '2026-11-20T15:00:00Z', 'fallida'),
      pieza('b', '2026-11-18T15:00:00Z', 'fallida', 'No se publicó'),
      pieza('c', '2026-11-19T15:00:00Z', 'fallida', 'estado_desconocido'),
      pieza('d', '2026-11-21T15:00:00Z', 'programada'),
    ])
    expect(fallosDelMes(datos).map((p) => p.id)).toEqual(['b', 'a'])
  })
})

describe('proximasProgramadas', () => {
  it('solo programadas desde hoy, la más cercana primero y con tope', () => {
    const datos = mes([
      pieza('pasada', '2026-11-05T15:00:00Z', 'programada'),
      pieza('c', '2026-11-25T15:00:00Z', 'programada'),
      pieza('a', '2026-11-16T15:00:00Z', 'programada'),
      pieza('b', '2026-11-16T22:00:00Z', 'programada'),
      pieza('borrador', '2026-11-17T15:00:00Z', 'borrador'),
      pieza('fallida', '2026-11-18T15:00:00Z', 'fallida'),
    ])
    expect(proximasProgramadas(datos, '2026-11-14', 3).map((p) => p.id)).toEqual(['a', 'b', 'c'])
    expect(proximasProgramadas(datos, '2026-11-14', 2).map((p) => p.id)).toEqual(['a', 'b'])
    expect(proximasProgramadas(datos, '2026-11-17', 5).map((p) => p.id)).toEqual(['c'])
  })

  it('el día de hoy cuenta aunque la hora ya pasó en el día', () => {
    const datos = mes([pieza('hoy', '2026-11-14T13:00:00Z', 'programada')])
    expect(proximasProgramadas(datos, '2026-11-14', 3)).toHaveLength(1)
  })
})

describe('ritmoDelMes', () => {
  it('cuenta publicadas, programadas e ideas, y reparte por semana sin contar ideas ni fallos', () => {
    const base = calendarioDelMes('2026-11')
    const datos: CalendarioMes = {
      ...base,
      programadas: [
        pieza('p1', '2026-11-18T15:00:00Z', 'programada'),
        pieza('f1', '2026-11-19T15:00:00Z', 'fallida'),
        pieza('b1', '2026-11-20T15:00:00Z', 'borrador'),
      ],
    }
    const r = ritmoDelMes(datos, '2026-11')
    expect(r.publicadas).toBe(base.publicadas.length)
    expect(r.programadas).toBe(1)
    expect(r.ideas).toBe(base.ideas.length)
    expect(r.confirmadas).toBe(base.publicadas.length + 1)
    // Una fila por semana de la grilla y todas las piezas confirmadas caen en alguna.
    expect(r.semanas.length).toBeGreaterThanOrEqual(5)
    expect(r.semanas.reduce((s, w) => s + w.cantidad, 0)).toBe(r.confirmadas)
    expect(r.semanas[0]!.desde <= '2026-11-01' && r.semanas[0]!.hasta >= '2026-11-01').toBe(true)
  })

  it('un mes vacío da todo en cero', () => {
    const r = ritmoDelMes(
      { ...calendarioDelMes('2026-11'), publicadas: [], ideas: [], programadas: [] },
      '2026-11',
    )
    expect(r.confirmadas).toBe(0)
    expect(r.semanas.every((s) => s.cantidad === 0)).toBe(true)
  })
})

describe('ideasPorFecha', () => {
  it('ordena sin tocar la lista original', () => {
    const { ideas } = calendarioDelMes('2026-11')
    const copia = [...ideas]
    const orden = ideasPorFecha(ideas)
    expect(orden.map((i) => Date.parse(i.fecha))).toEqual(
      [...orden.map((i) => Date.parse(i.fecha))].sort((a, b) => a - b),
    )
    expect(ideas).toEqual(copia)
  })
})
