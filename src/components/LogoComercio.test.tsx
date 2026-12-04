import { fireEvent, render, screen } from '@testing-library/react'
import { inicialesDe } from '@/domain/marca'
import { LogoComercio } from './LogoComercio'

describe('inicialesDe', () => {
  it.each([
    ['Rústico Oliva', 'RO'],
    ['  casa   álamo  del sur ', 'CÁ'],
    ['Oliva', 'O'],
    ['ñandú', 'Ñ'],
    ['', '?'],
    ['   ', '?'],
  ])('%j → %j', (nombre, esperadas) => expect(inicialesDe(nombre)).toBe(esperadas))
})

describe('LogoComercio', () => {
  it('sin foto muestra las iniciales, decorativas', () => {
    const { container } = render(<LogoComercio nombre="Rústico Oliva" fotoUrl={null} />)
    expect(screen.getByText('RO')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('img')).toBeNull()
  })

  it('con foto la muestra', () => {
    const { container } = render(
      <LogoComercio nombre="Rústico Oliva" fotoUrl="https://cdn.ejemplo.com/f.jpg" />,
    )
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://cdn.ejemplo.com/f.jpg')
    expect(screen.queryByText('RO')).toBeNull()
  })

  it('si la foto no carga vuelve a las iniciales, sin imagen rota, y reintenta con otra URL', () => {
    const { container, rerender } = render(
      <LogoComercio nombre="Rústico Oliva" fotoUrl="https://cdn.ejemplo.com/a.jpg" />,
    )
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('RO')).toBeInTheDocument()
    rerender(<LogoComercio nombre="Rústico Oliva" fotoUrl="https://cdn.ejemplo.com/b.jpg" />)
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://cdn.ejemplo.com/b.jpg')
  })
})
