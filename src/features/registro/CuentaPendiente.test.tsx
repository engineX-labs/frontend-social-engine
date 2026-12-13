import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Entrada } from '@/app/Entrada'
import { aprobarCuenta, fijarRegistro } from '@/mocks/registro'

function montar() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Entrada pasos={[]}>
        <p>el calendario</p>
      </Entrada>
    </QueryClientProvider>,
  )
}

const titulo = (name: string) => screen.findByRole('heading', { name })

describe('Cuenta pendiente de habilitación', () => {
  beforeEach(() => fijarRegistro('pending_approval'))
  afterEach(() => vi.useRealTimers())

  it('lo dice y bloquea las integraciones: ni botones de conectar ni campo de key', async () => {
    montar()
    expect(await titulo('Cuenta pendiente de habilitación')).toBeVisible()
    expect(screen.queryByRole('button', { name: /Conectar/ })).toBeNull()
    expect(document.querySelector('input')).toBeNull()
    expect(screen.queryByText(/zernio/i)).toBeNull()
    expect(screen.queryByText('el calendario')).toBeNull()
  })

  it('«Revisar de nuevo» abre el asistente apenas está aprobada', async () => {
    montar()
    await titulo('Cuenta pendiente de habilitación')
    aprobarCuenta()
    await userEvent.click(screen.getByRole('button', { name: 'Revisar de nuevo' }))
    expect(await titulo('Conectá tus redes')).toBeVisible()
  })

  it('sin tocar nada vuelve a preguntar y abre el asistente sola', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    montar()
    await titulo('Cuenta pendiente de habilitación')
    aprobarCuenta()
    await act(() => vi.advanceTimersByTimeAsync(10_000))
    expect(await titulo('Conectá tus redes')).toBeVisible()
  })
})
