import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { conectar } from '@/mocks/onboarding'
import { fijarRegistro, marcarParaReconectar, type PuntoDePartida } from '@/mocks/registro'
import { Entrada } from './Entrada'
import { PASOS_DE_ENTRADA, type PasoDeEntrada } from './pasosDeEntrada'

function montar(pasos: readonly PasoDeEntrada[] = []) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Entrada pasos={pasos}>
        <p>el calendario</p>
      </Entrada>
    </QueryClientProvider>,
  )
}

describe('Entrada: en qué paso está', () => {
  afterEach(() => window.history.replaceState(null, '', '/'))

  it.each<[PuntoDePartida, string]>([
    ['sin_comercio', 'Paso 1 de 3'],
    ['pending_approval', 'Paso 3 de 3'],
    ['ready_for_oauth', 'Paso 3 de 3'],
  ])('%s muestra «%s»', async (estado, texto) => {
    fijarRegistro(estado)
    montar()
    expect(await screen.findByText(texto)).toBeVisible()
  })

  it('las preguntas son el paso 2', async () => {
    fijarRegistro('pending_approval')
    montar(PASOS_DE_ENTRADA)
    expect(await screen.findByText(/rubro/i)).toBeInTheDocument()
    expect(screen.getByText('Paso 2 de 3')).toBeVisible()
  })

  it('conectar la primera red no borra el paso aunque la cuenta quede completa', async () => {
    fijarRegistro('ready_for_oauth')
    const { conexionId } = conectar({ plataforma: 'instagram' })
    window.history.replaceState(null, '', `/?conexion=${conexionId}`)
    montar()
    expect(await screen.findByText('Listo: conectamos tu red.')).toBeVisible()
    await screen.findByRole('button', { name: 'Ir al calendario' })
    expect(screen.getByText('Paso 3 de 3')).toBeVisible()
  })

  it('volver de una reconexión con la cuenta completa no muestra pasos', async () => {
    fijarRegistro('completed')
    marcarParaReconectar('instagram')
    const { conexionId } = conectar({ plataforma: 'instagram', reconectarRedId: 'red-ig' })
    window.history.replaceState(null, '', `/?conexion=${conexionId}`)
    montar()
    expect(await screen.findByText('Listo: volvimos a conectar tu red.')).toBeVisible()
    expect(screen.queryByText(/Paso \d de 3/)).toBeNull()
  })
})

describe('Entrada: la bienvenida en el celular', () => {
  beforeEach(() => fijarRegistro('sin_comercio'))

  it('no dice «comercio»', async () => {
    montar()
    await screen.findByRole('heading', { name: 'Te damos la bienvenida' })
    expect(screen.queryByText(/comercio/i)).toBeNull()
  })

  it('el campo usa 16 px (el iPhone no hace zoom) y la tecla dice «Ir»', async () => {
    montar()
    const campo = await screen.findByLabelText('Nombre de la marca o proyecto')
    expect(campo).toHaveClass('text-base')
    expect(campo).toHaveAttribute('enterkeyhint', 'go')
  })
})
