import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConectorChat } from './ConectorChat'

const api = vi.hoisted(() => ({ API_URL: '' }))
vi.mock('@/api/http', () => api)

const URL_CONECTOR = 'https://api.example.com/mcp'

beforeEach(() => vi.stubEnv('VITE_CONECTOR_URL', URL_CONECTOR))
afterEach(() => {
  vi.unstubAllEnvs()
  api.API_URL = ''
})

describe('Usalo desde Claude o ChatGPT', () => {
  it('sin configurar nada usa el dominio de la API, sin su prefijo', () => {
    vi.stubEnv('VITE_CONECTOR_URL', '')
    api.API_URL = 'https://api.real.example/v1'
    render(<ConectorChat />)
    expect(screen.getByLabelText('Dirección del conector')).toHaveValue(
      'https://api.real.example/mcp',
    )
  })

  it.each([
    ['en el demo, sin backend', '', ''],
    ['apagado con false', 'false', 'https://api.real.example'],
  ])('no aparece %s', (_, conector, backend) => {
    vi.stubEnv('VITE_CONECTOR_URL', conector)
    api.API_URL = backend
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

  it('arranca en Claude y no recomienda un chat sobre el otro', () => {
    render(<ConectorChat />)
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Claude', 'ChatGPT'])
    expect(screen.getByRole('tab', { name: 'Claude' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel', { name: 'Claude' })).toBeInTheDocument()
    expect(screen.queryByText(/más fácil|recomendad/i)).not.toBeInTheDocument()
  })

  it('al elegir ChatGPT muestra solo sus pasos, con el aviso de planes', async () => {
    const usuario = userEvent.setup()
    render(<ConectorChat />)
    await usuario.click(screen.getByRole('tab', { name: 'ChatGPT' }))
    expect(screen.getByRole('tabpanel', { name: 'ChatGPT' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Agregar a Claude' })).not.toBeInTheDocument()
    expect(screen.getByText(/Business, Enterprise y Edu/)).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
  })

  it('las pestañas se recorren con el teclado', async () => {
    const usuario = userEvent.setup()
    render(<ConectorChat />)
    const claude = screen.getByRole('tab', { name: 'Claude' })
    const chatgpt = screen.getByRole('tab', { name: 'ChatGPT' })
    await usuario.click(claude)
    await usuario.keyboard('{ArrowRight}')
    expect(chatgpt).toHaveFocus()
    expect(chatgpt).toHaveAttribute('aria-selected', 'true')
    await usuario.keyboard('{ArrowRight}')
    expect(claude).toHaveFocus()
    await usuario.keyboard('{ArrowLeft}')
    expect(chatgpt).toHaveFocus()
    await usuario.keyboard('{Home}')
    expect(claude).toHaveFocus()
  })

  it('copia la dirección y abre ChatGPT en otra pestaña', async () => {
    const usuario = userEvent.setup()
    render(<ConectorChat />)
    await usuario.click(screen.getByRole('tab', { name: 'ChatGPT' }))
    const enlace = screen.getByRole('link', { name: 'Copiar y abrir ChatGPT' })
    expect(enlace).toHaveAttribute('href', 'https://chatgpt.com/plugins')
    expect(enlace).toHaveAttribute('target', '_blank')
    await usuario.click(enlace)
    expect(await navigator.clipboard.readText()).toBe(URL_CONECTOR)
    expect(screen.getByText('Dirección copiada.')).toBeInTheDocument()
    expect(screen.getByRole('group')).not.toHaveAttribute('open')
  })

  it('si no se puede copiar al abrir ChatGPT, lo dice y deja la dirección a la vista', async () => {
    const usuario = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('sin permiso'))
    render(<ConectorChat />)
    await usuario.click(screen.getByRole('tab', { name: 'ChatGPT' }))
    await usuario.click(screen.getByRole('link', { name: 'Copiar y abrir ChatGPT' }))
    expect(await screen.findByText(/copiala a mano/)).toBeInTheDocument()
    expect(screen.getByRole('group')).toHaveAttribute('open')
    expect(screen.getByLabelText('Dirección del conector')).toBeVisible()
  })

  it('en Claude también se puede copiar la dirección para agregarlo a mano', async () => {
    const usuario = userEvent.setup()
    render(<ConectorChat />)
    await usuario.click(screen.getByText('¿No se abrió o usás Claude en equipo?'))
    await usuario.click(screen.getByRole('button', { name: 'Copiar dirección' }))
    expect(await navigator.clipboard.readText()).toBe(URL_CONECTOR)
    expect(screen.getByText('Dirección copiada.')).toBeInTheDocument()
  })

  it('no pisa los atajos del navegador que usan flechas', async () => {
    const usuario = userEvent.setup()
    render(<ConectorChat />)
    await usuario.click(screen.getByRole('tab', { name: 'Claude' }))
    await usuario.keyboard('{Alt>}{ArrowLeft}{/Alt}')
    expect(screen.getByRole('tab', { name: 'Claude' })).toHaveAttribute('aria-selected', 'true')
  })

  it('deja a la vista solo el último aviso', async () => {
    const usuario = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('sin permiso'))
    render(<ConectorChat />)
    await usuario.click(screen.getByRole('tab', { name: 'ChatGPT' }))
    await usuario.click(screen.getByRole('link', { name: 'Copiar y abrir ChatGPT' }))
    await screen.findByText(/copiala a mano/)
    await usuario.click(screen.getByRole('button', { name: 'Copiar dirección' }))
    expect(await screen.findByText('Dirección copiada.')).toBeInTheDocument()
    expect(screen.queryByText(/copiala a mano/)).not.toBeInTheDocument()
  })

  it('copia la pregunta de prueba', async () => {
    const usuario = userEvent.setup()
    render(<ConectorChat />)
    await usuario.click(screen.getByRole('button', { name: 'Copiar pregunta' }))
    expect(await navigator.clipboard.readText()).toBe('¿Qué publiqué mejor este mes?')
    expect(screen.getByText('Pregunta copiada.')).toBeInTheDocument()
  })

  it('ofrece publicar, salvo que se apague la escritura', () => {
    vi.stubEnv('VITE_CONECTOR_ESCRITURA', 'false')
    const { rerender } = render(<ConectorChat />)
    expect(screen.queryByText(/publicá/)).not.toBeInTheDocument()
    vi.stubEnv('VITE_CONECTOR_ESCRITURA', '')
    rerender(<ConectorChat key="otra" />)
    expect(screen.getByText(/La foto o el video los subís acá/)).toBeInTheDocument()
  })

  it('avisa a quién le llegan los datos en cada chat', async () => {
    const usuario = userEvent.setup()
    render(<ConectorChat />)
    expect(screen.getByText(/lo recibe Anthropic/)).toBeInTheDocument()
    await usuario.click(screen.getByRole('tab', { name: 'ChatGPT' }))
    expect(screen.getByText(/lo recibe OpenAI/)).toBeInTheDocument()
  })
})
