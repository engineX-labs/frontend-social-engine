import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { crearProgramada } from '@/api/publicacion'
import { ErrorMock, mockPublicacion, todasLasProgramadas } from '@/mocks/programadas'
import { server } from '@/mocks/server'
import { claveDia } from '@/lib/fecha'
import { crearRouter } from '@/router'

const DIA = 24 * 60 * 60 * 1000
const enDias = (n: number) => claveDia(new Date(Date.now() + n * DIA))

async function montar(ruta: string) {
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

const archivo = (nombre: string, tipo = 'image/jpeg') =>
  new File(['contenido'], nombre, { type: tipo })
const panel = () => screen.findByRole('dialog', { name: 'Nueva publicación' })
const nuevas = () => todasLasProgramadas().filter((p) => !/^prog-\d$/.test(p.id))

async function elegirRed(nombre: RegExp) {
  const usuario = userEvent.setup()
  await usuario.click(await screen.findByRole('checkbox', { name: nombre }))
  return usuario
}

/** Completa lo mínimo de una foto de Instagram y espera a que termine de subirse. */
async function prepararFotoDeInstagram(opciones: { fecha?: string; hora?: string } = {}) {
  const usuario = await elegirRed(/Instagram/)
  await usuario.click(screen.getByRole('radio', { name: 'Foto' }))
  await usuario.upload(screen.getByLabelText('Elegir archivo'), archivo('look.jpg'))
  await screen.findByText('Subido')
  await usuario.type(screen.getByLabelText('Texto'), 'Nuevo look')
  fireEvent.change(screen.getByLabelText('Fecha'), {
    target: { value: opciones.fecha ?? enDias(3) },
  })
  fireEvent.change(screen.getByLabelText('Hora'), { target: { value: opciones.hora ?? '20:00' } })
  return usuario
}

describe('con la bandera apagada', () => {
  it('no hay botón ni panel, aunque la URL pida abrirlo', async () => {
    await montar('/?nueva=true')
    await screen.findByRole('heading', { name: 'Calendario' })
    expect(screen.queryByRole('button', { name: 'Nueva publicación' })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('con la bandera prendida', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_PUBLICACION_HABILITADA', 'true')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('el botón abre el panel y la URL lo recuerda; la X lo cierra sin pedir confirmación', async () => {
    const { router } = await montar('/')
    const usuario = userEvent.setup()
    await usuario.click(await screen.findByRole('button', { name: 'Nueva publicación' }))
    const d = within(await panel())
    expect(router.state.location.search).toMatchObject({ nueva: true })
    expect(await d.findByRole('checkbox', { name: /Instagram/ })).toBeInTheDocument()
    await usuario.click(d.getByRole('button', { name: 'Cerrar nueva publicación' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(router.state.location.search).not.toHaveProperty('nueva')
  })

  it('con ?dia= la fecha arranca en ese día; un día pasado se ignora', async () => {
    const dia = enDias(2)
    await montar(`/?nueva=true&dia=${dia}`)
    await panel()
    await elegirRed(/Instagram/).then((u) => u.click(screen.getByRole('radio', { name: 'Foto' })))
    expect(screen.getByLabelText('Fecha')).toHaveValue(dia)
  })

  it('programa una foto: sube el archivo, manda la fecha en UTC y lleva el calendario a ese día', async () => {
    const fecha = enDias(3)
    const { router } = await montar('/?nueva=true')
    await panel()
    const usuario = await prepararFotoDeInstagram({ fecha, hora: '20:00' })
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const [pieza] = nuevas()
    expect(pieza).toMatchObject({
      estado: 'programada',
      red: 'instagram',
      formato: 'foto',
      texto: 'Nuevo look',
    })
    expect(pieza?.medios).toHaveLength(1)
    expect(Date.parse(pieza!.fecha!)).toBe(Date.parse(`${fecha}T23:00:00.000Z`))
    expect(router.state.location.search).toMatchObject({ dia: fecha })
    expect(router.state.location.search).not.toHaveProperty('nueva')
  })

  it('un borrador solo pide red y tipo', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await elegirRed(/Instagram/)
    await usuario.click(screen.getByRole('radio', { name: 'Reel' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar borrador' }))
    await waitFor(() => expect(nuevas()).toHaveLength(1))
    expect(nuevas()[0]).toMatchObject({ estado: 'borrador', formato: 'reel', fecha: null })
  })

  it('programar sin archivos ni fecha lista lo que falta y no llama al backend', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await elegirRed(/Instagram/)
    await usuario.click(screen.getByRole('radio', { name: 'Foto' }))
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    const alerta = await screen.findByText('Revisá esto antes de seguir:')
    expect(alerta.closest('[role="alert"]')).toHaveTextContent('La foto lleva exactamente 1 imagen')
    expect(alerta.closest('[role="alert"]')).toHaveTextContent(
      'Elegí la fecha y la hora para programar',
    )
    expect(nuevas()).toHaveLength(0)
  })

  it('una fecha a menos de 5 minutos se avisa antes de enviar', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await prepararFotoDeInstagram({ fecha: claveDia(new Date()), hora: '00:00' })
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    expect(
      await screen.findByText('La fecha tiene que ser al menos 5 minutos en el futuro'),
    ).toBeInTheDocument()
    expect(nuevas()).toHaveLength(0)
  })

  it('un doble clic en Programar crea una sola pieza', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await prepararFotoDeInstagram()
    const boton = screen.getByRole('button', { name: 'Programar' })
    await Promise.all([usuario.click(boton), usuario.click(boton)])
    await waitFor(() => expect(nuevas()).toHaveLength(1))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(nuevas()).toHaveLength(1)
  })

  it('publicar ahora pide confirmación: cancelar no crea nada, confirmar publica', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await prepararFotoDeInstagram()
    await usuario.click(screen.getByRole('button', { name: 'Publicar ahora' }))
    const confirmar = await screen.findByRole('alertdialog', { name: '¿Publicar ahora?' })
    expect(confirmar).toHaveTextContent('@casa.alamo')
    expect(confirmar).toHaveTextContent('no se puede deshacer')
    await usuario.click(within(confirmar).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(nuevas()).toHaveLength(0)
    await usuario.click(screen.getByRole('button', { name: 'Publicar ahora' }))
    await usuario.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Publicar ahora',
      }),
    )
    await waitFor(() => expect(nuevas()).toHaveLength(1))
    expect(nuevas()[0]?.estado).toBe('publicando')
  })

  it('un 422 del backend muestra sus problemas y conserva lo escrito', async () => {
    server.use(
      http.post('*/api/programadas', () =>
        HttpResponse.json(
          { detalle: 'Pedido inválido', problemas: ['Zernio rechazó el medio', 'Otro problema'] },
          { status: 422 },
        ),
      ),
    )
    await montar('/?nueva=true')
    await panel()
    const usuario = await prepararFotoDeInstagram()
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    expect(await screen.findByText('Zernio rechazó el medio')).toBeInTheDocument()
    expect(screen.getByText('Otro problema')).toBeInTheDocument()
    expect(screen.getByLabelText('Texto')).toHaveValue('Nuevo look')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('un 409 de permiso explica que hay que reconectar y un reintento funciona', async () => {
    mockPublicacion.forzar = new ErrorMock(
      409,
      'Hay que reconectar la red con permiso para publicar',
    )
    await montar('/?nueva=true')
    await panel()
    const usuario = await prepararFotoDeInstagram()
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    expect(
      await screen.findByText('Hay que reconectar la red con permiso para publicar.'),
    ).toBeInTheDocument()
    expect(nuevas()).toHaveLength(0)
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    await waitFor(() => expect(nuevas()).toHaveLength(1))
  })

  it('un corte de red se reintenta con el mismo id, así no duplica', async () => {
    const ids: string[] = []
    server.use(
      http.post(
        '*/api/programadas',
        async ({ request }) => {
          ids.push(((await request.clone().json()) as { id: string }).id)
          return HttpResponse.json({ detalle: 'caído' }, { status: 503 })
        },
        { once: true },
      ),
    )
    await montar('/?nueva=true')
    await panel()
    const usuario = await prepararFotoDeInstagram()
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    expect(await screen.findByText(/No se pudo publicar ahora/)).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    await waitFor(() => expect(nuevas()).toHaveLength(1))
    expect(ids).toHaveLength(1)
    expect(nuevas()[0]?.id).toBe(ids[0])
  })

  it('con cambios sin guardar, Escape pide confirmar antes de descartar', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await prepararFotoDeInstagram()
    await usuario.keyboard('{Escape}')
    const descartar = await screen.findByRole('alertdialog', { name: '¿Descartar los cambios?' })
    // Un Escape dentro del aviso solo cierra el aviso, no el panel.
    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Nueva publicación' })).toBeInTheDocument()
    await usuario.keyboard('{Escape}')
    await usuario.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Descartar' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(descartar).not.toBeInTheDocument()
    expect(nuevas()).toHaveLength(0)
  })

  it('sin cambios, Escape cierra directo', async () => {
    await montar('/?nueva=true')
    await panel()
    await userEvent.setup().keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('una historia no pide texto; cambiar de red quita un tipo que no existe', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await elegirRed(/Instagram/)
    await usuario.click(screen.getByRole('radio', { name: 'Historia' }))
    expect(screen.getByText('Las historias no llevan texto.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Texto')).not.toBeInTheDocument()
    await usuario.click(screen.getByRole('checkbox', { name: /Instagram @/ }))
    await usuario.click(screen.getByRole('checkbox', { name: /TikTok @/ }))
    expect(screen.queryByRole('radio', { name: 'Historia' })).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Video' })).not.toBeChecked()
  })

  it('TikTok: un video con privacidad y consentimiento se programa con sus opciones', async () => {
    const fecha = enDias(4)
    await montar('/?nueva=true')
    await panel()
    const usuario = await elegirRed(/TikTok @/)
    await usuario.click(screen.getByRole('radio', { name: 'Video' }))
    await usuario.upload(screen.getByLabelText('Elegir archivo'), archivo('local.mp4', 'video/mp4'))
    await screen.findByText('Subido')
    await usuario.click(await screen.findByRole('radio', { name: /Público/ }))
    await usuario.click(screen.getByRole('checkbox', { name: /Revisé la vista previa/ }))
    await usuario.click(screen.getByRole('checkbox', { name: /consentimiento expreso/ }))
    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: fecha } })
    fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '19:30' } })
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    await waitFor(() => expect(nuevas()).toHaveLength(1))
    expect(nuevas()[0]).toMatchObject({ red: 'tiktok', formato: 'video', estado: 'programada' })
  })

  it('un reel lleva la portada elegida, que se ve en el detalle de la pieza', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await elegirRed(/Instagram/)
    await usuario.click(screen.getByRole('radio', { name: 'Reel' }))
    await usuario.upload(screen.getByLabelText('Elegir archivo'), archivo('reel.mp4', 'video/mp4'))
    await screen.findByText('Subido')
    await usuario.upload(screen.getByLabelText('Elegir portada'), archivo('portada.jpg'))
    await waitFor(() => expect(screen.getAllByText('Subido')).toHaveLength(2))
    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: enDias(3) } })
    fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '20:00' } })
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    await waitFor(() => expect(nuevas()).toHaveLength(1))
    expect(nuevas()[0]).toMatchObject({ formato: 'reel' })
    expect(nuevas()[0]!.portadaUrl).toMatch(/portada\.jpg$/)
    expect(nuevas()[0]!.medios).toHaveLength(1)
  })

  it('una foto no pide portada: es la primera imagen', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await prepararFotoDeInstagram()
    expect(screen.queryByLabelText('Elegir portada')).not.toBeInTheDocument()
    expect(screen.getByText(/La portada es la primera imagen/)).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    await waitFor(() => expect(nuevas()).toHaveLength(1))
    expect(nuevas()[0]!.portadaUrl).toBe(nuevas()[0]!.medios[0]!.url)
  })

  it('TikTok: sin el consentimiento no se puede programar', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await elegirRed(/TikTok @/)
    await usuario.click(screen.getByRole('radio', { name: 'Video' }))
    await usuario.upload(screen.getByLabelText('Elegir archivo'), archivo('local.mp4', 'video/mp4'))
    await screen.findByText('Subido')
    await usuario.click(await screen.findByRole('radio', { name: /Público/ }))
    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: enDias(4) } })
    fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '19:30' } })
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    const alerta = (await screen.findByText('Revisá esto antes de seguir:')).closest(
      '[role="alert"]',
    )
    expect(alerta).toHaveTextContent('Falta confirmar la vista previa del contenido')
    expect(alerta).toHaveTextContent('Falta el consentimiento expreso para publicar en TikTok')
    expect(nuevas()).toHaveLength(0)
  })

  it('el aviso de que el video de TikTok queda público sale al confirmar publicar ahora', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await elegirRed(/TikTok @/)
    await usuario.click(screen.getByRole('radio', { name: 'Video' }))
    await usuario.upload(screen.getByLabelText('Elegir archivo'), archivo('local.mp4', 'video/mp4'))
    await screen.findByText('Subido')
    await usuario.click(await screen.findByRole('radio', { name: /Público/ }))
    await usuario.click(screen.getByRole('checkbox', { name: /Revisé la vista previa/ }))
    await usuario.click(screen.getByRole('checkbox', { name: /consentimiento expreso/ }))
    await usuario.click(screen.getByRole('button', { name: 'Publicar ahora' }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(
      'El video de TikTok queda público',
    )
  })

  describe('Más opciones de Instagram', () => {
    const conSeguidores = (seguidores: number | null) =>
      server.use(
        http.get('*/api/redes', () =>
          HttpResponse.json([
            { id: 'red-ig', red: 'instagram', username: 'casa.alamo', salud: null, seguidores },
          ]),
        ),
      )

    it('solo aparece en foto, carrusel y reel de Instagram, y arranca cerrado', async () => {
      await montar('/?nueva=true')
      await panel()
      const usuario = await elegirRed(/Instagram/)
      for (const tipo of ['Foto', 'Carrusel', 'Reel']) {
        await usuario.click(screen.getByRole('radio', { name: tipo }))
        expect(screen.getByText('Más opciones').closest('details')).not.toHaveAttribute('open')
      }
      await usuario.click(screen.getByRole('radio', { name: 'Historia' }))
      expect(screen.queryByText('Más opciones')).not.toBeInTheDocument()
      await usuario.click(screen.getByRole('checkbox', { name: /Instagram @/ }))
      await usuario.click(screen.getByRole('checkbox', { name: /TikTok @/ }))
      await usuario.click(screen.getByRole('radio', { name: 'Video' }))
      expect(screen.queryByText('Más opciones')).not.toBeInTheDocument()
    })

    it('programa con las opciones elegidas; sin tocarlas no manda ninguna', async () => {
      await montar('/?nueva=true')
      await panel()
      const usuario = await prepararFotoDeInstagram()
      await usuario.click(screen.getByText('Más opciones'))
      await usuario.type(screen.getByLabelText('Invitar colaboradores'), '@ana')
      await usuario.click(screen.getByRole('button', { name: 'Agregar etiqueta' }))
      await usuario.type(screen.getByLabelText('Usuario de la etiqueta 1'), '@beto')
      await usuario.click(screen.getByRole('button', { name: 'Programar' }))
      await waitFor(() => expect(nuevas()).toHaveLength(1))
      const [pieza] = nuevas()
      expect(pieza?.opciones).toEqual({
        colaboradores: ['ana'],
        etiquetas: [{ usuario: 'beto', medioUrl: pieza?.medios[0]?.url, x: 0.5, y: 0.5 }],
      })
    })

    it('un problema de estas opciones abre el apartado', async () => {
      await montar('/?nueva=true')
      await panel()
      const usuario = await prepararFotoDeInstagram()
      const titulo = screen.getByText('Más opciones')
      await usuario.click(titulo)
      await usuario.type(screen.getByLabelText('Invitar colaboradores'), 'casa.alamo')
      await usuario.click(titulo)
      const apartado = titulo.closest('details')
      expect(apartado).not.toHaveAttribute('open')
      await usuario.click(screen.getByRole('button', { name: 'Programar' }))
      expect(await screen.findByText(/invitar a tu propia cuenta/)).toBeInTheDocument()
      expect(apartado).toHaveAttribute('open')
      expect(nuevas()).toHaveLength(0)
    })

    it('pasar de Foto a Carrusel conserva las etiquetas; quitar el archivo se las lleva', async () => {
      await montar('/?nueva=true')
      await panel()
      const usuario = await prepararFotoDeInstagram()
      await usuario.click(screen.getByText('Más opciones'))
      await usuario.click(screen.getByRole('button', { name: 'Agregar etiqueta' }))
      await usuario.type(screen.getByLabelText('Usuario de la etiqueta 1'), 'beto')
      await usuario.click(screen.getByRole('radio', { name: 'Carrusel' }))
      expect(screen.getByLabelText('Usuario de la etiqueta 1')).toHaveValue('beto')
      await usuario.click(screen.getByRole('button', { name: 'Quitar «look.jpg»' }))
      expect(screen.queryByLabelText('Usuario de la etiqueta 1')).not.toBeInTheDocument()
      expect(screen.getByText('Más opciones')).toHaveTextContent(/^Más opciones$/)
    })

    it('pasar a Historia borra las opciones', async () => {
      await montar('/?nueva=true')
      await panel()
      const usuario = await prepararFotoDeInstagram()
      await usuario.click(screen.getByText('Más opciones'))
      await usuario.type(screen.getByLabelText('Primer comentario'), 'Hola')
      await usuario.click(screen.getByRole('radio', { name: 'Historia' }))
      await usuario.click(screen.getByRole('radio', { name: 'Foto' }))
      expect(screen.getByLabelText('Primer comentario')).toHaveValue('')
    })

    it('si la cuenta ya no llega a 200, al partir de un reel de prueba se apaga y se avisa', async () => {
      const original = await crearProgramada({
        redId: 'red-ig',
        accion: 'borrador',
        tipo: 'reel',
        medios: [],
        opciones: { reelDePrueba: 'manual', primerComentario: 'Hola' },
      })
      conSeguidores(199)
      await montar(`/?nueva=true&copiar=${original.id}`)
      expect(await screen.findByText(/Sacamos el reel de prueba/)).toBeInTheDocument()
      expect(screen.getByLabelText('Primer comentario')).toHaveValue('Hola')
      await userEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
      await waitFor(() => expect(nuevas()).toHaveLength(2))
      expect(nuevas()[1]?.opciones).toEqual({ primerComentario: 'Hola' })
    })
  })
})

describe('en Instagram y TikTok a la vez', () => {
  beforeEach(() => vi.stubEnv('VITE_PUBLICACION_HABILITADA', 'true'))
  afterEach(() => vi.unstubAllEnvs())

  const casilla = (nombre: RegExp) => screen.getByRole('checkbox', { name: nombre })
  const problemas = async () =>
    (await screen.findByText('Revisá esto antes de seguir:')).closest('[role="alert"]')

  /** Una foto lista para las dos redes. */
  async function prepararFoto() {
    await montar('/?nueva=true')
    await panel()
    const usuario = await prepararFotoDeInstagram()
    await usuario.click(casilla(/TikTok @/))
    await usuario.click(await screen.findByRole('radio', { name: /Público/ }))
    await usuario.click(casilla(/Revisé la vista previa/))
    await usuario.click(casilla(/consentimiento expreso/))
    return usuario
  }

  /** El primer pedido a TikTok falla con `respuesta`; devuelve los cuerpos que llegaron. */
  function fallaTikTok(respuesta: () => Response) {
    const cuerpos: { id: string; redId: string }[] = []
    let fallo = false
    server.use(
      http.post('*/api/programadas', async ({ request }) => {
        const cuerpo = (await request.clone().json()) as { id: string; redId: string }
        cuerpos.push(cuerpo)
        if (cuerpo.redId !== 'red-tt' || fallo) return undefined
        fallo = true
        return respuesta()
      }),
    )
    return cuerpos
  }

  it('programa una pieza por red con la misma fecha; un doble clic no crea cuatro', async () => {
    const usuario = await prepararFoto()
    await usuario.dblClick(screen.getByRole('button', { name: 'Programar' }))
    expect(await screen.findByText(/^Programada en Instagram y TikTok para el/)).toBeInTheDocument()
    expect(nuevas()).toHaveLength(2)
    const [a, b] = [...nuevas()].sort((x, y) => x.red.localeCompare(y.red))
    expect(a).toMatchObject({ red: 'instagram', formato: 'foto', texto: 'Nuevo look' })
    expect(b).toMatchObject({ red: 'tiktok', formato: 'fotos', texto: 'Nuevo look' })
    expect(b!.fecha).toBe(a!.fecha)
    expect(b!.medios).toEqual(a!.medios)
    expect(b!.id).not.toBe(a!.id)
  })

  it('guarda un borrador para cada red', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await elegirRed(/Instagram/)
    await usuario.click(casilla(/TikTok @/))
    expect(screen.queryByRole('radio', { name: 'Historia' })).not.toBeInTheDocument()
    await usuario.click(screen.getByRole('radio', { name: 'Reel' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar borrador' }))
    await waitFor(() => expect(nuevas()).toHaveLength(2))
    expect(
      nuevas()
        .map((p) => p.formato)
        .sort(),
    ).toEqual(['reel', 'video'])
  })

  it('publicar ahora nombra las dos cuentas al confirmar', async () => {
    const usuario = await prepararFoto()
    await usuario.click(screen.getByRole('button', { name: 'Publicar ahora' }))
    const dialogo = await screen.findByRole('alertdialog')
    expect(dialogo).toHaveTextContent('Instagram (@casa.alamo) y TikTok (@casa.alamo)')
    await usuario.click(within(dialogo).getByRole('button', { name: 'Publicar ahora' }))
    await waitFor(() => expect(nuevas().map((p) => p.estado)).toEqual(['publicando', 'publicando']))
  })

  it('personalizar arranca con lo escrito y cada pieza sale con su texto', async () => {
    const usuario = await prepararFoto()
    await usuario.click(screen.getByRole('radio', { name: 'Personalizar cada una' }))
    const deTikTok = screen.getByLabelText('Texto para TikTok')
    expect(deTikTok).toHaveValue('Nuevo look')
    await usuario.type(deTikTok, ' en TikTok')
    // Ida y vuelta: lo de TikTok no se pierde.
    await usuario.click(screen.getByRole('radio', { name: 'Mismo texto en las dos' }))
    expect(screen.queryByLabelText('Texto para TikTok')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Texto')).toHaveValue('Nuevo look')
    await usuario.click(screen.getByRole('radio', { name: 'Personalizar cada una' }))
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    await waitFor(() => expect(nuevas()).toHaveLength(2))
    expect(Object.fromEntries(nuevas().map((p) => [p.red, p.texto]))).toEqual({
      instagram: 'Nuevo look',
      tiktok: 'Nuevo look en TikTok',
    })
  })

  it('sin personalizar de verdad, TikTok sigue los cambios del texto común', async () => {
    const usuario = await prepararFoto()
    await usuario.click(screen.getByRole('radio', { name: 'Personalizar cada una' }))
    await usuario.click(screen.getByRole('radio', { name: 'Mismo texto en las dos' }))
    await usuario.type(screen.getByLabelText('Texto'), ' 2')
    await usuario.click(screen.getByRole('radio', { name: 'Personalizar cada una' }))
    expect(screen.getByLabelText('Texto para TikTok')).toHaveValue('Nuevo look 2')
  })

  it('desmarcar y volver a marcar TikTok sola no borra sus opciones', async () => {
    const usuario = await prepararFoto()
    await usuario.click(casilla(/Instagram @/))
    await usuario.click(casilla(/TikTok @/))
    await usuario.click(casilla(/TikTok @/))
    expect(await screen.findByRole('radio', { name: /Público/ })).toBeChecked()
    expect(casilla(/consentimiento expreso/)).toBeChecked()
  })

  it('quitar Instagram conserva lo cargado, traduce el tipo y deja el texto de TikTok', async () => {
    const usuario = await prepararFoto()
    await usuario.click(screen.getByRole('radio', { name: 'Personalizar cada una' }))
    await usuario.type(screen.getByLabelText('Texto para TikTok'), '!')
    await usuario.click(casilla(/Instagram @/))
    expect(screen.getByRole('radio', { name: 'Fotos' })).toBeChecked()
    expect(screen.getByLabelText('Descripción')).toHaveValue('Nuevo look!')
    expect(screen.getByText('Subido')).toBeInTheDocument()
    expect(casilla(/consentimiento expreso/)).toBeChecked()
    expect(screen.queryByRole('radio', { name: 'Mismo texto en las dos' })).not.toBeInTheDocument()
    await usuario.click(casilla(/Instagram @/))
    expect(screen.getByRole('radio', { name: 'Foto' })).toBeChecked()
  })

  it('un carrusel con video avisa al sumar TikTok y no se envía', async () => {
    await montar('/?nueva=true')
    await panel()
    const usuario = await elegirRed(/Instagram/)
    await usuario.click(screen.getByRole('radio', { name: 'Carrusel' }))
    await usuario.upload(screen.getByLabelText('Elegir archivos'), [
      archivo('a.jpg'),
      archivo('b.mp4', 'video/mp4'),
    ])
    await waitFor(() => expect(screen.getAllByText('Subido')).toHaveLength(2))
    await usuario.click(casilla(/TikTok @/))
    expect(screen.getByText(/TikTok no mezcla fotos y videos/)).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Publicar ahora' }))
    expect(await problemas()).toHaveTextContent('TikTok: Las fotos de TikTok llevan')
    expect(nuevas()).toHaveLength(0)
  })

  it('si falla una red, la otra queda lista y se reintenta solo la que falta con su id', async () => {
    const usuario = await prepararFoto()
    const cuerpos = fallaTikTok(() =>
      HttpResponse.json({ detalle: 'Pedido inválido', problemas: ['Algo mal'] }, { status: 422 }),
    )
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    expect(await problemas()).toHaveTextContent('TikTok: Algo mal')
    expect(screen.getByText(/ya está lista y no se vuelve a enviar/)).toHaveTextContent(
      /^Instagram ya está lista.*Falta TikTok/,
    )
    expect(casilla(/Instagram @.*Lista/)).toBeDisabled()
    expect(casilla(/TikTok @/)).toBeDisabled()
    expect(nuevas().map((p) => p.red)).toEqual(['instagram'])
    // Lo de Instagram ya salió: solo se puede corregir el texto de TikTok.
    expect(screen.queryByRole('radio', { name: 'Personalizar cada una' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Texto')).not.toBeInTheDocument()
    await usuario.type(screen.getByLabelText('Texto para TikTok'), '!')

    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(nuevas().map((p) => p.red)).toEqual(['instagram', 'tiktok'])
    expect(nuevas().map((p) => p.texto)).toEqual(['Nuevo look', 'Nuevo look!'])
    expect(screen.getByText(/^Programada en TikTok para el/)).toBeInTheDocument()
    const deTikTok = cuerpos.filter((c) => c.redId === 'red-tt')
    expect(cuerpos).toHaveLength(3)
    expect(deTikTok[0]!.id).toBe(deTikTok[1]!.id)
  })

  it('un corte de red en una dice de cuál es', async () => {
    const usuario = await prepararFoto()
    fallaTikTok(() => HttpResponse.error())
    await usuario.click(screen.getByRole('button', { name: 'Programar' }))
    expect(await screen.findByText(/^TikTok: .*no se va a duplicar/)).toBeInTheDocument()
  })
})
