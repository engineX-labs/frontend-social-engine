import { fireEvent, render, screen } from '@testing-library/react'
import { Portada } from './Portada'

describe('Portada', () => {
  it('con una URL muestra la imagen', () => {
    const { container } = render(<Portada url="https://cdn.ejemplo.com/a.jpg" />)
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://cdn.ejemplo.com/a.jpg')
  })

  it('si la imagen no carga (URL de CDN vencida) muestra el marcador de sin portada', () => {
    const { container } = render(<Portada url="https://cdn.ejemplo.com/vencida.jpg" />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByLabelText('Sin portada')).toBeInTheDocument()
  })

  it('si la URL cambia después de fallar, vuelve a probar con la nueva', () => {
    const { container, rerender } = render(<Portada url="https://cdn.ejemplo.com/vencida.jpg" />)
    fireEvent.error(container.querySelector('img')!)
    rerender(<Portada url="https://cdn.ejemplo.com/nueva.jpg" />)
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      'https://cdn.ejemplo.com/nueva.jpg',
    )
  })

  it('sin URL en una idea muestra el marcador de Fidel, no el de sin portada', () => {
    render(<Portada url={null} idea />)
    expect(screen.queryByLabelText('Sin portada')).toBeNull()
  })

  it('una historia sin imagen se reconoce por su plantilla', () => {
    const { container } = render(<Portada url={null} formato="Historia" />)
    expect(container.querySelector('[data-plantilla=historia]')).toHaveTextContent('Historia')
    // Nunca hubo imagen: no se dice que se perdió.
    expect(container).not.toHaveTextContent('ya no está disponible')
  })
})
