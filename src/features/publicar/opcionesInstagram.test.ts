import { validarOpcionesInstagram } from '@/domain/opcionesInstagram'
import type { Medio, OpcionesInstagram, Programada, TipoPieza } from '@/domain/types'
import { armarCambios, armarCuerpo, esquemaValores, valoresDePieza } from './envio'
import {
  alCambiarTipo,
  contarActivas,
  FALTA_ELEGIR_GRADUACION,
  INSTAGRAM_INICIAL,
  opcionesDeValores,
  sinArchivosQuitados,
  valoresDeOpciones,
  type ValoresInstagram,
} from './opcionesInstagram'

const AHORA = Date.UTC(2026, 10, 17, 15, 0)
const a: Medio = { url: 'https://m.test/a.jpg', tipo: 'imagen' }
const b: Medio = { url: 'https://m.test/b.jpg', tipo: 'imagen' }
const v: Medio = { url: 'https://m.test/v.mp4', tipo: 'video' }
const en = (usuario: string, m: Medio, x: number | null = 0.1, y: number | null = 0.2) => ({
  usuario,
  medioUrl: m.url,
  x,
  y,
})
const con = (extra: Partial<ValoresInstagram>): ValoresInstagram => ({
  ...INSTAGRAM_INICIAL,
  ...extra,
})

describe('validarOpcionesInstagram', () => {
  it.each<[TipoPieza, Medio[], OpcionesInstagram, RegExp]>([
    ['foto', [a], { colaboradores: ['a', 'b', 'c', 'd'] }, /hasta 3 colaboradores/],
    ['foto', [a], { colaboradores: ['ana', 'ANA'] }, /colaborador repetido/],
    ['foto', [a], { colaboradores: ['ana!'] }, /no es un usuario/],
    ['carrusel', [a, b], { etiquetas: [en('a b', a), en('a b', b)] }, /no es un usuario/],
    ['foto', [a], { colaboradores: ['MiCuenta'] }, /propia cuenta/],
    ['foto', [a], { etiquetas: [en('', a)] }, /Falta escribir/],
    ['foto', [a], { etiquetas: [en('ana', a), en('Ana', a)] }, /dos veces/],
    ['foto', [a], { etiquetas: [en('ana', b)] }, /no está en la publicación/],
    ['foto', [a], { etiquetas: [en('ana', a, null)] }, /dónde va/],
    [
      'foto',
      [a],
      { etiquetas: Array.from({ length: 21 }, (_, i) => en(`u${i}`, a)) },
      /hasta 20 personas/,
    ],
    ['foto', [a], { primerComentario: 'x'.repeat(2201) }, /2200 caracteres/],
    ['foto', [a], { primerComentario: 'x', comentariosHabilitados: false }, /permitir los/],
    ['foto', [a], { reelDePrueba: 'manual' }, /Solo un reel/],
    ['reel', [v], { reelDePrueba: 'manual', colaboradores: ['ana'] }, /no puede tener/],
    ['historia', [a], { primerComentario: 'x' }, /Las historias/],
  ])('%s %# es inválida', (tipo, medios, opciones, problema) => {
    const r = validarOpcionesInstagram(tipo, medios, opciones, {
      username: 'micuenta',
      seguidores: 200,
    })
    expect(r).toHaveLength(1)
    expect(r[0]).toMatch(problema)
  })

  it.each([
    [undefined, 1],
    [null, 1],
    [199, 1],
    [200, 0],
  ])('reel de prueba con %s seguidores: %i problemas', (seguidores, n) => {
    const op = { reelDePrueba: 'manual' as const }
    expect(validarOpcionesInstagram('reel', [v], op, { username: 'x', seguidores })).toHaveLength(n)
  })

  it('acepta un carrusel con etiquetas en imágenes y en un video', () => {
    const op = { colaboradores: ['b.e_to'], etiquetas: [en('ana', a), en('ana', v, null, null)] }
    expect(validarOpcionesInstagram('carrusel', [a, v], op)).toEqual([])
    expect(validarOpcionesInstagram('historia', [a], null)).toEqual([])
  })
})

describe('valores del formulario', () => {
  it('sin tocar nada no hay opciones; una historia nunca las lleva', () => {
    expect(opcionesDeValores(INSTAGRAM_INICIAL, 'foto')).toBeNull()
    expect(opcionesDeValores(con({ primerComentario: 'x' }), 'historia')).toBeNull()
    expect(contarActivas(INSTAGRAM_INICIAL)).toBe(0)
  })

  it('va y vuelve sin perder nada', () => {
    const op: OpcionesInstagram = {
      colaboradores: ['ana', 'beto'],
      etiquetas: [en('caro', a)] as OpcionesInstagram['etiquetas'],
      primerComentario: 'Hola',
      reelDePrueba: 'manual',
    }
    expect(opcionesDeValores(valoresDeOpciones(op), 'reel')).toEqual(op)
    expect(contarActivas(valoresDeOpciones(op))).toBe(4)
    const cerrados = { comentariosHabilitados: false }
    expect(opcionesDeValores(valoresDeOpciones(cerrados), 'foto')).toEqual(cerrados)
  })

  it('separa los usuarios con o sin @, por comas o espacios', () => {
    expect(opcionesDeValores(con({ colaboradores: ' @ana, beto  @caro,' }), 'foto')).toEqual({
      colaboradores: ['ana', 'beto', 'caro'],
    })
  })

  it('cambiar de tipo conserva lo que vale; quitar un archivo se lleva sus etiquetas', () => {
    const x = con({ primerComentario: 'x', etiquetas: [en('ana', v)], reelDePrueba: 'manual' })
    expect(alCambiarTipo(x, 'foto')).toEqual(con({ primerComentario: 'x' }))
    expect(alCambiarTipo(x, 'historia')).toEqual(INSTAGRAM_INICIAL)
    const e = con({ etiquetas: [en('ana', a), en('beto', b)] })
    expect(sinArchivosQuitados(e, [b, a])).toBe(e)
    expect(sinArchivosQuitados(e, [b]).etiquetas).toEqual([en('beto', b)])
  })
})

describe('envío', () => {
  const pieza: Programada = {
    tipo: 'programada',
    id: 'p1',
    red: 'instagram',
    redId: 'red-ig',
    estado: 'programada',
    formato: 'reel',
    texto: 'Hola',
    medios: [v],
    fecha: '2026-11-20T23:00:00.000Z',
    error: null,
    urlPublicada: null,
    itemId: null,
    // Como las devuelve el backend: todas las claves, con null en las no elegidas.
    opciones: {
      colaboradores: null,
      etiquetas: [{ usuario: 'ana', medioUrl: v.url, x: null, y: null }],
      primerComentario: 'Hola',
      comentariosHabilitados: null,
      reelDePrueba: null,
    },
  }
  const inicial = valoresDePieza(pieza)
  const editar = (extra: Partial<ValoresInstagram>) =>
    armarCambios(
      { ...inicial, instagram: { ...inicial.instagram, ...extra } },
      inicial,
      pieza,
      'instagram',
      'guardar',
      AHORA,
    )

  it('los valores de una pieza guardada pasan el esquema del formulario', () => {
    expect(esquemaValores.safeParse(inicial).success).toBe(true)
  })

  it('al editar: sin tocar no manda nada; cambiar manda todas; quitar todo manda null', () => {
    expect(editar({})).toMatchObject({ cambios: {}, sinCambios: true })
    expect(editar({ primerComentario: 'Chau' }).cambios).toEqual({
      opciones: { etiquetas: [{ usuario: 'ana', medioUrl: v.url }], primerComentario: 'Chau' },
    })
    expect(editar({ primerComentario: '', etiquetas: [] }).cambios).toEqual({ opciones: null })
  })

  it('el reel de prueba sin elegir cómo pasa a normal no se guarda, ni en un borrador', () => {
    const valores = { ...inicial, instagram: con({ reelDePrueba: 'sin_elegir' }) }
    for (const accion of ['borrador', 'programar', 'publicar_ahora'] as const)
      expect(armarCuerpo(valores, 'instagram', accion, AHORA).problemas).toEqual([
        FALTA_ELEGIR_GRADUACION,
      ])
  })
})
