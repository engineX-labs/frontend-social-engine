import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import type { InformeEnError } from '@/domain/informe'
import { fijarInforme, informeDemo } from '@/mocks/informe'
import { server } from '@/mocks/server'
import { crearRouter } from '@/router'

async function montar(ruta = '/informe') {
  const history = createMemoryHistory({ initialEntries: [ruta] })
  const router = crearRouter(history)
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await router.load()
  return { router }
}

const EN_ERROR: InformeEnError = {
  semana: '2026-11-23',
  estado: 'error',
  mensaje: 'Hubo un error al acceder a tus datos. Volvé a intentar en unos minutos.',
  mejores: [],
}

describe('informe semanal', () => {
  it('muestra el resumen, las mejores, la peor y la recomendación', async () => {
    fijarInforme(informeDemo('2026-11-23'))
    await montar('/informe?semana=2026-11-23')
    expect(await screen.findByRole('heading', { name: 'Tu informe semanal' })).toBeInTheDocument()
    expect(screen.getByText('Semana del 23 al 29 de noviembre')).toBeInTheDocument()
    const mejores = within(screen.getByRole('region', { name: 'Lo que mejor funcionó' }))
    expect(mejores.getAllByRole('listitem')).toHaveLength(3)
    expect(mejores.getByText(/2,6 veces lo habitual/, { selector: 'span' })).toBeInTheDocument()
    expect(mejores.getAllByText('Rindió')).toHaveLength(2)
    // cada red con su medida: alcance en Instagram, vistas en TikTok
    expect(mejores.getByText(/de vistas/)).toBeInTheDocument()
    expect(screen.getByText('Lo habitual en TikTok: 1.500 de vistas')).toBeInTheDocument()
    const peor = within(screen.getByRole('region', { name: 'Lo que menos funcionó' }))
    expect(peor.getByText('No rindió')).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'Para esta semana' })).getByText(/sumá uno más/),
    ).toBeInTheDocument()
  })

  it('el enlace de cada publicación la abre en el calendario', async () => {
    fijarInforme(informeDemo('2026-11-23'))
    const { router } = await montar('/informe?semana=2026-11-23')
    const enlaces = await screen.findAllByRole('link', { name: /Ver en el calendario/ })
    await userEvent.click(enlaces[0] as HTMLElement)
    expect(router.state.location.pathname).toBe('/')
    expect(router.state.location.search).toMatchObject({ item: 'informe-4', mes: '2026-11' })
  })

  it('el botón del aviso por WhatsApp (/?informe=<lunes>) abre el informe de esa semana', async () => {
    let pedida: string | null = null
    server.use(
      http.get('*/api/informe', ({ request }) => {
        pedida = new URL(request.url).searchParams.get('semana')
        return HttpResponse.json(informeDemo('2026-11-23'))
      }),
    )
    const { router } = await montar('/?informe=2026-11-23')
    expect(await screen.findByText('Semana del 23 al 29 de noviembre')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/informe')
    expect(pedida).toBe('2026-11-23')
  })

  it('una fecha que no es lunes no abre el informe', async () => {
    const { router } = await montar('/?informe=2026-11-24')
    expect(router.state.location.pathname).toBe('/')
  })

  it('sin informe avisa que llega los lunes', async () => {
    fijarInforme(null)
    await montar()
    expect(await screen.findByText(/Todavía no hay informe de esta semana/)).toBeInTheDocument()
  })

  it('en error muestra el mensaje y «Reintentar» lo vuelve a armar', async () => {
    fijarInforme(EN_ERROR)
    await montar('/informe?semana=2026-11-23')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hubo un error al acceder a tus datos. Volvé a intentar en unos minutos.',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Semana del 23 al 29 de noviembre')).toBeInTheDocument()
  })

  it('al llegar al límite de reintentos muestra el mensaje del backend', async () => {
    fijarInforme(EN_ERROR)
    server.use(
      http.post('*/api/informe/reintentar', () =>
        HttpResponse.json(
          { detalle: 'Llegaste al límite de 3 reintentos por hoy; probá de nuevo mañana' },
          { status: 429 },
        ),
      ),
    )
    await montar('/informe?semana=2026-11-23')
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText(/límite de 3 reintentos/)).toBeInTheDocument()
  })

  it('con pocas publicaciones avisa que es una referencia', async () => {
    const informe = informeDemo('2026-11-23')
    fijarInforme({
      ...informe,
      loHabitual: {
        ...informe.loHabitual,
        pocasPublicaciones: true,
        usaHistorialPorFaltaDeDatos: true,
      },
    })
    await montar('/informe?semana=2026-11-23')
    expect(await screen.findByText(/pocas publicaciones para comparar/)).toBeInTheDocument()
  })

  it('una publicación sin el dato de su red dice que todavía no hay métricas', async () => {
    const informe = informeDemo('2026-11-23')
    const [primera, ...resto] = informe.mejores
    fijarInforme({
      ...informe,
      mejores: [{ ...primera!, base: undefined, baseTexto: undefined }, ...resto],
    })
    await montar('/informe?semana=2026-11-23')
    expect(await screen.findByText('Sin métricas todavía')).toBeInTheDocument()
  })
})
