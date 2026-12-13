import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { StrictMode } from 'react'
import { irA } from '@/lib/navegar'
import { fijarRegistro, marcarParaReconectar } from '@/mocks/registro'
import { server } from '@/mocks/server'
import { ConectarRedes } from './ConectarRedes'

vi.mock('@/lib/navegar', () => ({ irA: vi.fn() }))

function montar() {
  render(
    <StrictMode>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ConectarRedes />
      </QueryClientProvider>
    </StrictMode>,
  )
}

/** El pedido que manda la app al conectar, y la respuesta que se quiera. */
function espiarConexion(respuesta: Record<string, unknown>) {
  const pedidos: unknown[] = []
  server.use(
    http.post('*/api/onboarding/connect', async ({ request }) => {
      pedidos.push(await request.json())
      return HttpResponse.json(respuesta)
    }),
  )
  return pedidos
}

const salida = (authUrl: string) => ({
  conexionId: '11111111-1111-1111-1111-111111111111',
  status: 'awaiting_authorization',
  authUrl,
  opciones: [],
})

describe('ConectarRedes', () => {
  beforeEach(() => {
    vi.mocked(irA).mockClear()
    fijarRegistro('ready_for_oauth')
    window.history.replaceState(null, '', '/')
  })

  it('sin redes ofrece conectar Instagram y TikTok', async () => {
    montar()
    expect(await screen.findByRole('button', { name: 'Conectar Instagram' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Conectar TikTok' })).toBeEnabled()
    expect(screen.getByRole('heading', { name: 'Conectá tus redes' })).toBeInTheDocument()
  })

  it('conectar pide la URL y manda al navegador ahí', async () => {
    const pedidos = espiarConexion(salida('https://auth.test/ig'))
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Conectar Instagram' }))
    await waitFor(() => expect(irA).toHaveBeenCalledWith('https://auth.test/ig'))
    expect(pedidos).toEqual([{ plataforma: 'instagram' }])
  })

  /** El navegador restaura la página tal como quedó cuando se vuelve con «Atrás». */
  function volverConAtras(persisted: boolean) {
    const evento = new Event('pageshow')
    Object.defineProperty(evento, 'persisted', { value: persisted })
    act(() => void window.dispatchEvent(evento))
  }

  it('volver con «Atrás» desde la red deja conectar de nuevo y avisa que no se conectó', async () => {
    espiarConexion(salida('https://auth.test/ig'))
    server.use(
      http.get('*/api/onboarding/callback', () =>
        HttpResponse.json({
          status: 'awaiting_authorization',
          nuevas: 0,
          redes: [],
          opciones: [],
          detalle: 'No se conectó la red: cancelaste.',
        }),
      ),
    )
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Conectar Instagram' }))
    await waitFor(() => expect(irA).toHaveBeenCalled())
    expect(screen.getByRole('button', { name: 'Conectar TikTok' })).toBeDisabled()

    volverConAtras(true)

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Conectar TikTok' })).toBeEnabled(),
    )
    expect(screen.getByRole('button', { name: 'Conectar Instagram' })).toBeEnabled()
    expect(await screen.findByText('No se conectó la red: cancelaste.')).toBeInTheDocument()
  })

  it('una carga normal de la página no toca la conexión en curso', async () => {
    espiarConexion(salida('https://auth.test/ig'))
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Conectar Instagram' }))
    await waitFor(() => expect(irA).toHaveBeenCalled())
    volverConAtras(false)
    expect(screen.getByRole('button', { name: 'Conectar TikTok' })).toBeDisabled()
  })

  it('si no hace falta salir de la app, resuelve el intento ahí mismo', async () => {
    espiarConexion({ ...salida(''), authUrl: null })
    server.use(
      http.get('*/api/onboarding/callback', () =>
        HttpResponse.json({
          status: 'connected',
          nuevas: 1,
          redes: [],
          opciones: [],
          detalle: null,
        }),
      ),
    )
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Conectar TikTok' }))
    expect(await screen.findByText('Listo: conectamos tu red.')).toBeInTheDocument()
    expect(irA).not.toHaveBeenCalled()
  })

  it('Instagram vinculado a una página pide el ingreso por Facebook', async () => {
    const pedidos = espiarConexion(salida('https://auth.test/fb'))
    montar()
    await userEvent.click(
      await screen.findByRole('button', { name: /vinculado a una página de Facebook/ }),
    )
    await waitFor(() => expect(irA).toHaveBeenCalledWith('https://auth.test/fb'))
    expect(pedidos).toEqual([{ plataforma: 'instagram', loginMethod: 'facebook_login' }])
  })

  it('el acceso por Facebook es una sola línea debajo de la lista, no parte de una red', async () => {
    montar()
    const facebook = await screen.findByRole('button', {
      name: /vinculado a una página de Facebook/,
    })
    expect(facebook.closest('li')).toBeNull()
    const lista = screen.getByRole('list', { name: 'Tus redes' })
    expect(within(lista).getAllByRole('listitem')).toHaveLength(2)
  })

  it('las dos redes se ven igual: nombre, «Sin conectar» y un botón «Conectar»', async () => {
    montar()
    const instagram = await screen.findByRole('button', { name: 'Conectar Instagram' })
    const tiktok = screen.getByRole('button', { name: 'Conectar TikTok' })
    expect(screen.getAllByText('Sin conectar')).toHaveLength(2)
    expect(instagram).toHaveTextContent(/^Conectar$/)
    expect(tiktok).toHaveTextContent(/^Conectar$/)
  })

  it('mientras abre la red marca el botón tocado y bloquea el otro', async () => {
    server.use(
      http.post('*/api/onboarding/connect', async () => {
        await delay('infinite')
        return HttpResponse.json({})
      }),
    )
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Conectar Instagram' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Conectar Instagram' })).toHaveAttribute(
        'aria-busy',
        'true',
      ),
    )
    expect(screen.getByRole('button', { name: 'Conectar TikTok' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Conectar TikTok' })).not.toHaveAttribute('aria-busy')
  })

  it('una red que hay que reconectar ofrece reconectarla con su id', async () => {
    fijarRegistro('completed')
    marcarParaReconectar('instagram')
    const pedidos = espiarConexion(salida('https://auth.test/reauth'))
    montar()
    expect(await screen.findByText('Hay que reconectarla')).toBeInTheDocument()
    expect(screen.getByText('@casaalamo')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reconectar Instagram' }))
    await waitFor(() => expect(irA).toHaveBeenCalledWith('https://auth.test/reauth'))
    expect(pedidos).toEqual([{ plataforma: 'instagram', reconectarRedId: 'red-ig' }])
  })

  it('una red conectada muestra su usuario y no ofrece conectarla de nuevo', async () => {
    fijarRegistro('completed')
    montar()
    expect(await screen.findByText('@casaalamo')).toBeInTheDocument()
    expect(screen.getByText('Conectada')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Conectar Instagram' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Conectar TikTok' })).toBeInTheDocument()
  })

  it.each([
    [403, 'Alcanzaste el límite de cuentas conectadas de tu plan'],
    [409, 'Tu cuenta todavía está pendiente de habilitación'],
  ])('un %i al conectar muestra el mensaje del backend', async (status, detalle) => {
    server.use(
      http.post('*/api/onboarding/connect', () => HttpResponse.json({ detalle }, { status })),
    )
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Conectar Instagram' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(detalle)
    expect(irA).not.toHaveBeenCalled()
  })

  it('un error inesperado al conectar muestra un mensaje genérico y deja reintentar', async () => {
    server.use(
      http.post('*/api/onboarding/connect', () =>
        HttpResponse.json({ detalle: 'boom' }, { status: 500 }),
      ),
    )
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Conectar Instagram' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos abrir la conexión')
    expect(screen.getByRole('button', { name: 'Conectar Instagram' })).toBeEnabled()
  })

  it('si no cargan las redes ofrece reintentar', async () => {
    let falla = true
    server.use(
      http.get('*/api/onboarding/status', () =>
        falla ? HttpResponse.json({ detalle: 'x' }, { status: 500 }) : undefined,
      ),
    )
    montar()
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tus redes')
    falla = false
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('button', { name: 'Conectar Instagram' })).toBeInTheDocument()
  })
})
