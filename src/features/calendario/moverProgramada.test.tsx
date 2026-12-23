import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createMemoryHistory } from '@tanstack/react-router'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { toast } from 'sonner'
import { editarProgramada } from '@/api/publicacion'
import { aUtcDesdeBA } from '@/lib/fecha'
import { avanzarPieza } from '@/mocks/programadas'
import { server } from '@/mocks/server'
import { crearRouter } from '@/router'
import { fechaEnDia } from './useMoverProgramada'

// `prog-3`: Video en TikTok, programada para el sábado 21/11 a las 19:00.
const CHIP = '19:00 Video en TikTok, programada'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-18T18:00:00Z') })
  vi.stubEnv('VITE_PUBLICACION_HABILITADA', 'true')
})
afterEach(() => {
  act(() => void toast.dismiss())
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

async function montar(ruta: string) {
  const router = crearRouter(createMemoryHistory({ initialEntries: [ruta] }))
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await router.load()
}

/** Los pedidos de reprogramación que salieron, sin tocar la respuesta. */
function espiarPatch() {
  const cuerpos: unknown[] = []
  server.use(
    http.patch('*/api/programadas/:id', async ({ request }) => {
      cuerpos.push(await request.clone().json())
      return undefined
    }),
  )
  return cuerpos
}

/** Un `dataTransfer` como el del navegador: lo que carga el origen es lo que lee el destino. */
function transferencia() {
  const datos = new Map<string, string>()
  return {
    get types() {
      return [...datos.keys()]
    },
    setData: (t: string, v: string) => void datos.set(t, v),
    getData: (t: string) => datos.get(t) ?? '',
    effectAllowed: '',
    dropEffect: '',
  }
}

const dia = {
  mes: (nombre: RegExp) => screen.getByRole('button', { name: nombre }).closest('li')!,
  semana: (nombre: string) => screen.getByRole('listitem', { name: nombre }),
}

async function arrastrar(destino: () => HTMLElement, nombre = CHIP) {
  const chip = await screen.findByRole('button', { name: nombre })
  const dataTransfer = transferencia()
  fireEvent.dragStart(chip, { dataTransfer })
  fireEvent.dragOver(destino(), { dataTransfer })
  const seOfrecio = within(destino()).queryByText('Soltá para mover acá') !== null
  fireEvent.drop(destino(), { dataTransfer })
  return seOfrecio
}

describe('fechaEnDia', () => {
  it('cambia el día y conserva la hora de Buenos Aires', () => {
    expect(fechaEnDia(aUtcDesdeBA(2026, 11, 21, 19, 0), '2026-11-25')).toBe(
      aUtcDesdeBA(2026, 11, 25, 19, 0),
    )
    // 22:30 en Buenos Aires ya es el día siguiente en UTC.
    expect(fechaEnDia(aUtcDesdeBA(2026, 12, 31, 22, 30), '2027-01-02')).toBe(
      aUtcDesdeBA(2027, 1, 2, 22, 30),
    )
    expect(fechaEnDia(aUtcDesdeBA(2026, 12, 2, 0, 15), '2026-11-30')).toBe(
      aUtcDesdeBA(2026, 11, 30, 0, 15),
    )
  })
})

describe('Arrastrar una programada a otro día', () => {
  it('en el mes: se reprograma a la misma hora y «Deshacer» la devuelve', async () => {
    const pedidos = espiarPatch()
    await montar('/?mes=2026-11')
    const destino = () => dia.mes(/^miércoles 25 de noviembre:/)
    expect(await arrastrar(destino)).toBe(true)
    expect(
      await screen.findByText('Reprogramada para el miércoles 25 de noviembre a las 19:00.'),
    ).toBeInTheDocument()
    expect(pedidos).toEqual([{ programadaPara: aUtcDesdeBA(2026, 11, 25, 19, 0) }])
    expect(within(destino()).getByRole('button', { name: CHIP })).toBeInTheDocument()

    // Sin `userEvent`: el aviso captura el puntero y jsdom no lo implementa.
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(
      await screen.findByText('Volvió a quedar para el sábado 21 de noviembre a las 19:00.'),
    ).toBeInTheDocument()
    expect(pedidos[1]).toEqual({ programadaPara: aUtcDesdeBA(2026, 11, 21, 19, 0) })
    expect(
      within(dia.mes(/^sábado 21 de noviembre:/)).getByRole('button', { name: CHIP }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull()
  })

  it('en la semana también', async () => {
    await montar('/?mes=2026-11&dia=2026-11-19&vista=semana')
    const destino = () => dia.semana('viernes 20 de noviembre')
    expect(await arrastrar(destino)).toBe(true)
    expect(await screen.findByText(/^Reprogramada para el viernes 20/)).toBeInTheDocument()
    expect(within(destino()).getByRole('button', { name: CHIP })).toBeInTheDocument()
  })

  it('el mismo día y un día pasado no piden nada', async () => {
    const pedidos = espiarPatch()
    await montar('/?mes=2026-11')
    expect(await arrastrar(() => dia.mes(/^sábado 21 de noviembre:/))).toBe(false)
    expect(await arrastrar(() => dia.mes(/^martes 17 de noviembre:/))).toBe(false)
    await new Promise((r) => setTimeout(r, 50))
    expect(pedidos).toEqual([])
  })

  it('si a esa hora ya no llega, no la mueve y dice por qué', async () => {
    const pedidos = espiarPatch()
    // Hoy a las 21:58: las 19:00 de hoy ya pasaron.
    vi.setSystemTime(new Date('2026-11-19T00:58:00Z'))
    await montar('/?mes=2026-11')
    await arrastrar(() => dia.mes(/^miércoles 18 de noviembre, hoy:/))
    expect(
      await screen.findByText(
        'No la movimos. La fecha tiene que ser al menos 5 minutos en el futuro.',
      ),
    ).toBeInTheDocument()
    expect(pedidos).toEqual([])
  })

  it('si el backend la rechaza, queda donde estaba y muestra el motivo', async () => {
    server.use(
      http.patch('*/api/programadas/:id', () =>
        HttpResponse.json({ detalle: 'Ya se está publicando' }, { status: 409 }),
      ),
    )
    await montar('/?mes=2026-11')
    await arrastrar(() => dia.mes(/^miércoles 25 de noviembre:/))
    expect(await screen.findByText('No la movimos. Ya se está publicando')).toBeInTheDocument()
    const chip = within(dia.mes(/^sábado 21 de noviembre:/)).getByRole('button', { name: CHIP })
    await waitFor(() => expect(chip).toHaveAttribute('draggable', 'true'))
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull()
  })

  it('«Deshacer» no pisa un cambio posterior', async () => {
    const pedidos = espiarPatch()
    await montar('/?mes=2026-11')
    await arrastrar(() => dia.mes(/^miércoles 25 de noviembre:/))
    const deshacer = await screen.findByRole('button', { name: 'Deshacer' })
    const otra = aUtcDesdeBA(2026, 11, 26, 20, 0)
    await editarProgramada('prog-3', { programadaPara: otra })
    fireEvent.click(deshacer)
    expect(await screen.findByText(/La dejamos como está/)).toBeInTheDocument()
    expect(pedidos.at(-1)).toEqual({ programadaPara: otra })
  })

  it('si «Deshacer» falla, queda para reintentar', async () => {
    await montar('/?mes=2026-11')
    await arrastrar(() => dia.mes(/^miércoles 25 de noviembre:/))
    const deshacer = await screen.findByRole('button', { name: 'Deshacer' })
    server.use(
      http.patch(
        '*/api/programadas/:id',
        () => HttpResponse.json({ detalle: 'x' }, { status: 503 }),
        { once: true },
      ),
    )
    fireEvent.click(deshacer)
    expect(await screen.findByText(/^No la movimos\./)).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: CHIP })).not.toHaveAttribute('aria-busy'),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(await screen.findByText(/^Volvió a quedar para el sábado 21/)).toBeInTheDocument()
  })

  it('sin respuesta del servidor no asegura que no se movió', async () => {
    server.use(http.patch('*/api/programadas/:id', () => HttpResponse.error()))
    await montar('/?mes=2026-11')
    await arrastrar(() => dia.mes(/^miércoles 25 de noviembre:/))
    expect(await screen.findByText(/^No pudimos confirmar el cambio/)).toBeInTheDocument()
  })

  it('la pieza abierta en el panel no se arrastra', async () => {
    await montar('/?mes=2026-11&item=prog-3')
    const chip = await screen.findByRole('button', { name: CHIP, hidden: true })
    expect(chip).not.toHaveAttribute('draggable')
  })

  it.each(['/?mes=2026-11', '/?mes=2026-11&dia=2026-11-19&vista=semana'])(
    'solo se arrastran las «Programada» (%s)',
    async (ruta) => {
      avanzarPieza('prog-2', 'publicando')
      await montar(ruta)
      expect(await screen.findByRole('button', { name: CHIP })).toHaveAttribute('draggable', 'true')
      const otras = screen.getAllByRole('button', {
        name: /^\d\d:\d\d .*, (publicando|publicada|sugerida|falló|confirmando…|no se publicó)$/,
      })
      expect(otras.length).toBeGreaterThan(1)
      for (const pieza of otras) expect(pieza).not.toHaveAttribute('draggable')
    },
  )
})
