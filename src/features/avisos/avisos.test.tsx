import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { fijarInforme } from '@/mocks/informe'
import { server } from '@/mocks/server'
import { fijarWhatsapp, whatsappGuardado } from '@/mocks/whatsapp'
import { crearRouter } from '@/router'

function montar(ruta = '/perfil') {
  const router = crearRouter(createMemoryHistory({ initialEntries: [ruta] }))
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const TEL = '5493515551234'
const interruptor = () => screen.findByRole('switch', { name: /Avisarme por WhatsApp/ })
const boton = (name: string) => screen.getByRole('button', { name })

async function escribir(numero: string) {
  await userEvent.type(screen.getByRole('textbox', { name: 'Tu celular' }), numero)
  await userEvent.click(screen.getByRole('checkbox', { name: /Acepto recibir/ }))
  await userEvent.click(boton('Continuar'))
}

beforeEach(() => vi.stubEnv('VITE_WHATSAPP_HABILITADO', undefined))
afterEach(() => vi.unstubAllEnvs())

describe('Avisos por WhatsApp', () => {
  it('no guarda nada hasta confirmar el número en el paso de revisión', async () => {
    montar()
    const sw = await interruptor()
    expect(sw).not.toBeChecked()
    await userEvent.click(sw)
    await escribir('351 555 1234')
    const revisar = within(screen.getByRole('group', { name: '¿Está bien este número?' }))
    expect(revisar.getByText('+54 9 351555 1234')).toBeInTheDocument()
    expect(whatsappGuardado()).toBeNull()

    await userEvent.click(boton('Sí, activar'))
    expect(await screen.findByText('Listo, activamos los avisos.')).toBeInTheDocument()
    expect(whatsappGuardado()).toEqual({ telefono: TEL, baja: false })
    expect(await interruptor()).toBeChecked()
    expect(screen.getByText(/al número terminado en 1234/)).toBeInTheDocument()
  })

  it('«Corregir» vuelve con lo escrito', async () => {
    montar()
    await userEvent.click(await interruptor())
    await escribir('351 555 1234')
    await userEvent.click(boton('Corregir'))
    expect(screen.getByRole('textbox', { name: 'Tu celular' })).toHaveValue('351 555 1234')
    expect(screen.getByRole('checkbox', { name: /Acepto recibir/ })).toBeChecked()
    expect(whatsappGuardado()).toBeNull()
  })

  it('sin aceptar no deja seguir, y la casilla arranca sin marcar', async () => {
    montar()
    await userEvent.click(await interruptor())
    expect(screen.getByRole('checkbox', { name: /Acepto recibir/ })).not.toBeChecked()
    await userEvent.type(screen.getByRole('textbox', { name: 'Tu celular' }), '3515551234{Enter}')
    expect(boton('Continuar')).toBeDisabled()
    expect(screen.queryByText('¿Está bien este número?')).not.toBeInTheDocument()
  })

  it('un número con el 15 se avisa en el campo', async () => {
    montar()
    await userEvent.click(await interruptor())
    await escribir('351 15 555 1234')
    expect(screen.getByRole('alert')).toHaveTextContent('sin el 15')
    expect(screen.getByRole('textbox', { name: 'Tu celular' })).toBeInvalid()
  })

  it('un 422 del servidor se muestra tal cual', async () => {
    server.use(
      http.put('*/api/whatsapp', () =>
        HttpResponse.json({ detalle: 'Motivo del servidor' }, { status: 422 }),
      ),
    )
    montar()
    await userEvent.click(await interruptor())
    await escribir('351 555 1234')
    await userEvent.click(boton('Sí, activar'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Motivo del servidor')
    expect(boton('Corregir')).toBeEnabled()
  })

  it('se apaga y se vuelve a prender sin escribir el número, aceptando de nuevo', async () => {
    fijarWhatsapp({ telefono: TEL, baja: false })
    montar()
    await userEvent.click(await interruptor())
    expect(await screen.findByText(/no te vamos a avisar más/)).toBeInTheDocument()
    expect(whatsappGuardado()).toEqual({ telefono: TEL, baja: true })

    await userEvent.click(await interruptor())
    expect(screen.queryByRole('textbox', { name: 'Tu celular' })).not.toBeInTheDocument()
    expect(boton('Activar')).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox', { name: /Acepto recibir/ }))
    await userEvent.click(boton('Activar'))
    expect(await screen.findByText('Listo, activamos los avisos.')).toBeInTheDocument()
    expect(whatsappGuardado()).toEqual({ telefono: TEL, baja: false })
  })

  it('quien respondió BAJA lo ve apagado y puede usar otro número', async () => {
    fijarWhatsapp({ telefono: TEL, baja: true })
    montar()
    const sw = await interruptor()
    expect(sw).not.toBeChecked()
    await userEvent.click(sw)
    await userEvent.click(boton('Usar otro número'))
    await escribir('11 5555 9876')
    await userEvent.click(boton('Sí, activar'))
    expect(await screen.findByText(/terminado en 9876/)).toBeInTheDocument()
    expect(whatsappGuardado()).toEqual({ telefono: '5491155559876', baja: false })
  })

  it('cambiar el número también pide revisarlo; cancelar deja el anterior', async () => {
    fijarWhatsapp({ telefono: TEL, baja: false })
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Cambiar número' }))
    await escribir('11 5555 9876')
    expect(screen.getByText('¿Está bien este número?')).toBeInTheDocument()
    await userEvent.click(boton('Corregir'))
    await userEvent.click(boton('Cancelar'))
    expect(whatsappGuardado()).toEqual({ telefono: TEL, baja: false })
    expect(boton('Cambiar número')).toBeInTheDocument()
  })

  it('con la bandera apagada no aparece ni pregunta al backend', async () => {
    vi.stubEnv('VITE_WHATSAPP_HABILITADO', 'false')
    const pedido = vi.fn()
    server.use(
      http.get('*/api/whatsapp', () => {
        pedido()
        return HttpResponse.json({})
      }),
    )
    montar()
    await screen.findByRole('heading', { name: 'Tus redes' })
    await screen.findByRole('button', { name: 'Completar respuestas' })
    expect(screen.queryByText('Avisos por WhatsApp')).not.toBeInTheDocument()
    expect(pedido).not.toHaveBeenCalled()
  })

  it('si el backend responde 404 no aparece', async () => {
    const pedido = vi.fn()
    server.use(
      http.get('*/api/whatsapp', () => {
        pedido()
        return HttpResponse.json({ detalle: 'No encontrado' }, { status: 404 })
      }),
    )
    montar()
    await screen.findByRole('button', { name: 'Completar respuestas' })
    await vi.waitFor(() => expect(pedido).toHaveBeenCalled())
    expect(screen.queryByText('Avisos por WhatsApp')).not.toBeInTheDocument()
  })
})

describe('invitación en el informe', () => {
  it('aparece si nunca cargó un número y lleva a «Perfil de marca»', async () => {
    const router = montar('/informe')
    await userEvent.click(await screen.findByRole('link', { name: 'Activar avisos' }))
    expect(await interruptor()).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/perfil')
  })

  it('también cuando todavía no hay informe', async () => {
    fijarInforme(null)
    montar('/informe')
    expect(await screen.findByRole('link', { name: 'Activar avisos' })).toBeInTheDocument()
  })

  it.each([true, false])('no aparece si ya hay un número (baja: %s)', async (baja) => {
    fijarWhatsapp({ telefono: TEL, baja })
    const pedido = vi.fn()
    server.events.on('response:mocked', ({ request }) => {
      if (request.url.endsWith('/api/whatsapp')) pedido()
    })
    montar('/informe')
    await screen.findByRole('region', { name: 'Cómo medimos' })
    await vi.waitFor(() => expect(pedido).toHaveBeenCalled())
    server.events.removeAllListeners()
    expect(screen.queryByRole('link', { name: 'Activar avisos' })).not.toBeInTheDocument()
  })
})
