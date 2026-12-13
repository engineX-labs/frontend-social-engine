import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { StrictMode } from 'react'
import { conectar, estadoOnboarding } from '@/mocks/onboarding'
import { fijarRegistro, marcarParaReconectar } from '@/mocks/registro'
import { server } from '@/mocks/server'
import { ConectarRedes } from './ConectarRedes'
import type { Retorno } from './retorno'

function montar(props: Parameters<typeof ConectarRedes>[0] = {}) {
  render(
    <StrictMode>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ConectarRedes {...props} />
      </QueryClientProvider>
    </StrictMode>,
  )
}

const volvio = (conexionId: string): Retorno => ({ conexionId, error: null })

describe('ConectarRedes: resolver un intento', () => {
  beforeEach(() => fijarRegistro('ready_for_oauth'))

  describe('al volver del OAuth', () => {
    it('resuelve el intento, muestra la red nueva y deja ir al calendario', async () => {
      const { conexionId } = conectar({ plataforma: 'instagram' })
      const alContinuar = vi.fn()
      montar({ retorno: volvio(conexionId), onContinuar: alContinuar })
      expect(await screen.findByText('Listo: conectamos tu red.')).toBeInTheDocument()
      expect(await screen.findByText('@instagram.demo')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Ir al calendario' }))
      expect(alContinuar).toHaveBeenCalledTimes(1)
    })

    it('si las redes llegan tarde y con lo de antes, las vuelve a pedir', async () => {
      const { conexionId } = conectar({ plataforma: 'instagram' })
      let primero = true
      server.use(
        http.get('*/api/onboarding/status', async () => {
          if (!primero) return undefined
          primero = false
          const deAntes = structuredClone(estadoOnboarding()) // se arma antes de registrar la red
          await delay(150)
          return HttpResponse.json(deAntes)
        }),
      )
      montar({ retorno: volvio(conexionId) })
      expect(await screen.findByText('@instagram.demo')).toBeInTheDocument()
    })

    it('mientras se resuelve avisa que está verificando', () => {
      const { conexionId } = conectar({ plataforma: 'instagram' })
      montar({ retorno: volvio(conexionId) })
      expect(screen.getByText('Verificando tu conexión…')).toBeInTheDocument()
    })

    it('si el usuario canceló muestra lo que dice el backend y deja intentarlo de nuevo', async () => {
      server.use(
        http.get('*/api/onboarding/callback', () =>
          HttpResponse.json({
            status: 'awaiting_authorization',
            nuevas: 0,
            redes: [],
            opciones: [],
            detalle: 'No se conectó la red: cancelaste.',
          }),
        ),
      )
      montar({ retorno: volvio('abc'), onContinuar: vi.fn() })
      expect(await screen.findByText('No se conectó la red: cancelaste.')).toBeInTheDocument()
      expect(await screen.findByRole('button', { name: 'Conectar Instagram' })).toBeEnabled()
      expect(screen.queryByRole('button', { name: 'Ir al calendario' })).toBeNull()
    })

    it('un error en la URL sin intento también avisa', async () => {
      montar({ retorno: { conexionId: null, error: 'cancelada' } })
      expect(await screen.findByText(/No se conectó la red: cancelaste/)).toBeInTheDocument()
    })

    it('una reconexión exitosa dice que se volvió a conectar', async () => {
      fijarRegistro('completed')
      marcarParaReconectar('instagram')
      const { conexionId } = conectar({ plataforma: 'instagram', reconectarRedId: 'red-ig' })
      montar({ retorno: volvio(conexionId) })
      expect(await screen.findByText('Listo: volvimos a conectar tu red.')).toBeInTheDocument()
    })

    it('si verificar falla ofrece reintentar y reintenta', async () => {
      let falla = true
      const { conexionId } = conectar({ plataforma: 'instagram' })
      server.use(
        http.get('*/api/onboarding/callback', () =>
          falla
            ? HttpResponse.json(
                { detalle: 'Todavía estamos verificando tu conexión; probá de nuevo' },
                { status: 502 },
              )
            : undefined,
        ),
      )
      montar({ retorno: volvio(conexionId) })
      expect(await screen.findByText(/Todavía estamos verificando/)).toBeInTheDocument()
      falla = false
      await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
      expect(await screen.findByText('Listo: conectamos tu red.')).toBeInTheDocument()
    })

    it('pregunta una sola vez, también en StrictMode', async () => {
      const { conexionId } = conectar({ plataforma: 'instagram' })
      let llamadas = 0
      server.use(
        http.get('*/api/onboarding/callback', () => {
          llamadas += 1
          return undefined
        }),
      )
      montar({ retorno: volvio(conexionId) })
      await screen.findByText('Listo: conectamos tu red.')
      expect(llamadas).toBe(1)
    })
  })

  describe('cuando el acceso alcanza varias cuentas', () => {
    it('deja elegir una y la conecta', async () => {
      const { conexionId } = conectar({ plataforma: 'instagram', loginMethod: 'facebook_login' })
      montar({ retorno: volvio(conexionId), onContinuar: vi.fn() })
      expect(
        await screen.findByRole('group', { name: '¿Qué cuenta querés conectar?' }),
      ).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Elegí la cuenta' })).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Conectar Instagram' })).toBeNull()
      const boton = screen.getByRole('button', { name: 'Conectar esta cuenta' })
      expect(boton).toBeDisabled()
      await userEvent.click(screen.getByRole('radio', { name: /Casa Álamo Tienda/ }))
      await userEvent.click(boton)
      expect(await screen.findByText('Listo: conectamos tu red.')).toBeInTheDocument()
      expect(screen.queryByRole('group')).toBeNull()
      expect(await screen.findByRole('button', { name: 'Ir al calendario' })).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Conectá tus redes' })).toBeVisible()
    })

    it('si la elección falla lo dice y deja elegir de nuevo', async () => {
      const { conexionId } = conectar({ plataforma: 'instagram', loginMethod: 'facebook_login' })
      server.use(
        http.post('*/api/onboarding/complete-selection', () =>
          HttpResponse.json(
            { detalle: 'Esa cuenta ya está conectada en otro usuario' },
            { status: 409 },
          ),
        ),
      )
      montar({ retorno: volvio(conexionId) })
      await userEvent.click(await screen.findByRole('radio', { name: /Casa Álamo Tienda/ }))
      await userEvent.click(screen.getByRole('button', { name: 'Conectar esta cuenta' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('ya está conectada')
      expect(screen.getByRole('button', { name: 'Conectar esta cuenta' })).toBeEnabled()
    })
  })

  describe('un intento que quedó sin resolver', () => {
    it('se retoma solo y completa la conexión', async () => {
      conectar({ plataforma: 'tiktok' })
      montar()
      expect(await screen.findByText('Listo: conectamos tu red.')).toBeInTheDocument()
    })

    it('si nunca se autorizó no muestra ningún aviso', async () => {
      conectar({ plataforma: 'tiktok' })
      let preguntado = false
      server.use(
        http.get('*/api/onboarding/callback', () => {
          preguntado = true
          return HttpResponse.json({
            status: 'awaiting_authorization',
            nuevas: 0,
            redes: [],
            opciones: [],
            detalle: 'No se conectó la red',
          })
        }),
      )
      montar()
      await screen.findByRole('button', { name: 'Conectar TikTok' })
      await waitFor(() => expect(preguntado).toBe(true))
      await new Promise((r) => setTimeout(r, 50))
      expect(screen.queryByRole('status')).toBeNull()
      expect(screen.queryByText('No se conectó la red')).toBeNull()
    })
  })
})
