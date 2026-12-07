import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import type { PaginaDelFeed, PublicacionFeed } from '@/domain/feed'
import { FEED, PAGINA_DEMO } from '@/mocks/feed'
import { server } from '@/mocks/server'
import { crearRouter } from '@/router'

async function montar(ruta = '/feed') {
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

const cuadros = async () => within(await screen.findByRole('list', { name: 'Publicaciones' }))
const todos = async () => (await cuadros()).getAllByRole('button')

const PORTADA = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E'

const pub = (extra: Partial<PublicacionFeed> = {}): PublicacionFeed => ({
  id: 'x1',
  red: 'instagram',
  formato: 'Foto',
  fecha: '2026-11-10T15:00:00Z',
  copy: 'Hola',
  portadaUrl: null,
  urlPublicacion: null,
  alcance: 10,
  interacciones: 2,
  ...extra,
})
const pagina = (
  publicaciones: PublicacionFeed[],
  siguiente: string | null = null,
): PaginaDelFeed => ({
  publicaciones,
  siguiente,
})

describe('feed de publicaciones', () => {
  it('mezcla las redes y marca de cuál es cada una y qué formato tiene', async () => {
    await montar()
    const botones = await todos()
    // La primera página trae las más nuevas, de las dos redes, en el orden del backend.
    expect(botones).toHaveLength(PAGINA_DEMO)
    const etiquetas = botones.map((b) => b.getAttribute('aria-label'))
    expect(etiquetas.some((e) => e?.startsWith('Video de TikTok'))).toBe(true)
    expect(etiquetas.some((e) => e?.startsWith('Reel de Instagram'))).toBe(true)
    expect(etiquetas.some((e) => e?.startsWith('Carrusel de Instagram'))).toBe(true)
  })

  it('cada cuadro se anuncia con formato, red y día', async () => {
    server.use(
      http.get('*/api/feed', () =>
        HttpResponse.json(pagina([pub({ formato: 'Reel', red: 'tiktok', id: 'a' })])),
      ),
    )
    await montar()
    expect(
      await screen.findByRole('button', { name: /^Reel de TikTok del .*10 de noviembre/ }),
    ).toBeInTheDocument()
  })

  it('pagina con el cursor y no repite publicaciones', async () => {
    await montar()
    expect(await todos()).toHaveLength(PAGINA_DEMO)
    await userEvent.click(screen.getByRole('button', { name: 'Cargar más' }))
    await waitFor(async () => expect(await todos()).toHaveLength(FEED.length))
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument()
  })

  it('filtra por red, y queda en la URL', async () => {
    const { router } = await montar()
    await todos()
    await userEvent.click(screen.getByRole('button', { name: 'TikTok' }))
    await waitFor(async () => {
      const botones = await todos()
      expect(botones.every((b) => /de TikTok/.test(b.getAttribute('aria-label') ?? ''))).toBe(true)
    })
    expect(router.state.location.search).toMatchObject({ red: 'tiktok' })
    expect(screen.getByRole('button', { name: 'TikTok' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Todas' }))
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('red'))
  })

  it('abre con el filtro de la URL', async () => {
    await montar('/feed?red=instagram')
    const botones = await todos()
    expect(botones.every((b) => /de Instagram/.test(b.getAttribute('aria-label') ?? ''))).toBe(true)
  })

  it('la cabecera muestra la foto de la marca y las cifras de cada red', async () => {
    await montar()
    const cabecera = within(await screen.findByRole('region', { name: 'Perfil' }))
    expect(await cabecera.findByRole('link', { name: /@casa_alamo/ })).toHaveAttribute(
      'href',
      'https://www.instagram.com/casa_alamo/',
    )
    expect(cabecera.getByRole('link', { name: /@casaalamo/ })).toBeInTheDocument()
    expect(cabecera.getByText('1.284')).toBeInTheDocument()
    expect(cabecera.getAllByText(/publicaciones/).length).toBe(2)
  })

  it('sin seguidores todavía, la cabecera no inventa el número', async () => {
    server.use(
      http.get('*/api/feed/cabecera', () =>
        HttpResponse.json({
          redes: [
            {
              red: 'tiktok',
              username: 'solo',
              perfilUrl: null,
              publicaciones: 1,
              seguidores: null,
            },
          ],
        }),
      ),
    )
    await montar()
    const cabecera = within(await screen.findByRole('region', { name: 'Perfil' }))
    expect(await cabecera.findByText('@solo')).toBeInTheDocument()
    expect(cabecera.getByText('publicación')).toBeInTheDocument()
    expect(cabecera.queryByText(/seguidor/)).not.toBeInTheDocument()
  })

  it('estado vacío', async () => {
    server.use(http.get('*/api/feed', () => HttpResponse.json(pagina([]))))
    await montar()
    expect(
      await screen.findByText('Todavía no hay publicaciones sincronizadas.'),
    ).toBeInTheDocument()
  })

  it('error: avisa y deja reintentar', async () => {
    let falla = true
    server.use(
      http.get('*/api/feed', () =>
        falla
          ? HttpResponse.json({ detalle: 'caído' }, { status: 500 })
          : HttpResponse.json(pagina([pub()])),
      ),
    )
    await montar()
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    falla = false
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('button', { name: /^Foto de Instagram/ })).toBeInTheDocument()
  })

  it('una publicación sin cifras ni portada igual se ve, sin números inventados', async () => {
    server.use(
      http.get('*/api/feed', () =>
        HttpResponse.json(pagina([pub({ alcance: null, interacciones: null })])),
      ),
    )
    await montar()
    const b = await screen.findByRole('button', { name: /^Foto de Instagram/ })
    expect(b).not.toHaveTextContent(/alcance/)
    expect(within(b).getByLabelText('Sin portada')).toBeInTheDocument()
  })

  it('la red y el formato se distinguen con íconos: la foto no lleva el del formato', async () => {
    server.use(
      http.get('*/api/feed', () =>
        HttpResponse.json(
          pagina([
            pub({ id: 'f', formato: 'Foto', portadaUrl: PORTADA }),
            pub({ id: 'c', formato: 'Carrusel', portadaUrl: PORTADA }),
            pub({ id: 'r', formato: 'Reel', portadaUrl: PORTADA }),
          ]),
        ),
      ),
    )
    await montar()
    const botones = await todos()
    // Red + formato en el carrusel y el reel; solo la red en la foto.
    expect(botones.map((b) => b.querySelectorAll('svg').length)).toEqual([1, 2, 2])
  })

  it('tocar un cuadro abre el panel de detalle con la red real, y Escape lo cierra', async () => {
    const { router } = await montar()
    await userEvent.click((await screen.findAllByRole('button', { name: /^Video de TikTok/ }))[0]!)
    const panel = within(await screen.findByRole('dialog'))
    expect(router.state.location.pathname).toBe('/feed')
    expect(await panel.findByTestId('red-de-la-publicacion')).toHaveTextContent('TikTok')
    expect(router.state.location.search).toHaveProperty('item')
    expect(panel.queryByRole('button', { name: /Preguntarle a Fidel/ })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe('/feed')
    expect(router.state.location.search).not.toHaveProperty('item')
  })

  it('una publicación sin cifras se abre en el panel y dice que no hay métricas', async () => {
    await montar('/feed?item=nueva-1')
    const panel = within(await screen.findByRole('dialog'))
    expect(await panel.findByText('Sin métricas todavía')).toBeInTheDocument()
    expect(panel.queryByText('Contra tu mediana de alcance')).not.toBeInTheDocument()
    expect(panel.getByRole('link', { name: /Ver en Instagram/ })).toHaveAttribute(
      'href',
      'https://www.instagram.com/p/demo-nueva/',
    )
  })

  it('con cifras, el panel enlaza al post en la red', async () => {
    await montar('/feed?item=tk-1')
    const panel = within(await screen.findByRole('dialog'))
    expect(await panel.findByRole('link', { name: /Ver en TikTok/ })).toHaveAttribute(
      'href',
      expect.stringContaining('tiktok.com'),
    )
  })

  it('el calendario sigue abriendo su detalle con Fidel', async () => {
    await montar('/?item=pub-1')
    const panel = within(await screen.findByRole('dialog'))
    expect(await panel.findByRole('button', { name: /Preguntarle a Fidel/ })).toBeInTheDocument()
  })
})
