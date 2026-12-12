import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import type { Idea } from '@/domain/types'
import { IDEAS_HISTORIA } from '@/mocks/datos'
import { server } from '@/mocks/server'
import { crearRouter } from '@/router'

async function montar(ruta: string) {
  const router = crearRouter(createMemoryHistory({ initialEntries: [ruta] }))
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await router.load()
}

const historia: Idea = {
  ...IDEAS_HISTORIA[0]!,
  id: 'idea-h',
  ideaPortada: 'Foto de la prenda más pedida',
  copyPropuestas: ['2x1 solo hoy'],
}

function conIdea(idea: Idea) {
  server.use(http.get('*/api/items/:id', () => HttpResponse.json(idea)))
}

const panel = () => screen.findByRole('dialog')

describe('detalle de una idea de historia', () => {
  it('pide «Qué mostrar» y un texto para la imagen, no un copy', async () => {
    conIdea(historia)
    await montar('/?item=idea-h')
    const d = within(await panel())
    expect(await d.findByText('Qué mostrar')).toBeInTheDocument()
    expect(d.getByText('Foto de la prenda más pedida')).toBeInTheDocument()
    expect(d.getByText('Texto para poner en la imagen')).toBeInTheDocument()
    expect(d.getByText('2x1 solo hoy')).toBeInTheDocument()
    expect(d.queryByText('Copy propuesto')).not.toBeInTheDocument()
    expect(d.queryByText('Idea de portada')).not.toBeInTheDocument()
    expect(d.queryByRole('button', { name: 'Otra propuesta' })).not.toBeInTheDocument()
  })

  it('avisa que el link no se puede agregar desde acá y que hay que leer el texto', async () => {
    conIdea(historia)
    await montar('/?item=idea-h')
    const d = within(await panel())
    expect(await d.findByText(/no deja agregar un link a una historia/)).toBeInTheDocument()
    expect(d.getByText(/Leé el texto antes de usarlo/)).toBeInTheDocument()
    expect(d.queryByText(/Leé el copy antes de publicarlo/)).not.toBeInTheDocument()
  })

  it('«Copiar texto» copia el texto de la imagen', async () => {
    const usuario = userEvent.setup()
    conIdea(historia)
    await montar('/?item=idea-h')
    const d = within(await panel())
    await usuario.click(await d.findByRole('button', { name: 'Copiar texto' }))
    expect(await navigator.clipboard.readText()).toBe('2x1 solo hoy')
  })

  it('una historia sin texto no ofrece copiar nada', async () => {
    conIdea({ ...historia, copyPropuestas: [] })
    await montar('/?item=idea-h')
    const d = within(await panel())
    expect(await d.findByRole('button', { name: 'Copiar texto' })).toBeDisabled()
    expect(d.getByText(/todavía no tiene un texto/)).toBeInTheDocument()
  })

  it('una idea del feed sigue igual: copy, rotar propuestas y sin aviso de link', async () => {
    await montar('/?item=idea-1')
    const d = within(await panel())
    expect(await d.findByText('Copy propuesto')).toBeInTheDocument()
    expect(d.getByText('Idea de portada')).toBeInTheDocument()
    expect(d.getByRole('button', { name: 'Otra propuesta' })).toBeInTheDocument()
    expect(d.queryByText(/no deja agregar un link/)).not.toBeInTheDocument()
  })
})
