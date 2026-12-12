import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { chatMock } from '@/mocks/handlers/chat'
import { server } from '@/mocks/server'
import { crearRouter } from '@/router'
import { streamChat } from './api'

const enc = new TextEncoder()
const evento = (carga: unknown) => enc.encode(`data: ${JSON.stringify(carga)}\n\n`)
const FIN = enc.encode('data: [DONE]\n\n')
const SSE = { 'Content-Type': 'text/event-stream' }

function responderCon(...trozos: Uint8Array[]) {
  server.use(
    http.post(
      '*/api/chat',
      () =>
        new HttpResponse(
          new ReadableStream({
            start(c) {
              trozos.forEach((t) => c.enqueue(t))
              c.close()
            },
          }),
          { headers: SSE },
        ),
    ),
  )
}

async function leer(alGenerarIdeas?: () => void) {
  const deltas: string[] = []
  for await (const d of streamChat(
    { mensajes: [{ rol: 'usuario', texto: 'hola' }] },
    undefined,
    alGenerarIdeas,
  ))
    deltas.push(d)
  return deltas
}

beforeEach(() => {
  chatMock.retardoMs = 0
})

describe('Fidel genera ideas desde el chat', () => {
  it('streamChat avisa una vez con `ideasGeneradas` y no lo mezcla con el texto', async () => {
    responderCon(
      evento({ delta: 'Listo, ' }),
      evento({ delta: 'armé tus ideas.' }),
      evento({ ideasGeneradas: true }),
      FIN,
    )
    const aviso = vi.fn()
    expect(await leer(aviso)).toEqual(['Listo, ', 'armé tus ideas.'])
    expect(aviso).toHaveBeenCalledTimes(1)
  })

  it('sin el evento no avisa, y un cliente que no lo escucha no se rompe', async () => {
    responderCon(evento({ delta: 'Tu mejor día es el viernes.' }), FIN)
    const aviso = vi.fn()
    expect(await leer(aviso)).toEqual(['Tu mejor día es el viernes.'])
    expect(aviso).not.toHaveBeenCalled()
    responderCon(evento({ ideasGeneradas: true }), evento({ delta: 'ok' }), FIN)
    expect(await leer()).toEqual(['ok'])
  })

  it('solo un `true` de verdad cuenta como aviso', async () => {
    responderCon(
      evento({ ideasGeneradas: 'true' }),
      evento({ ideasGeneradas: false }),
      evento({ delta: 'x' }),
      FIN,
    )
    const aviso = vi.fn()
    await leer(aviso)
    expect(aviso).not.toHaveBeenCalled()
  })

  it('al pedirle ideas a Fidel el calendario se vuelve a pedir; con una pregunta común, no', async () => {
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const invalidar = vi.spyOn(cliente, 'invalidateQueries')
    const router = crearRouter(createMemoryHistory({ initialEntries: ['/chat'] }))
    render(
      <QueryClientProvider client={cliente}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    const caja = await screen.findByRole('textbox', { name: 'Escribile a Fidel' })
    await userEvent.type(caja, '¿A qué hora me conviene publicar?{Enter}')
    expect(await screen.findByText(/De 18 a 22 h tu mediana/)).toBeInTheDocument()
    expect(invalidar).not.toHaveBeenCalledWith({ queryKey: ['calendario'] })

    await userEvent.type(caja, 'armame ideas para esta semana{Enter}')
    expect(await screen.findByText(/armé tus ideas de la semana/)).toBeInTheDocument()
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['calendario'] })
  })
})
