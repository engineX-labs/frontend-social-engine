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
  it('arranca por el veredicto y sigue con la mejor, las que le siguen, la peor y la recomendación', async () => {
    fijarInforme(informeDemo('2026-11-23'))
    await montar('/informe?semana=2026-11-23')
    const veredicto = within(await screen.findByRole('region', { name: 'Cómo fue tu semana' }))
    expect(veredicto.getByRole('heading', { name: /Tu informe semanal/ })).toBeInTheDocument()
    expect(veredicto.getByText('Semana del 23 al 29 de noviembre')).toBeInTheDocument()
    expect(veredicto.getByText('1,2 veces lo habitual')).toBeInTheDocument()
    expect(veredicto.getByText('Buena semana')).toBeInTheDocument()
    expect(
      veredicto.getByRole('list', { name: 'Tus publicaciones de la semana' }),
    ).toHaveTextContent('2 rindieron1 normal1 no rindió')

    const mejor = within(screen.getByRole('region', { name: 'La mejor de la semana' }))
    expect(mejor.getByText('2,6 veces lo habitual')).toBeInTheDocument()
    expect(mejor.getByText(/El reel del 2x1/)).toBeInTheDocument()

    const siguientes = within(screen.getByRole('region', { name: 'También anduvieron' }))
    expect(siguientes.getAllByRole('article')).toHaveLength(2)
    // cada red con su medida: alcance en Instagram, vistas en TikTok
    expect(siguientes.getByText('vistas')).toBeInTheDocument()
    expect(siguientes.getByText('de alcance')).toBeInTheDocument()
    expect(siguientes.getByText('1 vez lo habitual')).toBeInTheDocument()

    expect(
      within(screen.getByRole('region', { name: 'La que menos funcionó' })).getByText(
        '0,5 veces lo habitual',
      ),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'Para esta semana' })).getByText(/sumá uno más/),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'Cómo medimos' })).getByText(/contamos las vistas/),
    ).toHaveTextContent('En TikTok contamos las vistas: lo habitual es 1.500.')
  })

  it('una semana floja lo dice con los mismos cortes que cada publicación', async () => {
    const informe = informeDemo('2026-11-23')
    fijarInforme({ ...informe, resumen: { ...informe.resumen, vecesLoHabitual: 0.8 } })
    await montar('/informe?semana=2026-11-23')
    expect(await screen.findByText('Semana floja')).toBeInTheDocument()
    expect(screen.getByText('0,8 veces lo habitual')).toBeInTheDocument()
  })

  it('sin cifra de la semana muestra cuántas publicaciones hubo, sin veredicto', async () => {
    const informe = informeDemo('2026-11-23')
    fijarInforme({ ...informe, resumen: { ...informe.resumen, vecesLoHabitual: undefined } })
    await montar('/informe?semana=2026-11-23')
    const veredicto = within(await screen.findByRole('region', { name: 'Cómo fue tu semana' }))
    expect(veredicto.getByText('4 publicaciones')).toBeInTheDocument()
    expect(veredicto.queryByText(/semana$/i)).not.toBeInTheDocument()
  })

  it('con una sola publicación no muestra los bloques que quedarían vacíos', async () => {
    const informe = informeDemo('2026-11-23')
    fijarInforme({ ...informe, mejores: informe.mejores.slice(0, 1), peor: undefined })
    await montar('/informe?semana=2026-11-23')
    expect(
      await screen.findByRole('region', { name: 'Tu publicación de la semana' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'También anduvieron' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'La que menos funcionó' })).not.toBeInTheDocument()
  })

  it('«Preguntale a Fidel» abre el chat', async () => {
    fijarInforme(informeDemo('2026-11-23'))
    await montar('/informe?semana=2026-11-23')
    const boton = await screen.findByRole('button', { name: 'Preguntale a Fidel' })
    // En escritorio la barra arranca abierta: se pliega para ver que el botón la abre.
    await userEvent.click(screen.getByRole('button', { name: 'Plegar a Fidel' }))
    expect(screen.queryByRole('button', { name: 'Plegar a Fidel' })).not.toBeInTheDocument()
    await userEvent.click(boton)
    expect(await screen.findByRole('button', { name: 'Plegar a Fidel' })).toBeInTheDocument()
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
