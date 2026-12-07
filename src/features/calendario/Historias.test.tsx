import { render, screen } from '@testing-library/react'
import type { CalendarioMes, Historia, Publicada } from '@/domain/types'
import { aUtcDesdeBA } from '@/lib/fecha'
import { agruparPorDia, formatoDe, resumenDia } from './agrupar'
import { ChipHistoria, TarjetaHistoria } from './Historias'

const historia = (extra: Partial<Historia> = {}): Historia => ({
  tipo: 'historia',
  id: 'h1',
  red: 'instagram',
  fecha: aUtcDesdeBA(2026, 11, 5, 15),
  portadaUrl: null,
  url: 'https://www.instagram.com/stories/demo/1',
  ...extra,
})
const publicada: Publicada = {
  tipo: 'publicada',
  id: 'p1',
  red: 'instagram',
  fecha: aUtcDesdeBA(2026, 11, 5, 9),
  formato: 'Foto',
  copy: '',
  portadaUrl: null,
  alcance: 1,
  interacciones: 1,
  analisis: '',
}
const datos = (historias: Historia[]) =>
  ({ mes: '2026-11', publicadas: [publicada], historias, ideas: [] }) as unknown as CalendarioMes

describe('historias en el calendario', () => {
  it('caen en su día, ordenadas por hora, y no cuentan como publicadas', () => {
    const delDia = agruparPorDia(datos([historia()]), []).get('2026-11-05')!
    expect(delDia.map((i) => i.id)).toEqual(['p1', 'h1'])
    expect(resumenDia(delDia)).toBe('1 publicada y 1 historia')
    expect(formatoDe(delDia[1]!)).toBe('Historia')
  })

  it('se ocultan junto con las publicadas', () => {
    expect(agruparPorDia(datos([historia()]), ['publicada']).size).toBe(0)
  })

  it('sin el campo `historias` (backend viejo) el calendario sigue igual', () => {
    const sin = { mes: '2026-11', publicadas: [publicada], ideas: [] } as unknown as CalendarioMes
    expect([...agruparPorDia(sin, []).values()].flat().map((i) => i.id)).toEqual(['p1'])
  })

  it('la marca con enlace abre Instagram en otra pestaña', () => {
    render(<ChipHistoria historia={historia()} retraso={0} />)
    const enlace = screen.getByRole('link', { name: /Historia en Instagram/ })
    expect(enlace).toHaveAttribute('href', 'https://www.instagram.com/stories/demo/1')
    expect(enlace).toHaveAttribute('target', '_blank')
    expect(enlace).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('sin enlace es solo una marca, y la tarjeta no promete métricas', () => {
    render(<TarjetaHistoria historia={historia({ url: null })} />)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByRole('group', { name: /Historia en Instagram/ })).toBeInTheDocument()
    expect(screen.getByText(/no tiene métricas/)).toBeInTheDocument()
  })
})
