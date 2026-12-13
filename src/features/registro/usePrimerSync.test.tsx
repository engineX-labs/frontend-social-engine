import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { marcarEsperandoPrimerSync, esperandoPrimerSync } from '@/api/primerSync'
import { fijarRegistro } from '@/mocks/registro'
import { server } from '@/mocks/server'
import { usePrimerSync } from './usePrimerSync'

const RAPIDO = { cadaMs: 30, topeMs: 400 }

function montar(opciones = RAPIDO) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const invalidar = vi.spyOn(cliente, 'invalidateQueries')
  const envoltorio = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  )
  const vista = renderHook(() => usePrimerSync(opciones), { wrapper: envoltorio })
  const clavesInvalidadas = () => invalidar.mock.calls.map((c) => c[0]?.queryKey?.[0])
  return { ...vista, clavesInvalidadas }
}

/** Zernio simulado: `sincronizando` por pedido, y cuántas veces se preguntó. */
function redes(respuestas: boolean[]) {
  const pedidos = { n: 0 }
  server.use(
    http.get('*/api/conexion/redes', () => {
      const sincronizando = respuestas[Math.min(pedidos.n, respuestas.length - 1)]!
      pedidos.n += 1
      return HttpResponse.json({
        redes: [
          {
            id: 'r1',
            plataforma: 'instagram',
            username: 'cafe',
            estado: 'conectada',
            sincronizando,
          },
        ],
        plataformasFaltantes: ['tiktok'],
      })
    }),
  )
  return pedidos
}

describe('usePrimerSync', () => {
  beforeEach(() => {
    sessionStorage.clear()
    fijarRegistro('completed')
  })

  it('sin nada sincronizando no avisa, no insiste y no vuelve a pedir el calendario', async () => {
    const pedidos = redes([false])
    const { result, clavesInvalidadas } = montar()
    await waitFor(() => expect(pedidos.n).toBe(1))
    await new Promise((r) => setTimeout(r, 150))
    expect(result.current).toBeNull()
    expect(pedidos.n).toBe(1)
    expect(clavesInvalidadas()).toEqual([])
  })

  it('mientras sincroniza avisa y pregunta cada tanto; al terminar vuelve a pedir calendario e ítems', async () => {
    const pedidos = redes([true, true, false])
    const { result, clavesInvalidadas } = montar()
    await waitFor(() => expect(result.current).toBe('trayendo'))
    await waitFor(() => expect(result.current).toBeNull())
    expect(pedidos.n).toBeGreaterThanOrEqual(3)
    expect(clavesInvalidadas()).toEqual(expect.arrayContaining(['calendario', 'item', 'feed']))
    const pedidosAlTerminar = pedidos.n
    await new Promise((r) => setTimeout(r, 150))
    expect(pedidos.n).toBe(pedidosAlTerminar) // dejó de preguntar
  })

  it('pasado el tope avisa que tardó y deja de preguntar', async () => {
    const pedidos = redes([true])
    const { result } = montar({ cadaMs: 30, topeMs: 200 })
    await waitFor(() => expect(result.current).toBe('trayendo'))
    await waitFor(() => expect(result.current).toBe('tardo'))
    const alVencer = pedidos.n
    await new Promise((r) => setTimeout(r, 150))
    expect(pedidos.n).toBeLessThanOrEqual(alVencer + 1)
  })

  it('tras el alta, si el sync ya terminó cuando se mira, igual vuelve a pedir el calendario (carrera)', async () => {
    marcarEsperandoPrimerSync()
    redes([false])
    const { result, clavesInvalidadas } = montar()
    await waitFor(() =>
      expect(clavesInvalidadas()).toEqual(expect.arrayContaining(['calendario', 'item', 'feed'])),
    )
    expect(result.current).toBeNull()
    expect(esperandoPrimerSync()).toBe(false) // la espera se anotó una sola vez
  })

  it('un error al preguntar por las redes no muestra nada', async () => {
    server.use(
      http.get('*/api/conexion/redes', () => HttpResponse.json({ detalle: 'x' }, { status: 500 })),
    )
    const { result } = montar()
    await new Promise((r) => setTimeout(r, 120))
    expect(result.current).toBeNull()
  })
})
