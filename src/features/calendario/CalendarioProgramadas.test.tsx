import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { borrarProgramada, crearProgramada } from '@/api/publicacion'
import { validarCalendarioSearch } from '@/app/search'
import { aUtcDesdeBA } from '@/lib/fecha'
import { calendarioDelMes } from '@/mocks/datos'
import { avanzarPieza, mockPublicacion } from '@/mocks/programadas'
import { server } from '@/mocks/server'
import { crearRouter } from '@/router'
import { CalendarioView } from './CalendarioView'
import { TIPO_ARRASTRE } from './panelMes'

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

const busqueda = (r: ReturnType<typeof montar>) =>
  r.state.location.search as Record<string, unknown>

const prender = () => vi.stubEnv('VITE_PUBLICACION_HABILITADA', 'true')

/**
 * Noviembre de 2026 con una pieza en cada estado (el mock trae borrador sin fecha, programada,
 * publicada, fallida y «Confirmando…»; acá se completan «Publicando», «No se publicó», un borrador
 * con fecha y una fallida con motivo).
 */
async function mezclarEstados() {
  avanzarPieza('prog-2', 'publicando')
  avanzarPieza('prog-5', 'fallida', { error: 'No se publicó' })
  await crearProgramada({
    redId: 'red-ig',
    accion: 'borrador',
    tipo: 'reel',
    medios: [],
    programadaPara: aUtcDesdeBA(2026, 11, 23, 15, 30),
  })
  const rechazada = await crearProgramada({
    redId: 'red-ig',
    accion: 'borrador',
    tipo: 'foto',
    medios: [],
    programadaPara: aUtcDesdeBA(2026, 11, 24, 9, 0),
  })
  avanzarPieza(rechazada.id, 'fallida', {
    error: 'Zernio rechazó la publicación; revisá el contenido',
  })
}

// Los textos de estos tests dependen del día de hoy (p. ej. «jueves 19 de noviembre: … 1 sugerida»):
// se congela solo `Date` al 18/11/2026 (los timers siguen reales) para que no se rompan al pasar el día.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-18T18:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('Calendario con piezas programadas (escritorio)', () => {
  beforeEach(() => prender())

  it('dibuja cada estado con su hora, formato, red y estado en el nombre accesible', async () => {
    await mezclarEstados()
    montar('/?mes=2026-11')
    const nombres = [
      '20:00 Carrusel en Instagram, publicando',
      '19:00 Video en TikTok, programada',
      '18:30 Historia en Instagram, publicada',
      '12:00 Foto en Instagram, no se publicó',
      '10:00 Fotos en TikTok, confirmando…',
      '15:30 Reel en Instagram, borrador',
      '09:00 Foto en Instagram, falló',
    ]
    for (const nombre of nombres)
      expect(await screen.findByRole('button', { name: nombre })).toBeInTheDocument()
  })

  it('cada chip dice su estado con texto, no solo con color', async () => {
    await mezclarEstados()
    montar('/?mes=2026-11')
    const chip = await screen.findByRole('button', {
      name: '12:00 Foto en Instagram, no se publicó',
    })
    expect(within(chip).getByText('No se publicó')).toBeInTheDocument()
    expect(within(chip).getByText('Foto')).toBeInTheDocument()
    expect(within(chip).getByText('12:00')).toBeInTheDocument()
    const confirmando = screen.getByRole('button', { name: /confirmando/ })
    expect(within(confirmando).getByText('Confirmando…')).toBeInTheDocument()
  })

  it('las publicadas también dicen su red cuando publicar está prendido', async () => {
    montar('/?mes=2026-11')
    expect(
      await screen.findByRole('button', { name: '20:04 Reel en Instagram, publicada' }),
    ).toBeInTheDocument()
  })

  it('una publicada de TikTok con formato Video o Historia se ve bien (también con publicar apagado)', async () => {
    vi.unstubAllEnvs()
    const base = calendarioDelMes('2026-11')
    server.use(
      http.get('*/api/calendario', () =>
        HttpResponse.json({
          ...base,
          publicadas: [
            {
              ...base.publicadas[0]!,
              id: 'tt-1',
              red: 'tiktok',
              formato: 'Video',
              fecha: aUtcDesdeBA(2026, 11, 20, 18, 0),
            },
            {
              ...base.publicadas[1]!,
              id: 'ig-h',
              formato: 'Historia',
              fecha: aUtcDesdeBA(2026, 11, 21, 18, 0),
            },
          ],
        }),
      ),
    )
    montar('/?mes=2026-11&dia=2026-11-20')
    const chipTikTok = await screen.findByRole('button', {
      name: '18:00 Video en TikTok, publicada',
    })
    expect(within(chipTikTok).getByText('Video')).toBeInTheDocument()
    // La de Instagram también dice su red, con publicar apagado o prendido.
    expect(
      screen.getByRole('button', { name: '18:00 Historia en Instagram, publicada' }),
    ).toBeInTheDocument()
    // Y la agenda del día nombra la red.
    expect(screen.getAllByText('TikTok').length).toBeGreaterThan(0)
  })

  it('el rendimiento del mes no cuenta las piezas programadas', async () => {
    const cifras = async () => {
      const region = await screen.findByRole('region', { name: 'Rendimiento' })
      const toggle = within(region).getByRole('button', { name: 'Rendimiento' })
      if (toggle.getAttribute('aria-expanded') === 'false') await userEvent.click(toggle)
      return [...region.querySelectorAll('.sr-only')].map((n) => n.textContent)
    }
    montar('/?mes=2026-11')
    await screen.findByRole('button', { name: '19:00 Video en TikTok, programada' })
    const conPiezas = await cifras()
    cleanup()
    // Las mismas cifras que con publicar apagado (donde las piezas ni se dibujan).
    vi.unstubAllEnvs()
    montar('/?mes=2026-11')
    await screen.findByRole('button', { name: '20:04 Reel en Instagram, publicada' })
    expect(await cifras()).toEqual(conPiezas)
    expect(conPiezas.length).toBeGreaterThan(0)
  })

  it('un clic en una pieza guardada abre `?item=` con su id y su día', async () => {
    const router = montar('/?mes=2026-11')
    await userEvent.click(
      await screen.findByRole('button', { name: '19:00 Video en TikTok, programada' }),
    )
    await waitFor(() => expect(busqueda(router).item).toBe('prog-3'))
    expect(busqueda(router).dia).toBe('2026-11-21')
  })

  it('el filtro «Programadas» las oculta, queda en la URL y no toca a los otros', async () => {
    const router = montar('/?mes=2026-11')
    const filtro = await screen.findByRole('button', { name: /Programadas/ })
    expect(filtro).toHaveAttribute('aria-pressed', 'true')
    // 5 con día en noviembre (la del borrador sin fecha no cuenta acá).
    await waitFor(() => expect(filtro).toHaveTextContent('5'))
    await userEvent.click(filtro)
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: '19:00 Video en TikTok, programada' }),
      ).toBeNull(),
    )
    expect(busqueda(router).ocultar).toEqual(['programada'])
    expect(screen.getByRole('button', { name: /Programadas/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(
      screen.getByRole('button', { name: '20:04 Reel en Instagram, publicada' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '19:00 Carrusel, sugerida' })).toBeInTheDocument()
    // Sin las programadas tampoco hay borradores sin fecha.
    expect(screen.queryByRole('region', { name: 'Borradores sin fecha' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /Programadas/ }))
    expect(
      await screen.findByRole('button', { name: '19:00 Video en TikTok, programada' }),
    ).toBeInTheDocument()
  })

  it('un `ocultar` viejo o desconocido en la URL no rompe nada', async () => {
    montar('/?mes=2026-11&ocultar=idea&ocultar=cualquiera')
    expect(
      await screen.findByRole('button', { name: '19:00 Video en TikTok, programada' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /sugerida/ })).toBeNull()
  })

  it('un mes sin nada nombra las piezas programadas en el aviso', async () => {
    montar('/?mes=2027-03')
    expect(
      await screen.findByText(/todavía no tiene publicaciones, piezas programadas ni ideas/),
    ).toBeInTheDocument()
  })

  it('«+N más» cuenta también las piezas guardadas', async () => {
    avanzarPieza('prog-2', 'publicando')
    await crearProgramada({
      redId: 'red-ig',
      accion: 'borrador',
      tipo: 'foto',
      medios: [],
      programadaPara: aUtcDesdeBA(2026, 11, 19, 21, 0),
    })
    montar('/?mes=2026-11')
    // El 19 hay una idea, una pieza publicándose y un borrador: 2 chips y «+1 más».
    expect(
      await screen.findByRole('button', {
        name: /Ver 1 publicación más del jueves 19 de noviembre/,
      }),
    ).toBeInTheDocument()
  })
})

describe('Borradores sin fecha', () => {
  beforeEach(() => prender())

  it('es un bloque de «Tu mes» con su conteo y deja abrir cada borrador', async () => {
    const router = montar('/?mes=2026-11')
    const region = await screen.findByRole('region', { name: 'Borradores sin fecha' })
    expect(within(region).getByRole('heading', { name: /Borradores sin fecha/ })).toHaveTextContent(
      '1',
    )
    const tarjeta = within(region).getByRole('button', { name: 'Reel en Instagram, borrador' })
    expect(within(tarjeta).getByText(/Idea de reel/)).toBeInTheDocument()
    // No tiene hora: no es de ningún día.
    expect(tarjeta.getAttribute('aria-label')).not.toMatch(/\d\d:\d\d/)
    await userEvent.click(tarjeta)
    await waitFor(() => expect(busqueda(router).item).toBe('prog-1'))
    expect(busqueda(router).dia).toBeUndefined()
    expect(busqueda(router).programarEn).toBeUndefined()
  })

  it('con varios borradores cuenta todos y no depende del mes', async () => {
    await crearProgramada({ redId: 'red-tt', accion: 'borrador', tipo: 'video', medios: [] })
    montar('/?mes=2027-03')
    const region = await screen.findByRole('region', { name: 'Borradores sin fecha' })
    expect(within(region).getByRole('heading', { name: /Borradores sin fecha/ })).toHaveTextContent(
      '2',
    )
  })

  it('sin borradores sin fecha no dibuja nada', async () => {
    await borrarProgramada('prog-1')
    montar('/?mes=2026-11')
    await screen.findByRole('button', { name: '19:00 Video en TikTok, programada' })
    expect(screen.queryByRole('region', { name: 'Borradores sin fecha' })).toBeNull()
  })

  it('si no se puede traer la lista, avisa sin romper el calendario y reintenta', async () => {
    let falla = true
    server.use(
      http.get('*/api/programadas', () =>
        falla ? HttpResponse.json({ detalle: 'caído' }, { status: 500 }) : HttpResponse.json([]),
      ),
    )
    montar('/?mes=2026-11')
    expect(
      await screen.findByText('No pudimos cargar los borradores sin fecha.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '19:00 Video en TikTok, programada' }),
    ).toBeInTheDocument()
    falla = false
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() =>
      expect(screen.queryByText('No pudimos cargar los borradores sin fecha.')).toBeNull(),
    )
  })
})

describe('Calendario con la publicación apagada', () => {
  it('es el de siempre: sin piezas, sin filtro nuevo, sin lista y sin pedir nada de publicar', async () => {
    const pedidos: string[] = []
    server.events.on('request:start', ({ request }) => {
      pedidos.push(new URL(request.url).pathname)
    })
    try {
      montar('/?mes=2026-11')
      expect(
        await screen.findByRole('button', { name: '20:04 Reel en Instagram, publicada' }),
      ).toBeInTheDocument()
      // El mock de calendario sí manda `programadas`: la UI las ignora.
      expect(screen.queryByRole('button', { name: /programada$/ })).toBeNull()
      expect(screen.queryByRole('button', { name: /Programadas/ })).toBeNull()
      expect(screen.queryByRole('region', { name: 'Borradores sin fecha' })).toBeNull()
      expect(
        screen.getByRole('group', { name: 'Filtrar por tipo' }).querySelectorAll('button'),
      ).toHaveLength(2)
      await waitFor(() => expect(pedidos).toContain('/api/calendario'))
      expect(
        pedidos.filter((p) => p.includes('/api/programadas') || p.includes('/api/redes')),
      ).toEqual([])
    } finally {
      server.events.removeAllListeners()
    }
  })

  it('el aviso de un día vacío y de un mes vacío son los de antes', async () => {
    montar('/?mes=2026-11&dia=2026-11-11')
    expect(await screen.findByText('No hay publicaciones ni ideas de Fidel.')).toBeInTheDocument()
  })
})

describe('Con la bandera del front prendida y el backend sin publicar (404)', () => {
  it('esconde todo igual que con la bandera apagada', async () => {
    prender()
    mockPublicacion.habilitada = false
    montar('/?mes=2026-11')
    await screen.findByRole('button', { name: /20:04 Reel/ })
    await waitFor(() => expect(screen.queryByRole('button', { name: /Programadas/ })).toBeNull())
    expect(screen.queryByRole('region', { name: 'Borradores sin fecha' })).toBeNull()
    expect(screen.queryByRole('button', { name: /programada$/ })).toBeNull()
  })
})

describe('Calendario con piezas programadas (móvil)', () => {
  beforeEach(() => {
    prender()
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('el nombre del día cuenta las piezas por estado', async () => {
    await mezclarEstados()
    montar('/?mes=2026-11')
    expect(
      await screen.findByRole('button', {
        name: 'jueves 19 de noviembre: 1 publicándose y 1 sugerida',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'viernes 13 de noviembre: 1 sin publicar' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'jueves 12 de noviembre: 1 publicada' }),
    ).toBeInTheDocument()
  })

  it('la agenda del día muestra la tarjeta con red, formato, hora y estado, y abre la pieza', async () => {
    await mezclarEstados()
    const router = montar('/?mes=2026-11&dia=2026-11-24')
    const tarjeta = await screen.findByRole('button', { name: '09:00 Foto en Instagram, falló' })
    expect(within(tarjeta).getByText('Instagram')).toBeInTheDocument()
    expect(within(tarjeta).getByText('Falló')).toBeInTheDocument()
    // El motivo del fallo se lee en la tarjeta.
    expect(
      within(tarjeta).getByText('Zernio rechazó la publicación; revisá el contenido'),
    ).toBeInTheDocument()
    await userEvent.click(tarjeta)
    await waitFor(() => expect(busqueda(router).item).toBeTruthy())
  })

  it('«Confirmando…» y «No se publicó» explican qué pasa', async () => {
    avanzarPieza('prog-5', 'fallida', { error: 'No se publicó' })
    montar('/?mes=2026-11&dia=2026-11-14')
    expect(await screen.findByText(/Estamos confirmando si se publicó/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /viernes 13 de noviembre/ }))
    expect(await screen.findByText(/No se publicó. Podés crearla de nuevo/)).toBeInTheDocument()
  })

  it('un día sin nada dice que no hay publicaciones, piezas programadas ni ideas', async () => {
    montar('/?mes=2026-11&dia=2026-11-11')
    expect(
      await screen.findByText('No hay publicaciones, piezas programadas ni ideas de Fidel.'),
    ).toBeInTheDocument()
  })
})

describe('Detalle de una pieza guardada', () => {
  it('abrir `?item=` de una programada abre su detalle, con el calendario de atrás en pie', async () => {
    prender()
    const history = createMemoryHistory({ initialEntries: ['/?mes=2026-11&item=prog-2'] })
    const router = crearRouter(history)
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    await router.load()
    // Primero se resuelve qué es el id (no estaba en memoria) y después aparece el panel de la pieza.
    const texto = await screen.findByText('Cinco looks para la semana, uno por día. Deslizá.')
    const dialogo = screen.getByRole('dialog')
    expect(dialogo).toContainElement(texto)
    expect(within(dialogo).queryByText(/No encontramos este elemento/)).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Noviembre 2026' })).toBeInTheDocument()
  })
})

describe('«Tu mes» con piezas programadas', () => {
  beforeEach(() => prender())

  it('lo que falló va primero y «Revisar» abre la más próxima', async () => {
    await mezclarEstados()
    const router = montar('/?mes=2026-11')
    // Fallos del mes: prog-5 («No se publicó», 13/11) y la rechazada del 24/11; «Confirmando…» no cuenta.
    const bloque = await screen.findByRole('region', { name: '2 piezas no se publicaron' })
    expect(within(bloque).getAllByRole('listitem')).toHaveLength(2)
    await userEvent.click(within(bloque).getByRole('button', { name: 'Revisar' }))
    await waitFor(() => expect(busqueda(router).item).toBe('prog-5'))
  })

  it('con un solo fallo lo dice en singular', async () => {
    montar('/?mes=2026-11')
    expect(await screen.findByRole('region', { name: '1 pieza no se publicó' })).toBeInTheDocument()
  })

  it('con publicar apagado no hay bloque de fallos ni de próximas', async () => {
    vi.unstubAllEnvs()
    montar('/?mes=2026-11')
    await screen.findByRole('region', { name: 'Sugerencia de Fidel' })
    expect(screen.queryByRole('region', { name: /no se publicó|no se publicaron/ })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Próximas' })).toBeNull()
  })

  it('«Próximas» lista las programadas desde hoy, la más cercana primero, y abre cada una', async () => {
    const router = montar('/?mes=2026-11')
    const bloque = await screen.findByRole('region', { name: 'Próximas' })
    const filas = within(bloque).getAllByRole('listitem')
    expect(filas).toHaveLength(2)
    expect(filas[0]).toHaveTextContent('Carrusel')
    expect(filas[0]).toHaveTextContent('jue 19')
    expect(filas[1]).toHaveTextContent('Video')
    await userEvent.click(within(filas[1]!).getByRole('button'))
    await waitFor(() => expect(busqueda(router).item).toBe('prog-3'))
  })

  it('una programada que ya está publicándose no es «próxima»', async () => {
    await mezclarEstados()
    montar('/?mes=2026-11')
    const bloque = await screen.findByRole('region', { name: 'Próximas' })
    expect(within(bloque).getAllByRole('listitem')).toHaveLength(1)
    expect(within(bloque).getByRole('listitem')).toHaveTextContent('Video')
  })
})

describe('Grilla a todo el alto', () => {
  beforeEach(() => prender())

  it('un día desde hoy ofrece «+» y abre «Nueva publicación» en ese día', async () => {
    const router = montar('/?mes=2026-11')
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Programar una publicación el jueves 19 de noviembre',
      }),
    )
    await waitFor(() => expect(busqueda(router).nueva).toBe(true))
    expect(busqueda(router).dia).toBe('2026-11-19')
  })

  it('hoy también se puede programar, y un día pasado no', async () => {
    montar('/?mes=2026-11')
    expect(
      await screen.findByRole('button', {
        name: 'Programar una publicación el miércoles 18 de noviembre',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Programar una publicación el martes 17 de noviembre/ }),
    ).toBeNull()
  })

  it('con publicar apagado no hay «+» en los días', async () => {
    vi.unstubAllEnvs()
    montar('/?mes=2026-11')
    await screen.findByRole('button', { name: '20:04 Reel en Instagram, publicada' })
    expect(screen.queryByRole('button', { name: /Programar una publicación el/ })).toBeNull()
  })

  it('lo que falló no queda escondido detrás de «+N más»', async () => {
    // El 13/11 ya tiene la fallida de las 12:00; con dos borradores más que salen antes, entran 3.
    for (const h of [9, 10])
      await crearProgramada({
        redId: 'red-ig',
        accion: 'borrador',
        tipo: 'reel',
        medios: [],
        programadaPara: aUtcDesdeBA(2026, 11, 13, h, 0),
      })
    montar('/?mes=2026-11')
    // Sin el orden, la celda mostraría las dos de la mañana y escondería el fallo.
    expect(
      await screen.findByRole('button', { name: '12:00 Foto en Instagram, falló' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '09:00 Reel en Instagram, borrador' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '10:00 Reel en Instagram, borrador' })).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Ver 1 publicación más del viernes 13 de noviembre' }),
    ).toBeInTheDocument()
  })

  it('una programada lleva el reloj junto a la hora y solo dice su estado con texto si no es «Programada»', async () => {
    montar('/?mes=2026-11')
    const programada = await screen.findByRole('button', {
      name: '19:00 Video en TikTok, programada',
    })
    expect(within(programada).queryByText('Programada')).toBeNull()
    expect(within(programada).getByText('19:00')).toBeInTheDocument()
  })
})

describe('Llevar un borrador sin fecha a un día', () => {
  beforeEach(() => prender())

  const celdaDe = async (nombre: string) =>
    (await screen.findByRole('button', { name: new RegExp(`^${nombre}:`) })).closest('li')!
  const soltar = (celda: Element, id: string) => {
    const dataTransfer = {
      types: [TIPO_ARRASTRE, 'text/plain'],
      getData: (tipo: string) => (tipo === TIPO_ARRASTRE ? id : ''),
      dropEffect: '',
    }
    fireEvent.dragOver(celda, { dataTransfer })
    fireEvent.drop(celda, { dataTransfer })
  }

  it('soltarlo sobre un día desde hoy abre su edición con ese día', async () => {
    const router = montar('/?mes=2026-11')
    const celda = await celdaDe('viernes 20 de noviembre')
    await screen.findByRole('region', { name: 'Borradores sin fecha' })
    soltar(celda, 'prog-1')
    await waitFor(() => expect(busqueda(router).item).toBe('prog-1'))
    expect(busqueda(router).programarEn).toBe('2026-11-20')
    expect(busqueda(router).dia).toBe('2026-11-20')
  })

  it('mientras está encima, la celda dice que se puede soltar', async () => {
    montar('/?mes=2026-11')
    const celda = await celdaDe('viernes 20 de noviembre')
    fireEvent.dragOver(celda, { dataTransfer: { types: [TIPO_ARRASTRE], dropEffect: '' } })
    expect(await within(celda).findByText('Soltá para programar')).toBeInTheDocument()
    fireEvent.dragLeave(celda, { relatedTarget: document.body })
    await waitFor(() => expect(within(celda).queryByText('Soltá para programar')).toBeNull())
  })

  it('un día pasado no acepta el borrador', async () => {
    const router = montar('/?mes=2026-11')
    const celda = await celdaDe('martes 17 de noviembre')
    await screen.findByRole('region', { name: 'Borradores sin fecha' })
    soltar(celda, 'prog-1')
    fireEvent.dragOver(celda, { dataTransfer: { types: [TIPO_ARRASTRE], dropEffect: '' } })
    expect(within(celda).queryByText('Soltá para programar')).toBeNull()
    expect(busqueda(router).item).toBeUndefined()
  })

  it('un día de otro mes (relleno de la grilla) no acepta el borrador', async () => {
    const router = montar('/?mes=2026-11')
    await screen.findByRole('region', { name: 'Borradores sin fecha' })
    // El 30/11 es del mes; el 1/12 es relleno y no tiene botón de día.
    const celdas = within(await screen.findByRole('list', { name: 'Días del mes' })).getAllByRole(
      'listitem',
    )
    soltar(celdas[celdas.length - 1]!, 'prog-1')
    expect(busqueda(router).item).toBeUndefined()
  })

  it('con «Elegir día» (teclado y táctil) lleva el borrador al día elegido', async () => {
    const router = montar('/?mes=2026-11')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Elegir día para Reel en Instagram' }),
    )
    const campo = screen.getByLabelText('Día para Reel en Instagram')
    expect(campo).toHaveAttribute('min', '2026-11-18')
    fireEvent.change(campo, { target: { value: '2026-11-25' } })
    await waitFor(() => expect(busqueda(router).item).toBe('prog-1'))
    expect(busqueda(router).programarEn).toBe('2026-11-25')
  })

  it('«Elegir día» ignora un día pasado', async () => {
    const router = montar('/?mes=2026-11')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Elegir día para Reel en Instagram' }),
    )
    fireEvent.change(screen.getByLabelText('Día para Reel en Instagram'), {
      target: { value: '2026-11-10' },
    })
    expect(busqueda(router).item).toBeUndefined()
  })

  it('llevarlo a un día de otro mes cambia de mes', async () => {
    const router = montar('/?mes=2026-11')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Elegir día para Reel en Instagram' }),
    )
    fireEvent.change(screen.getByLabelText('Día para Reel en Instagram'), {
      target: { value: '2026-12-03' },
    })
    await waitFor(() => expect(busqueda(router).mes).toBe('2026-12'))
    expect(busqueda(router).programarEn).toBe('2026-12-03')
  })

  it('abrir otra pieza después no arrastra el día elegido', async () => {
    const router = montar('/?mes=2026-11&item=prog-1&programarEn=2026-11-20')
    await userEvent.click(
      await screen.findByRole('button', { name: '19:00 Video en TikTok, programada' }),
    )
    await waitFor(() => expect(busqueda(router).item).toBe('prog-3'))
    expect(busqueda(router).programarEn).toBeUndefined()
  })

  it('con publicar apagado no se ofrece llevar borradores a un día', async () => {
    vi.unstubAllEnvs()
    montar('/?mes=2026-11')
    await screen.findByRole('button', { name: '20:04 Reel en Instagram, publicada' })
    expect(screen.queryByRole('region', { name: 'Borradores sin fecha' })).toBeNull()
  })

  it('el panel del borrador abre en edición con la fecha puesta (con la app entera)', async () => {
    const history = createMemoryHistory({
      initialEntries: ['/?mes=2026-11&item=prog-1&programarEn=2026-11-20'],
    })
    const router = crearRouter(history)
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    await router.load()
    // Primero se resuelve qué es el id y después aparece el panel del borrador, ya en edición.
    const fecha = await screen.findByLabelText('Fecha')
    expect(within(screen.getByRole('dialog')).getByLabelText('Fecha')).toBe(fecha)
    expect(fecha).toHaveValue('2026-11-20')
  })

  it('sin `programarEn` el borrador abre en su detalle, no en edición', async () => {
    const history = createMemoryHistory({ initialEntries: ['/?mes=2026-11&item=prog-1'] })
    const router = crearRouter(history)
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    await router.load()
    expect(await screen.findByRole('button', { name: /Editar/ })).toBeInTheDocument()
    expect(screen.queryByLabelText('Fecha')).toBeNull()
  })
})

describe('Vista Semana', () => {
  beforeEach(() => prender())

  it('el selector pasa de Mes a Semana y vuelve, y la semana sigue al día elegido', async () => {
    await mezclarEstados()
    const router = montar('/?mes=2026-11&dia=2026-11-19')
    await screen.findByRole('list', { name: 'Días del mes' })
    await userEvent.click(screen.getByRole('button', { name: 'Semana' }))
    await waitFor(() => expect(busqueda(router).vista).toBe('semana'))
    expect(await screen.findByRole('heading', { name: /16–22 de noviembre/ })).toBeInTheDocument()
    const semana = await screen.findByRole('list', { name: 'Semana' })
    expect(within(semana).getAllByRole('listitem')).toHaveLength(7)
    expect(
      await within(semana).findByRole('button', {
        name: '20:00 Carrusel en Instagram, publicando',
      }),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mes' }))
    await waitFor(() => expect(busqueda(router).vista).toBeUndefined())
    expect(await screen.findByRole('list', { name: 'Días del mes' })).toBeInTheDocument()
  })

  it('‹ › mueven de a una semana y llevan el mes y el día con ellos', async () => {
    const router = montar('/?mes=2026-11&dia=2026-11-19&vista=semana')
    await screen.findByRole('heading', { name: /16–22 de noviembre/ })
    await userEvent.click(screen.getByRole('button', { name: 'Semana siguiente' }))
    expect(await screen.findByRole('heading', { name: /23–29 de noviembre/ })).toBeInTheDocument()
    expect(busqueda(router).dia).toBe('2026-11-26')
    await userEvent.click(screen.getByRole('button', { name: 'Semana siguiente' }))
    // Una semana que cruza de mes trae los dos meses.
    expect(await screen.findByRole('heading', { name: /30 nov – 6 dic/ })).toBeInTheDocument()
    expect(busqueda(router).dia).toBe('2026-12-03')
    expect(busqueda(router).mes).toBe('2026-12')
    expect(
      within(screen.getByRole('list', { name: 'Semana' })).getAllByRole('listitem'),
    ).toHaveLength(7)
    await userEvent.click(screen.getByRole('button', { name: 'Semana anterior' }))
    expect(await screen.findByRole('heading', { name: /23–29 de noviembre/ })).toBeInTheDocument()
  })

  it('«+ Programar» está desde hoy; un día pasado no lo tiene', async () => {
    const router = montar('/?mes=2026-11&dia=2026-11-19&vista=semana')
    await screen.findByRole('list', { name: 'Semana' })
    expect(
      screen.queryByRole('button', { name: /Programar una publicación el martes 17 de noviembre/ }),
    ).toBeNull()
    await userEvent.click(
      screen.getByRole('button', { name: 'Programar una publicación el jueves 19 de noviembre' }),
    )
    await waitFor(() => expect(busqueda(router).nueva).toBe(true))
    expect(busqueda(router).dia).toBe('2026-11-19')
  })

  it('soltar un borrador sin fecha sobre un día de la semana abre su edición con ese día', async () => {
    const router = montar('/?mes=2026-11&dia=2026-11-19&vista=semana')
    await screen.findByRole('region', { name: 'Borradores sin fecha' })
    const columna = await screen.findByRole('listitem', { name: 'viernes 20 de noviembre' })
    const dataTransfer = {
      types: [TIPO_ARRASTRE, 'text/plain'],
      getData: (tipo: string) => (tipo === TIPO_ARRASTRE ? 'prog-1' : ''),
      dropEffect: '',
    }
    fireEvent.dragOver(columna, { dataTransfer })
    expect(await within(columna).findByText('Soltá para programar')).toBeInTheDocument()
    fireEvent.drop(columna, { dataTransfer })
    await waitFor(() => expect(busqueda(router).item).toBe('prog-1'))
    expect(busqueda(router).programarEn).toBe('2026-11-20')
  })

  it('«Ver semana» de «Próximas» abre la semana de hoy', async () => {
    const router = montar('/?mes=2026-11')
    await userEvent.click(await screen.findByRole('button', { name: 'Ver semana' }))
    await waitFor(() => expect(busqueda(router).vista).toBe('semana'))
    expect(busqueda(router).dia).toBe('2026-11-18')
  })
})

describe('Vista Semana en pantalla angosta', () => {
  beforeEach(() => {
    prender()
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  const dia = (semana: HTMLElement, name: string) =>
    within(within(semana).getByRole('listitem', { name }))

  it('el selector está a la vista y lleva a la semana en filas, y vuelve al mes', async () => {
    const router = montar('/?mes=2026-11&dia=2026-11-19')
    await screen.findByRole('list', { name: 'Días del mes' })
    await userEvent.click(screen.getByRole('button', { name: 'Semana' }))
    const semana = await screen.findByRole('list', { name: 'Semana' })
    expect(within(semana).getAllByRole('listitem')).toHaveLength(7)
    expect(screen.getByRole('heading', { name: '16–22 nov 2026' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Días del mes' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Mes' }))
    await waitFor(() => expect(busqueda(router).vista).toBeUndefined())
    expect(await screen.findByRole('list', { name: 'Días del mes' })).toBeInTheDocument()
  })

  it('un enlace con vista=semana la abre, y ‹ › mueven de a una, también entre meses', async () => {
    const router = montar('/?mes=2026-11&dia=2026-11-26&vista=semana')
    await screen.findByRole('list', { name: 'Semana' })
    await userEvent.click(screen.getByRole('button', { name: 'Semana siguiente' }))
    expect(await screen.findByRole('heading', { name: '30 nov – 6 dic 2026' })).toBeInTheDocument()
    expect(busqueda(router).mes).toBe('2026-12')
    const semana = await screen.findByRole('list', { name: 'Semana' })
    expect(within(semana).getAllByRole('listitem')).toHaveLength(7)
    await userEvent.click(screen.getByRole('button', { name: 'Semana anterior' }))
    expect(await screen.findByRole('heading', { name: '23–29 nov 2026' })).toBeInTheDocument()
  })

  it('tocar una portada abre su detalle', async () => {
    const router = montar('/?mes=2026-11&dia=2026-11-19&vista=semana')
    const semana = await screen.findByRole('list', { name: 'Semana' })
    await userEvent.click(
      await within(semana).findByRole('button', { name: '19:00 Video en TikTok, programada' }),
    )
    await waitFor(() => expect(busqueda(router).item).toBe('prog-3'))
    expect(busqueda(router).vista).toBe('semana')
  })

  it('el puntito va solo en las publicadas, y el nombre dice el rendimiento', async () => {
    // Una semana que cruza de mes: cada publicada se mide aunque sea del otro mes.
    server.use(
      http.get('*/api/calendario', ({ request }) => {
        const mes = new URL(request.url).searchParams.get('mes')!
        const base = calendarioDelMes('2026-11')
        const pub = base.publicadas[0]!
        const dias = mes === '2026-11' ? [30] : [1, 2]
        return HttpResponse.json({
          ...base,
          mes,
          resumen: { ...base.resumen, medianaAlcance: 100 },
          publicadas: dias.map((d) => ({
            ...pub,
            id: `${mes}-${d}`,
            fecha: aUtcDesdeBA(2026, Number(mes.slice(5)), d, 12, 0),
            alcance: d === 30 ? 300 : d === 1 ? 100 : 20,
          })),
          ideas: [{ ...base.ideas[0]!, id: `idea-${mes}`, fecha: aUtcDesdeBA(2026, 12, 3, 9, 0) }],
        })
      }),
    )
    montar('/?mes=2026-12&dia=2026-12-01&vista=semana')
    const semana = await screen.findByRole('list', { name: 'Semana' })
    const sube = await within(semana).findByRole('button', { name: /publicada, 3× tu mediana/ })
    const normal = within(semana).getByRole('button', { name: /publicada, en tu mediana/ })
    const baja = within(semana).getByRole('button', { name: /publicada, 80% bajo tu mediana/ })
    const clase = (el: HTMLElement) =>
      el.querySelector<HTMLElement>('[data-rendimiento]')?.dataset.rendimiento
    expect([sube, normal, baja].map(clase)).toEqual(['sube', 'normal', 'baja'])
    for (const idea of within(semana).getAllByRole('button', { name: /sugerida/ }))
      expect(clase(idea)).toBeUndefined()
  })

  it('«+» está desde hoy; un día pasado vacío lo dice', async () => {
    const router = montar('/?mes=2026-11&dia=2026-11-19&vista=semana&ocultar=["publicada","idea"]')
    const semana = await screen.findByRole('list', { name: 'Semana' })
    const pasado = dia(semana, 'martes 17 de noviembre')
    expect(pasado.queryByRole('button')).toBeNull()
    expect(pasado.getByText('Nada con estos filtros')).toBeInTheDocument()
    await userEvent.click(
      dia(semana, 'viernes 20 de noviembre').getByRole('button', {
        name: 'Programar una publicación el viernes 20 de noviembre',
      }),
    )
    await waitFor(() => expect(busqueda(router).nueva).toBe(true))
    expect(busqueda(router).dia).toBe('2026-11-20')
  })

  it('los filtros sacan las portadas de ese tipo', async () => {
    montar('/?mes=2026-11&dia=2026-11-19&vista=semana')
    const semana = await screen.findByRole('list', { name: 'Semana' })
    expect(within(semana).getAllByRole('button', { name: /, programada$/ })).not.toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: /^Programadas/ }))
    await waitFor(() =>
      expect(within(semana).queryByRole('button', { name: /, programada$/ })).toBeNull(),
    )
  })

  it('si el otro mes no carga, sus días lo dicen en vez de parecer vacíos', async () => {
    server.use(
      http.get('*/api/calendario', ({ request }) =>
        new URL(request.url).searchParams.get('mes') === '2026-11'
          ? HttpResponse.json({ detalle: 'x' }, { status: 403 })
          : HttpResponse.json(calendarioDelMes('2026-12')),
      ),
    )
    montar('/?mes=2026-12&dia=2026-12-01&vista=semana')
    const semana = await screen.findByRole('list', { name: 'Semana' })
    expect(
      await dia(semana, 'lunes 30 de noviembre').findByText('No pudimos cargar este día'),
    ).toBeInTheDocument()
  })

  it('después de abrir un día del otro mes, «Mes» vuelve al mes de ese día', async () => {
    const router = montar('/?mes=2026-11&dia=2026-12-02&vista=semana')
    await screen.findByRole('list', { name: 'Semana' })
    await userEvent.click(screen.getByRole('button', { name: 'Mes' }))
    expect(await screen.findByRole('heading', { name: 'Diciembre 2026' })).toBeInTheDocument()
    expect(busqueda(router).dia).toBe('2026-12-02')
  })

  it('«Ver semana» de «Próximas» también está', async () => {
    const router = montar('/?mes=2026-11')
    await userEvent.click(await screen.findByRole('button', { name: 'Ver semana' }))
    await waitFor(() => expect(busqueda(router).vista).toBe('semana'))
    expect(await screen.findByRole('list', { name: 'Semana' })).toBeInTheDocument()
  })
})
