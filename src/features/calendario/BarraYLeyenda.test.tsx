import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BarraMes } from './BarraMes'
import { Leyenda } from './Leyenda'

describe('BarraMes', () => {
  it('muestra el mes con el año y navega a los meses vecinos', async () => {
    const onMes = vi.fn()
    render(<BarraMes mes="2026-12" onMes={onMes} onHoy={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Diciembre 2026' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Mes anterior, Noviembre 2026/ }))
    await userEvent.click(screen.getByRole('button', { name: /Mes siguiente, Enero 2027/ }))
    expect(onMes.mock.calls).toEqual([['2026-11'], ['2027-01']])
  })

  it('«Hoy» avisa y «Nueva publicación» solo existe si se le pasa onNueva', async () => {
    const onHoy = vi.fn()
    const { rerender } = render(<BarraMes mes="2026-12" onMes={() => {}} onHoy={onHoy} />)
    await userEvent.click(screen.getByRole('button', { name: 'Hoy' }))
    expect(onHoy).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: 'Nueva publicación' })).toBeNull()

    const onNueva = vi.fn()
    rerender(<BarraMes mes="2026-12" onMes={() => {}} onHoy={onHoy} onNueva={onNueva} />)
    await userEvent.click(screen.getByRole('button', { name: 'Nueva publicación' }))
    expect(onNueva).toHaveBeenCalledOnce()
  })

  it('ya no trae los filtros: viven en la leyenda', () => {
    render(<BarraMes mes="2026-12" onMes={() => {}} onHoy={() => {}} />)
    expect(screen.queryByRole('group', { name: 'Filtrar por tipo' })).toBeNull()
  })
})

describe('Leyenda', () => {
  const cuentas = { publicada: 5, programada: 8, idea: 4 }

  it('es el grupo de filtros, con el conteo de cada tipo', () => {
    render(<Leyenda ocultar={[]} cuentas={cuentas} conProgramadas onFiltro={() => {}} />)
    const grupo = screen.getByRole('group', { name: 'Filtrar por tipo' })
    const botones = within(grupo).getAllByRole('button')
    expect(botones.map((b) => b.textContent)).toEqual([
      'Publicadas5',
      'Programadas8',
      'Ideas de Fidel4',
    ])
    botones.forEach((b) => expect(b).toHaveAttribute('aria-pressed', 'true'))
  })

  it('marca como no presionado lo que está oculto y avisa el tipo al tocarlo', async () => {
    const onFiltro = vi.fn()
    render(<Leyenda ocultar={['idea']} cuentas={cuentas} conProgramadas onFiltro={onFiltro} />)
    const ideas = screen.getByRole('button', { name: /Ideas de Fidel/ })
    expect(ideas).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(ideas)
    await userEvent.click(screen.getByRole('button', { name: /Publicadas/ }))
    expect(onFiltro.mock.calls).toEqual([['idea'], ['publicada']])
  })

  it('sin publicar y programar no ofrece «Programadas»', () => {
    render(<Leyenda ocultar={[]} cuentas={cuentas} onFiltro={() => {}} />)
    expect(screen.queryByRole('button', { name: /Programadas/ })).toBeNull()
  })

  it('sin datos todavía no muestra conteos', () => {
    render(<Leyenda ocultar={[]} cuentas={null} conProgramadas onFiltro={() => {}} />)
    expect(screen.getByRole('button', { name: 'Publicadas' })).toBeInTheDocument()
  })
})
