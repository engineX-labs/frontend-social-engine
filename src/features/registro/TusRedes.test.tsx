import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { irA } from '@/lib/navegar'
import { marcarParaReconectar } from '@/mocks/registro'
import { server } from '@/mocks/server'
import { crearRouter } from '@/router'

vi.mock('@/lib/navegar', () => ({ irA: vi.fn() }))

function montarPerfil() {
  const router = crearRouter(createMemoryHistory({ initialEntries: ['/perfil'] }))
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

function espiarConexion() {
  const pedidos: unknown[] = []
  server.use(
    http.post('*/api/onboarding/connect', async ({ request }) => {
      pedidos.push(await request.json())
      return HttpResponse.json({
        conexionId: '22222222-2222-2222-2222-222222222222',
        status: 'awaiting_authorization',
        authUrl: 'https://auth.test/red',
        opciones: [],
      })
    }),
  )
  return pedidos
}

async function seccionRedes() {
  return within(await screen.findByRole('region', { name: 'Tus redes' }))
}

describe('«Tus redes» en Perfil de marca', () => {
  beforeEach(() => vi.mocked(irA).mockClear())

  it('muestra las redes y deja sumar la que falta', async () => {
    const pedidos = espiarConexion()
    montarPerfil()
    const redes = await seccionRedes()
    expect(await redes.findByText('@casaalamo')).toBeInTheDocument()
    expect(redes.getByText('Conectada')).toBeInTheDocument()

    await userEvent.click(redes.getByRole('button', { name: 'Conectar TikTok' }))
    await waitFor(() => expect(irA).toHaveBeenCalledWith('https://auth.test/red'))
    expect(pedidos).toEqual([{ plataforma: 'tiktok' }])
  })

  it('una red que hay que reconectar se reconecta desde acá', async () => {
    marcarParaReconectar('instagram')
    const pedidos = espiarConexion()
    montarPerfil()
    const redes = await seccionRedes()
    await userEvent.click(await redes.findByRole('button', { name: 'Reconectar Instagram' }))
    await waitFor(() => expect(irA).toHaveBeenCalled())
    expect(pedidos).toEqual([{ plataforma: 'instagram', reconectarRedId: 'red-ig' }])
  })

  it('si no se puede conectar, muestra el motivo', async () => {
    server.use(
      http.post('*/api/onboarding/connect', () =>
        HttpResponse.json({ detalle: 'No se pudo conectar ahora; avisanos' }, { status: 503 }),
      ),
    )
    montarPerfil()
    const redes = await seccionRedes()
    await userEvent.click(await redes.findByRole('button', { name: 'Conectar TikTok' }))
    expect(await redes.findByRole('alert')).toHaveTextContent('No se pudo conectar ahora; avisanos')
    expect(irA).not.toHaveBeenCalled()
  })
})
