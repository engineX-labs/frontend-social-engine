import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { conectar } from '@/mocks/onboarding'
import { fijarRegistro, marcarParaReconectar } from '@/mocks/registro'
import { server } from '@/mocks/server'
import { clerkPrueba } from '@/test/clerk'
import { Acceso } from './Acceso'
import { Entrada } from './Entrada'
import { guardarContexto } from '@/mocks/contexto'
import { PASOS_DE_ENTRADA, type PasoDeEntrada } from './pasosDeEntrada'

function montar(pasos: readonly PasoDeEntrada[] = []) {
  const consultas = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const utilidades = render(
    <QueryClientProvider client={consultas}>
      <Entrada pasos={pasos}>
        <p>el calendario</p>
      </Entrada>
    </QueryClientProvider>,
  )
  return { consultas, ...utilidades }
}

describe('Entrada: un usuario sin comercio', () => {
  beforeEach(() => fijarRegistro('sin_comercio'))

  it('ve la bienvenida, no el aviso de 403 ni el calendario', async () => {
    montar()
    expect(await screen.findByRole('heading', { name: 'Te damos la bienvenida' })).toBeVisible()
    expect(screen.getByLabelText('Nombre de la marca o proyecto')).toBeInTheDocument()
    expect(screen.queryByText(/todavía no tiene un comercio/)).toBeNull()
    expect(screen.queryByText('el calendario')).toBeNull()
  })

  it('mientras carga muestra un estado de carga', () => {
    montar()
    expect(screen.getByRole('status', { name: 'Cargando tu cuenta' })).toBeInTheDocument()
  })

  it('pide el nombre: vacío o de más de 80 caracteres se marca y no se envía', async () => {
    let pedidos = 0
    server.use(
      http.post('*/api/comercio', () => {
        pedidos += 1
        return HttpResponse.json({}, { status: 201 })
      }),
    )
    montar()
    const usuario = userEvent.setup()
    await usuario.click(await screen.findByRole('button', { name: 'Continuar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Escribí el nombre.')
    await usuario.type(screen.getByLabelText('Nombre de la marca o proyecto'), 'x'.repeat(81))
    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Hasta 80 caracteres.')
    expect(pedidos).toBe(0)
  })

  it('crea el comercio con el nombre (sin espacios de más) y queda pendiente de habilitación', async () => {
    let cuerpo: unknown
    server.use(
      http.post('*/api/comercio', async ({ request }) => {
        cuerpo = await request.clone().json()
        return HttpResponse.json(
          { id: 'c1', nombre: 'Panadería Sol', estado: 'pending_approval' },
          { status: 201 },
        )
      }),
    )
    montar()
    const usuario = userEvent.setup()
    await usuario.type(
      await screen.findByLabelText('Nombre de la marca o proyecto'),
      '  Panadería Sol ',
    )
    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(
      await screen.findByRole('heading', { name: 'Cuenta pendiente de habilitación' }),
    ).toBeVisible()
    expect(cuerpo).toEqual({ nombre: 'Panadería Sol' })
  })

  it('si falla crear el comercio lo avisa y deja reintentar', async () => {
    server.use(
      http.post('*/api/comercio', () => HttpResponse.json({ detalle: 'x' }, { status: 500 })),
    )
    montar()
    const usuario = userEvent.setup()
    await usuario.type(await screen.findByLabelText('Nombre de la marca o proyecto'), 'Sol')
    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText('No pudimos guardar el nombre. Probá de nuevo.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()
  })
})

describe('Entrada: según el estado del comercio', () => {
  it('ready_for_oauth: el asistente se abre solo, con Instagram y TikTok', async () => {
    fijarRegistro('ready_for_oauth')
    montar()
    expect(await screen.findByRole('heading', { name: 'Conectá tus redes' })).toBeVisible()
    expect(await screen.findByRole('button', { name: 'Conectar Instagram' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Conectar TikTok' })).toBeEnabled()
    expect(screen.queryByText('el calendario')).toBeNull()
  })

  it('completed: el calendario de siempre, sin pantallas de entrada', async () => {
    fijarRegistro('completed')
    montar()
    expect(await screen.findByText('el calendario')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salir' })).toBeNull()
  })

  it('el asistente no se cierra solo al conectar la primera red', async () => {
    fijarRegistro('ready_for_oauth')
    conectar({ plataforma: 'instagram' }) // quedó sin resolver: el asistente lo retoma
    montar()
    expect(await screen.findByText('Listo: conectamos tu red.')).toBeVisible()
    expect(screen.queryByText('el calendario')).toBeNull()
    await userEvent.click(await screen.findByRole('button', { name: 'Ir al calendario' }))
    expect(await screen.findByText('el calendario')).toBeInTheDocument()
  })

  it('un error al cargar la cuenta ofrece reintentar', async () => {
    let falla = true
    server.use(
      http.get('*/api/yo', () =>
        falla
          ? HttpResponse.json({ detalle: 'x' }, { status: 500 })
          : HttpResponse.json({ comercio: null }),
      ),
    )
    montar()
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tu cuenta')
    falla = false
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('heading', { name: 'Te damos la bienvenida' })).toBeVisible()
  })

  it('un 401 de /api/yo cierra la sesión y vuelve al ingreso, con la caché vacía', async () => {
    server.use(http.get('*/api/yo', () => HttpResponse.json({ detalle: 'x' }, { status: 401 })))
    const consultas = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    consultas.setQueryData(['calendario', '2026-11'], { de: 'otro usuario' })
    render(
      <QueryClientProvider client={consultas}>
        <Acceso clave="pk_test_de_prueba">
          <Entrada>
            <p>el calendario</p>
          </Entrada>
        </Acceso>
      </QueryClientProvider>,
    )
    expect(await screen.findByTestId('clerk-sign-in')).toBeInTheDocument()
    expect(clerkPrueba.signOut).toHaveBeenCalledTimes(1)
    expect(screen.getByText(/Tu sesión venció/)).toBeInTheDocument()
    expect(consultas.getQueryData(['calendario', '2026-11'])).toBeUndefined()
  })

  it('«Salir» cierra la sesión', async () => {
    fijarRegistro('pending_approval')
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Salir' }))
    expect(clerkPrueba.signOut).toHaveBeenCalledTimes(1)
  })
})

describe('Entrada: al volver del OAuth', () => {
  afterEach(() => window.history.replaceState(null, '', '/'))
  const volver = (conexionId: string) =>
    window.history.replaceState(null, '', `/?conexion=${conexionId}`)

  it('muestra el resultado, limpia la URL y después deja ir al calendario', async () => {
    fijarRegistro('ready_for_oauth')
    volver(conectar({ plataforma: 'instagram' }).conexionId)
    montar()
    expect(await screen.findByText('Listo: conectamos tu red.')).toBeVisible()
    expect(window.location.search).toBe('')
    expect(screen.queryByText('el calendario')).toBeNull()
    await userEvent.click(await screen.findByRole('button', { name: 'Ir al calendario' }))
    expect(await screen.findByText('el calendario')).toBeInTheDocument()
  })

  it('con una cuenta completa que reconectó una red también muestra el resultado', async () => {
    fijarRegistro('completed')
    marcarParaReconectar('instagram')
    volver(conectar({ plataforma: 'instagram', reconectarRedId: 'red-ig' }).conexionId)
    montar()
    expect(await screen.findByText('Listo: volvimos a conectar tu red.')).toBeVisible()
    await userEvent.click(await screen.findByRole('button', { name: 'Ir al calendario' }))
    expect(await screen.findByText('el calendario')).toBeInTheDocument()
  })

  it('si volvió con un error lo dice y no ofrece seguir sin redes', async () => {
    fijarRegistro('ready_for_oauth')
    window.history.replaceState(null, '', '/?error=access_denied')
    montar()
    expect(await screen.findByText(/No se conectó la red: cancelaste/)).toBeVisible()
    await waitFor(() => expect(window.location.search).toBe(''))
    expect(screen.queryByRole('button', { name: 'Ir al calendario' })).toBeNull()
    expect(await screen.findByRole('button', { name: 'Conectar Instagram' })).toBeEnabled()
  })
})

describe('Entrada: pasos extra (punto de extensión del cuestionario)', () => {
  let pasoListo = false
  const PasoPendiente: PasoDeEntrada = ({ comercio, children }) =>
    pasoListo ? children : <p>Paso extra de {comercio.nombre}</p>
  afterEach(() => {
    pasoListo = false
  })

  it('sin pasos (hoy) no cambia nada', async () => {
    fijarRegistro('completed')
    montar([])
    expect(await screen.findByText('el calendario')).toBeInTheDocument()
  })

  it('un paso pendiente va después de la bienvenida y antes del estado de la cuenta', async () => {
    fijarRegistro('pending_approval')
    montar([PasoPendiente])
    expect(await screen.findByText('Paso extra de Casa Álamo')).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Cuenta pendiente de habilitación' })).toBeNull()
  })

  it('con el paso completo sigue la pantalla del estado', async () => {
    fijarRegistro('pending_approval')
    pasoListo = true
    montar([PasoPendiente])
    expect(
      await screen.findByRole('heading', { name: 'Cuenta pendiente de habilitación' }),
    ).toBeVisible()
  })

  it('sin comercio la bienvenida va primero: los pasos no se ven', async () => {
    fijarRegistro('sin_comercio')
    montar([PasoPendiente])
    expect(await screen.findByRole('heading', { name: 'Te damos la bienvenida' })).toBeVisible()
    expect(screen.queryByText(/Paso extra/)).toBeNull()
  })
})

describe('Entrada: el cuestionario de contexto (paso real)', () => {
  const rubroYObjetivo = { rubro: 'gastronomia', objetivo: 'seguidores' }

  const siguiente = () => userEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
  const escribir = async (texto: string) => {
    await userEvent.type(await screen.findByRole('textbox'), texto)
    await siguiente()
  }

  /** Contesta las nueve preguntas y aprieta «Terminar». */
  async function contestarTodo() {
    await userEvent.click(await screen.findByRole('radio', { name: 'Gastronomía' }))
    await siguiente()
    await userEvent.click(await screen.findByRole('radio', { name: 'Ganar seguidores' }))
    await siguiente()
    await escribir('Pan')
    await escribir('Rosario')
    await escribir('Familias')
    await userEvent.click(await screen.findByRole('radio', { name: 'Yo' }))
    await siguiente()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Fotos de producto' }))
    await siguiente()
    await userEvent.click(await screen.findByRole('radio', { name: 'Cercano' }))
    await siguiente()
    await userEvent.type(await screen.findByRole('textbox'), 'Política')
    await userEvent.click(screen.getByRole('button', { name: 'Terminar' }))
  }

  it('con el cuestionario pendiente va después de la bienvenida y antes del calendario', async () => {
    fijarRegistro('completed')
    montar(PASOS_DE_ENTRADA)
    expect(await screen.findByText(/rubro/i)).toBeInTheDocument()
    expect(screen.queryByText('el calendario')).toBeNull()
  })

  it('al terminarlo deja seguir al calendario', async () => {
    fijarRegistro('completed')
    montar(PASOS_DE_ENTRADA)
    await contestarTodo()
    expect(await screen.findByText('el calendario')).toBeInTheDocument()
  })

  it('si ya lo contestó no lo vuelve a mostrar', async () => {
    guardarContexto({ respuestas: rubroYObjetivo })
    fijarRegistro('completed')
    montar(PASOS_DE_ENTRADA)
    expect(await screen.findByText('el calendario')).toBeInTheDocument()
  })

  it('también se contesta mientras la cuenta está pendiente', async () => {
    fijarRegistro('pending_approval')
    montar(PASOS_DE_ENTRADA)
    expect(await screen.findByText(/rubro/i)).toBeInTheDocument()
    await contestarTodo()
    expect(await screen.findByRole('heading', { name: /pendiente de habilitación/ })).toBeVisible()
  })
})
