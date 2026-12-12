import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { validarCalendarioSearch } from '@/app/search'
import { calendarioDelMes } from '@/mocks/datos'
import { server } from '@/mocks/server'
import { CalendarioView } from './CalendarioView'

function montar(ruta: string) {
  const root = createRootRoute()
  const index = createRoute({
    getParentRoute: () => root,
    path: '/',
    validateSearch: validarCalendarioSearch,
    component: CalendarioView,
  })
  const router = createRouter({
    routeTree: root.addChildren([index]),
    history: createMemoryHistory({ initialEntries: [ruta] }),
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const sinIdeas = () =>
  server.use(
    http.get('*/api/calendario', ({ request }) => {
      const mes = new URL(request.url).searchParams.get('mes') ?? '2026-11'
      return HttpResponse.json({ ...calendarioDelMes(mes), ideas: [], programadas: [] })
    }),
  )

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

describe('Pedir ideas', () => {
  it('sin la bandera no se ofrece', async () => {
    sinIdeas()
    montar('/')
    await screen.findByRole('heading', { name: /tu mes/i }).catch(() => undefined)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Pedir ideas' })).toBeNull())
  })

  it('con la bandera y sin ideas ofrece pedirlas, y las pide', async () => {
    vi.stubEnv('VITE_IDEAS_HABILITADAS', 'true')
    sinIdeas()
    let pedidos = 0
    server.use(
      http.post('*/api/ideas', () => {
        pedidos += 1
        return HttpResponse.json([])
      }),
    )
    montar('/')
    const boton = await screen.findByRole('button', { name: 'Pedir ideas' })
    await userEvent.click(boton)
    await waitFor(() => expect(pedidos).toBe(1))
  })

  it('muestra el motivo si el backend lo rechaza', async () => {
    vi.stubEnv('VITE_IDEAS_HABILITADAS', 'true')
    sinIdeas()
    server.use(
      http.post('*/api/ideas', () =>
        HttpResponse.json({ detalle: 'Ya pediste ideas 3 veces hoy.' }, { status: 429 }),
      ),
    )
    montar('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Pedir ideas' }))
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Ya pediste ideas 3 veces hoy.',
    )
  })
})
