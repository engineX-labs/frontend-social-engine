import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { Cuestionario } from './Cuestionario'

describe('Cuestionario: botones en el celular', () => {
  it('«Atrás» y «Siguiente» van juntos al final, después de la pregunta', async () => {
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <Cuestionario onTerminar={() => {}} />
      </QueryClientProvider>,
    )
    const primeraOpcion = await screen.findByRole('radio', { name: 'Gastronomía' })
    const siguiente = screen.getByRole('button', { name: 'Siguiente' })
    const atras = screen.getByRole('button', { name: 'Atrás' })

    // Solo los dos botones en su barra: nada entre ellos.
    expect([...siguiente.parentElement!.children]).toEqual([atras, siguiente])
    // Los botones van después de la pregunta.
    expect(
      primeraOpcion.compareDocumentPosition(atras) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
})
