import { fireEvent, render } from '@testing-library/react'
import { PortadaPieza } from './PortadaPieza'

const foto = { url: 'https://mock.zernio.test/a.jpg', tipo: 'imagen' as const }
const video = { url: 'https://mock.zernio.test/a.mp4', tipo: 'video' as const }

describe('PortadaPieza', () => {
  it('usa la portada elegida', () => {
    const { container } = render(
      <PortadaPieza
        pieza={{
          formato: 'historia',
          portadaUrl: 'https://mock.zernio.test/p.jpg',
          medios: [video],
        }}
      />,
    )
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://mock.zernio.test/p.jpg')
  })

  it('sin portada usa la primera imagen', () => {
    const { container } = render(<PortadaPieza pieza={{ formato: 'historia', medios: [foto] }} />)
    expect(container.querySelector('img')).toHaveAttribute('src', foto.url)
  })

  it('un video sin portada muestra un fotograma del video', () => {
    const { container } = render(
      <PortadaPieza pieza={{ formato: 'historia', portadaUrl: null, medios: [video] }} />,
    )
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('video')?.getAttribute('src')).toContain(video.url)
  })

  it('sin nada que mostrar deja un ícono, no un hueco', () => {
    const { container } = render(
      <PortadaPieza pieza={{ formato: 'historia', portadaUrl: null, medios: [] }} />,
    )
    expect(container.querySelector('svg')).not.toBeNull()
  })

  it('si la imagen ya no carga muestra la plantilla de historia, y con otra URL vuelve a probar', () => {
    const pieza = { formato: 'historia' as const, portadaUrl: foto.url, medios: [foto] }
    const { container, rerender } = render(<PortadaPieza pieza={pieza} />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('[data-plantilla=historia]')).toHaveTextContent(
      'La imagen ya no está disponible',
    )
    rerender(<PortadaPieza pieza={{ ...pieza, portadaUrl: '/api/portadas/1?c=2' }} />)
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      expect.stringContaining('/api/portadas/1?c=2'),
    )
  })

  it('si el video ya no carga muestra la plantilla', () => {
    const { container } = render(<PortadaPieza pieza={{ formato: 'historia', medios: [video] }} />)
    fireEvent.error(container.querySelector('video')!)
    expect(container.querySelector('video')).toBeNull()
    expect(container.querySelector('[data-plantilla=historia]')).not.toBeNull()
  })

  it('un carrusel que ya no carga lleva la plantilla de su formato, no la de historia', () => {
    const { container } = render(<PortadaPieza pieza={{ formato: 'carrusel', medios: [foto] }} />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('[data-plantilla=carrusel]')).not.toBeNull()
    expect(container).not.toHaveTextContent('Historia')
  })
})
