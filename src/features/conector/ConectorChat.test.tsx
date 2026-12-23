import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConectorChat } from './ConectorChat'

const URL_CONECTOR = 'https://api.example.com/mcp'

beforeEach(() => vi.stubEnv('VITE_CONECTOR_URL', URL_CONECTOR))
afterEach(() => vi.unstubAllEnvs())

describe('Usalo desde Claude o ChatGPT', () => {
  it('sin la dirección configurada no aparece', () => {
    vi.stubEnv('VITE_CONECTOR_URL', '')
    const { container } = render(<ConectorChat />)
    expect(container).toBeEmptyDOMElement()
  })

  it('abre Claude con el nombre y la dirección cargados', () => {
    render(<ConectorChat />)
    const enlace = new URL(
      screen.getByRole('link', { name: 'Agregar a Claude' }).getAttribute('href')!,
    )
    expect(enlace.origin + enlace.pathname).toBe('https://claude.ai/customize/connectors')
    expect(Object.fromEntries(enlace.searchParams)).toEqual({
      modal: 'add-custom-connector',
      connectorName: 'Social Engine',
      connectorUrl: URL_CONECTOR,
    })
  })

  it('copia la dirección para ChatGPT', async () => {
    const usuario = userEvent.setup()
    render(<ConectorChat />)
    await usuario.click(screen.getByRole('button', { name: 'Copiar dirección' }))
    expect(await navigator.clipboard.readText()).toBe(URL_CONECTOR)
    expect(screen.getByRole('status')).toHaveTextContent('Dirección copiada.')
  })

  it('si no se puede copiar lo dice y la dirección queda a la vista', async () => {
    const usuario = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('sin permiso'))
    render(<ConectorChat />)
    await usuario.click(screen.getByRole('button', { name: 'Copiar dirección' }))
    expect(screen.getByRole('status')).toHaveTextContent('copiala a mano')
    expect(screen.getByLabelText('Dirección del conector')).toHaveValue(URL_CONECTOR)
  })

  it('ofrece publicar solo si el backend tiene la escritura prendida', () => {
    vi.stubEnv('VITE_CONECTOR_ESCRITURA', '')
    const { rerender } = render(<ConectorChat />)
    expect(screen.queryByText(/programar y publicar/)).not.toBeInTheDocument()
    vi.stubEnv('VITE_CONECTOR_ESCRITURA', 'true')
    rerender(<ConectorChat key="otra" />)
    expect(screen.getByText(/la foto o el video los subís acá/)).toBeInTheDocument()
  })

  it('avisa a quién le llegan los datos', () => {
    render(<ConectorChat />)
    expect(screen.getByText(/Anthropic en Claude, OpenAI en ChatGPT/)).toBeInTheDocument()
  })
})
