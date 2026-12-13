import { render, screen, within } from '@testing-library/react'
import { PantallaEntrada } from './PantallaEntrada'

describe('PantallaEntrada', () => {
  it('muestra el paso cuando lo recibe', () => {
    render(
      <PantallaEntrada paso={2}>
        <p>contenido</p>
      </PantallaEntrada>,
    )
    expect(screen.getByText('Paso 2 de 3')).toBeVisible()
  })

  it('sin paso no muestra ninguno', () => {
    render(
      <PantallaEntrada>
        <p>contenido</p>
      </PantallaEntrada>,
    )
    expect(screen.queryByText(/Paso \d de 3/)).toBeNull()
  })

  it('ofrece «Salir» arriba, antes del contenido', () => {
    render(
      <PantallaEntrada>
        <p>contenido</p>
      </PantallaEntrada>,
    )
    expect(within(screen.getByRole('banner')).getByRole('button', { name: 'Salir' })).toBeVisible()
    expect(within(screen.getByRole('main')).getByText('contenido')).toBeVisible()
  })
})
