import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useState } from 'react'
import type { Medio, TipoPieza } from '@/domain/types'
import { INSTAGRAM_INICIAL, type ValoresInstagram } from './opcionesInstagram'
import { OpcionesInstagramForm } from './OpcionesInstagramForm'

const a: Medio = { url: 'https://m.test/a.jpg', tipo: 'imagen' }
const b: Medio = { url: 'https://m.test/b.jpg', tipo: 'imagen' }
const v: Medio = { url: 'https://m.test/v.mp4', tipo: 'video' }
let ultimo: ValoresInstagram

function Controlado(p: {
  tipo?: TipoPieza
  medios?: Medio[]
  seguidores?: number | null
  inicial?: Partial<ValoresInstagram>
  abierto?: boolean
}) {
  const [valor, setValor] = useState({ ...INSTAGRAM_INICIAL, ...p.inicial })
  const [abierto, setAbierto] = useState(p.abierto ?? true)
  useEffect(() => {
    ultimo = valor
  })
  return (
    <OpcionesInstagramForm
      tipo={p.tipo ?? 'foto'}
      medios={p.medios ?? [a]}
      seguidores={p.seguidores}
      valor={valor}
      onChange={setValor}
      abierto={abierto}
      onAbierto={setAbierto}
      claseCampo=""
    />
  )
}

/** jsdom no mide: la imagen ocupa 200 x 400 desde (100, 50). */
function medir() {
  const caja = screen.getByTestId('imagen-a-etiquetar')
  caja.getBoundingClientRect = () => new DOMRect(100, 50, 200, 400)
  return caja
}

describe('OpcionesInstagramForm', () => {
  it('cerrado dice cuántas hay activas y se abre desde el título', async () => {
    render(
      <Controlado
        abierto={false}
        inicial={{ primerComentario: 'x', comentariosHabilitados: false }}
      />,
    )
    const titulo = screen.getByText(/Más opciones/)
    expect(titulo).toHaveTextContent('Más opciones · 2 activas')
    const apartado = titulo.closest('details')
    expect(apartado).not.toHaveAttribute('open')
    await userEvent.click(titulo)
    expect(apartado).toHaveAttribute('open')
  })

  it('completa colaboradores, comentario y comentarios', async () => {
    render(<Controlado />)
    await userEvent.type(screen.getByLabelText('Invitar colaboradores'), '@ana, beto')
    await userEvent.type(screen.getByLabelText('Primer comentario'), 'Hola')
    await userEvent.click(screen.getByRole('switch', { name: 'Permitir comentarios' }))
    expect(ultimo).toMatchObject({
      colaboradores: '@ana, beto',
      primerComentario: 'Hola',
      comentariosHabilitados: false,
    })
  })

  it.each([undefined, null, 199])('con %s seguidores no aparece el reel de prueba', (n) => {
    render(<Controlado tipo="reel" medios={[v]} seguidores={n} />)
    expect(screen.queryByRole('switch', { name: 'Reel de prueba' })).not.toBeInTheDocument()
  })

  it('con 200 aparece solo en un reel, y pide cómo pasa a normal', async () => {
    const { unmount } = render(<Controlado tipo="foto" seguidores={200} />)
    expect(screen.queryByRole('switch', { name: 'Reel de prueba' })).not.toBeInTheDocument()
    unmount()
    render(<Controlado tipo="reel" medios={[v]} seguidores={200} />)
    const interruptor = screen.getByRole('switch', { name: 'Reel de prueba' })
    await userEvent.click(interruptor)
    expect(ultimo.reelDePrueba).toBe('sin_elegir')
    await userEvent.click(screen.getByRole('radio', { name: /Lo decido yo/ }))
    expect(ultimo.reelDePrueba).toBe('manual')
    await userEvent.click(interruptor)
    expect(ultimo.reelDePrueba).toBe('')
  })
})

describe('EtiquetarPersonas', () => {
  it('tocar la imagen pone la etiqueta en ese punto y pide el usuario', async () => {
    render(<Controlado />)
    fireEvent.click(medir(), { clientX: 150, clientY: 350 })
    expect(ultimo.etiquetas).toEqual([{ usuario: '', medioUrl: a.url, x: 0.25, y: 0.75 }])
    expect(screen.getByLabelText('Usuario de la etiqueta 1')).toHaveFocus()
    await userEvent.keyboard('ana')
    expect(ultimo.etiquetas[0]?.usuario).toBe('ana')
  })

  it('con teclado: se agrega al centro, se mueve con las flechas sin salirse y se quita', async () => {
    render(<Controlado />)
    await userEvent.click(screen.getByRole('button', { name: 'Agregar etiqueta' }))
    expect(ultimo.etiquetas[0]).toMatchObject({ x: 0.5, y: 0.5 })
    screen.getByRole('button', { name: /^Etiqueta de una persona/ }).focus()
    await userEvent.keyboard('{ArrowRight}{ArrowUp}{ArrowUp}')
    expect(ultimo.etiquetas[0]).toMatchObject({ x: 0.52, y: 0.46 })
    await userEvent.keyboard('{ArrowRight>40/}')
    expect(ultimo.etiquetas[0]?.x).toBe(1)
    await userEvent.click(screen.getByRole('button', { name: 'Quitar la etiqueta 1' }))
    expect(ultimo.etiquetas).toEqual([])
  })

  it('se arrastra desde donde se agarró; un toque con temblor no la mueve ni agrega otra', () => {
    render(
      <Controlado inicial={{ etiquetas: [{ usuario: 'ana', medioUrl: a.url, x: 0.5, y: 0.5 }] }} />,
    )
    medir()
    const punto = screen.getByRole('button', { name: /^Etiqueta de @ana/ })
    punto.setPointerCapture = vi.fn()
    punto.hasPointerCapture = () => true
    // El centro está en (200, 250): se agarra 10 px a la derecha y 10 más abajo.
    fireEvent.pointerDown(punto, { pointerId: 1, clientX: 210, clientY: 260 })
    fireEvent.pointerMove(punto, { pointerId: 1, clientX: 212, clientY: 260 })
    expect(ultimo.etiquetas[0]).toMatchObject({ x: 0.5, y: 0.5 })
    fireEvent.pointerMove(punto, { pointerId: 1, clientX: 130, clientY: 100 })
    fireEvent.click(punto)
    expect(ultimo.etiquetas).toEqual([{ usuario: 'ana', medioUrl: a.url, x: 0.1, y: 0.1 }])
  })

  it('en un video va solo la persona, sin punto', async () => {
    render(<Controlado tipo="reel" medios={[v]} />)
    expect(screen.queryByTestId('imagen-a-etiquetar')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Agregar etiqueta' }))
    expect(ultimo.etiquetas).toEqual([{ usuario: '', medioUrl: v.url }])
  })

  it('en un carrusel se elige el archivo y cada uno muestra las suyas', async () => {
    render(
      <Controlado
        tipo="carrusel"
        medios={[a, b]}
        inicial={{ etiquetas: [{ usuario: 'ana', medioUrl: b.url, x: 0.5, y: 0.5 }] }}
      />,
    )
    const archivos = within(screen.getByRole('group', { name: 'Archivo a etiquetar' }))
    expect(screen.queryByLabelText('Usuario de la etiqueta 1')).not.toBeInTheDocument()
    await userEvent.click(archivos.getByRole('button', { name: 'Imagen 2 · 1 etiqueta' }))
    expect(screen.getByLabelText('Usuario de la etiqueta 1')).toHaveValue('ana')
    fireEvent.click(medir(), { clientX: 100, clientY: 50 })
    expect(ultimo.etiquetas[1]).toMatchObject({ medioUrl: b.url, x: 0, y: 0 })
  })

  it('si la imagen no carga se puede etiquetar igual; sin archivos avisa', () => {
    const { unmount } = render(<Controlado />)
    fireEvent.error(screen.getByAltText('Imagen para etiquetar'))
    expect(screen.getByText(/No pudimos mostrar la imagen/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar etiqueta' })).toBeEnabled()
    unmount()
    render(<Controlado medios={[]} />)
    expect(screen.getByText(/Subí primero el archivo/)).toBeInTheDocument()
  })
})
