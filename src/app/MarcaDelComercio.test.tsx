import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { yoQuery, type ComercioPropio, type Marca } from '@/api/registro'
import { server } from '@/mocks/server'
import { crearRouter } from '@/router'
import { clerkPrueba } from '@/test/clerk'
import { MenuCuenta } from './MenuCuenta'

const FOTO = '/api/marca/foto/red-ig?c=c1&vence=9999999999&firma=f&v=aaaa'
const MARCA: Marca = {
  fotoUrl: FOTO,
  fotoVersion: 'aaaa',
  redPrincipal: {
    plataforma: 'instagram',
    username: 'rusticooliva',
    perfilUrl: 'https://instagram.com/rusticooliva',
  },
}

let marca: Marca
let nombre: string
const comercio = (): ComercioPropio => ({
  id: 'c1',
  nombre,
  estado: 'completed',
  contexto: 'completo',
  marca,
})
let descargas = 0

beforeEach(() => {
  marca = MARCA
  nombre = 'Rústico Oliva'
  descargas = 0
  server.use(
    http.get('*/api/yo', () => HttpResponse.json({ comercio: comercio() })),
    http.patch('*/api/comercio', async ({ request }) => {
      nombre = ((await request.json()) as { nombre: string }).nombre.trim()
      return HttpResponse.json(comercio())
    }),
    http.get('*/api/marca/foto/:id', () => {
      descargas += 1
      return new HttpResponse(new Uint8Array([0xff, 0xd8, 0xff]), {
        headers: { 'Content-Type': 'image/jpeg' },
      })
    }),
  )
})

function montar(ruta = '/') {
  const router = crearRouter(createMemoryHistory({ initialEntries: [ruta] }))
  const consultas = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={consultas}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { router, consultas }
}

/** El menú solo, dentro de un router mínimo: sin comercio. */
function MenuCuentaSuelto() {
  const raiz = createRootRoute({ component: () => <MenuCuenta comercio={null} /> })
  return <RouterProvider router={createRouter({ routeTree: raiz }) as never} />
}

const subidas = () => clerkPrueba.usuario.setProfileImage

describe('la marca en la cabecera', () => {
  it('muestra un solo perfil, con el logo y el nombre del comercio, y lleva al perfil de marca', async () => {
    const { router } = montar('/')
    const chip = await screen.findByRole('button', { name: 'Tu cuenta, Rústico Oliva' })
    expect(chip.querySelector('img')).toHaveAttribute('src', expect.stringContaining(FOTO))
    expect(chip.closest('header')!.querySelectorAll('img')).toHaveLength(1)
    await userEvent.click(chip)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Perfil de marca' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/perfil'))
  })

  it('sin foto muestra las iniciales', async () => {
    marca = { ...MARCA, fotoUrl: null, fotoVersion: null }
    montar('/')
    const chip = await screen.findByRole('button', { name: 'Tu cuenta, Rústico Oliva' })
    expect(within(chip).getByText('RO')).toBeInTheDocument()
    expect(chip.querySelector('img')).toBeNull()
  })

  it('pone el nombre en la pestaña del navegador', async () => {
    montar('/')
    await waitFor(() => expect(document.title).toBe('Rústico Oliva · social engine'))
  })

  it('el menú abre la cuenta de Clerk y cierra la sesión', async () => {
    montar('/')
    const chip = await screen.findByRole('button', { name: 'Tu cuenta, Rústico Oliva' })
    await userEvent.click(chip)
    expect(screen.getAllByRole('menuitem').map((b) => b.textContent)).toEqual([
      'Perfil de marca',
      'Administrar cuenta',
      'Cerrar sesión',
    ])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Administrar cuenta' }))
    expect(clerkPrueba.openUserProfile).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).toBeNull()
    await userEvent.click(chip)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
    expect(clerkPrueba.signOut).toHaveBeenCalledTimes(1)
  })

  it('el menú se maneja con el teclado y se cierra al tocar afuera', async () => {
    montar('/')
    const chip = await screen.findByRole('button', { name: 'Tu cuenta, Rústico Oliva' })
    chip.focus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('menuitem', { name: 'Perfil de marca' })).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    expect(screen.getByRole('menuitem', { name: 'Cerrar sesión' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Administrar cuenta' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(chip).toHaveFocus()
    await userEvent.click(chip)
    await userEvent.click(document.body)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('sin saber todavía el comercio igual se puede cerrar sesión', async () => {
    render(<MenuCuentaSuelto />)
    await userEvent.click(await screen.findByRole('button', { name: 'Tu cuenta' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
    expect(clerkPrueba.signOut).toHaveBeenCalledTimes(1)
  })
})

describe('la foto de Instagram como foto de Clerk', () => {
  it('la sube siempre, aunque el usuario ya tuviera otra, y recuerda la versión subida', async () => {
    montar('/')
    await waitFor(() => expect(subidas()).toHaveBeenCalledTimes(1))
    const [{ file }] = subidas().mock.calls[0] as unknown as [{ file: Blob }]
    expect(file.type).toBe('image/jpeg')
    await waitFor(() =>
      expect(localStorage.getItem('marca:foto-en-clerk:user_de_prueba')).toBe('aaaa'),
    )
  })

  it('no la vuelve a subir mientras la foto sea la misma', async () => {
    localStorage.setItem('marca:foto-en-clerk:user_de_prueba', 'aaaa')
    montar('/')
    await screen.findByRole('button', { name: 'Tu cuenta, Rústico Oliva' })
    expect(descargas).toBe(0)
    expect(subidas()).not.toHaveBeenCalled()
  })

  it('la sube de nuevo cuando la foto de Instagram cambió', async () => {
    localStorage.setItem('marca:foto-en-clerk:user_de_prueba', 'vieja')
    montar('/')
    await waitFor(() => expect(subidas()).toHaveBeenCalledTimes(1))
    expect(localStorage.getItem('marca:foto-en-clerk:user_de_prueba')).toBe('aaaa')
  })

  it('sin copia de la foto en el backend no sube nada', async () => {
    marca = { ...MARCA, fotoUrl: null, fotoVersion: null }
    montar('/')
    await screen.findByRole('button', { name: 'Tu cuenta, Rústico Oliva' })
    expect(subidas()).not.toHaveBeenCalled()
  })

  it('si Clerk rechaza la foto no rompe la app y no la da por subida', async () => {
    subidas().mockRejectedValueOnce(new Error('Clerk caído'))
    montar('/')
    await waitFor(() => expect(subidas()).toHaveBeenCalledTimes(1))
    expect(
      await screen.findByRole('button', { name: 'Tu cuenta, Rústico Oliva' }),
    ).toBeInTheDocument()
    expect(localStorage.getItem('marca:foto-en-clerk:user_de_prueba')).toBeNull()
  })

  it('si el backend no da la imagen (404) no sube nada', async () => {
    server.use(http.get('*/api/marca/foto/:id', () => new HttpResponse(null, { status: 404 })))
    montar('/')
    await screen.findByRole('button', { name: 'Tu cuenta, Rústico Oliva' })
    await new Promise((r) => setTimeout(r, 50))
    expect(subidas()).not.toHaveBeenCalled()
    expect(localStorage.getItem('marca:foto-en-clerk:user_de_prueba')).toBeNull()
  })

  it('con otra versión de la foto en la misma sesión, la sube otra vez', async () => {
    const { consultas } = montar('/')
    await waitFor(() => expect(subidas()).toHaveBeenCalledTimes(1))
    marca = { ...MARCA, fotoVersion: 'bbbb' }
    await consultas.invalidateQueries({ queryKey: yoQuery().queryKey })
    await waitFor(() => expect(subidas()).toHaveBeenCalledTimes(2))
    expect(localStorage.getItem('marca:foto-en-clerk:user_de_prueba')).toBe('bbbb')
  })
})

describe('Perfil de marca: el encabezado', () => {
  it('muestra el logo, el nombre y el usuario de la red con su link', async () => {
    montar('/perfil')
    const titulo = await screen.findByRole('heading', { name: 'Perfil de marca', level: 1 })
    const encabezado = titulo.closest('header')!
    expect(await within(encabezado).findByText('Rústico Oliva')).toBeInTheDocument()
    expect(encabezado.querySelector('img')).not.toBeNull()
    const link = within(encabezado).getByRole('link', { name: /@rusticooliva/ })
    expect(link).toHaveAttribute('href', 'https://instagram.com/rusticooliva')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('sin link al perfil muestra el usuario como texto', async () => {
    marca = { ...MARCA, redPrincipal: { ...MARCA.redPrincipal!, perfilUrl: null } }
    montar('/perfil')
    expect(await screen.findByText(/@rusticooliva/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /@rusticooliva/ })).toBeNull()
  })

  it('se puede cambiar el nombre y se ve en la cabecera y en la pestaña', async () => {
    montar('/perfil')
    await userEvent.click(await screen.findByRole('button', { name: 'Cambiar nombre' }))
    const campo = screen.getByLabelText('Nombre de la marca')
    expect(campo).toHaveValue('Rústico Oliva')
    await userEvent.clear(campo)
    await userEvent.type(campo, 'Rústico Oliva Regionales')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(
      await screen.findByRole('button', { name: 'Tu cuenta, Rústico Oliva Regionales' }),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Nombre de la marca')).toBeNull()
    expect(document.title).toBe('Rústico Oliva Regionales · social engine')
  })

  it('no deja guardar un nombre vacío ni muy largo, y se puede cancelar', async () => {
    montar('/perfil')
    await userEvent.click(await screen.findByRole('button', { name: 'Cambiar nombre' }))
    const campo = screen.getByLabelText('Nombre de la marca')
    await userEvent.clear(campo)
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Escribí el nombre.')
    await userEvent.type(campo, 'x'.repeat(81))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Hasta 80 caracteres.')
    expect(nombre).toBe('Rústico Oliva')
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Nombre de la marca')).toBeNull()
    expect(screen.getByText('Rústico Oliva', { selector: 'p' })).toBeInTheDocument()
  })

  it('si el backend falla al guardar avisa y deja el formulario abierto', async () => {
    server.use(http.patch('*/api/comercio', () => HttpResponse.json({}, { status: 500 })))
    montar('/perfil')
    await userEvent.click(await screen.findByRole('button', { name: 'Cambiar nombre' }))
    await userEvent.type(screen.getByLabelText('Nombre de la marca'), ' 2')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cambiar el nombre')
    expect(screen.getByLabelText('Nombre de la marca')).toBeInTheDocument()
  })
})
