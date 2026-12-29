import { fireEvent, render, screen } from '@testing-library/react'
import { ArchivoDePieza } from './ArchivoDePieza'

const medio = { url: 'https://media.zernio.test/temp/a.jpg', tipo: 'imagen' as const }
const props = { medio, etiqueta: 'Imagen 1 de 1', formato: 'historia' as const }

describe('ArchivoDePieza', () => {
  it('muestra el archivo mientras carga bien', () => {
    render(<ArchivoDePieza {...props} respaldo={null} />)
    expect(screen.getByAltText('Imagen 1 de 1')).toHaveAttribute('src', medio.url)
  })

  it('si el archivo ya no está usa la portada de respaldo y, si tampoco carga, la plantilla', () => {
    const { container } = render(<ArchivoDePieza {...props} respaldo="/api/portadas/1" />)
    fireEvent.error(container.querySelector('img')!)
    const respaldo = container.querySelector('img')!
    expect(respaldo).toHaveAttribute('src', expect.stringContaining('/api/portadas/1'))
    fireEvent.error(respaldo)
    expect(container.querySelector('[data-plantilla=historia]')).not.toBeNull()
  })

  it('no vuelve a probar el mismo archivo como respaldo', () => {
    const { container } = render(<ArchivoDePieza {...props} respaldo={medio.url} />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
  })
})
