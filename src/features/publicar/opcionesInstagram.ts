import { admiteOpcionesInstagram } from '@/domain/opcionesInstagram'
import type { EtiquetaInstagram, Medio, OpcionesInstagram, TipoPieza } from '@/domain/types'

/** Lo que guarda el formulario. Los colaboradores van como se escriben: se separan al enviar. */
export interface ValoresInstagram {
  colaboradores: string
  etiquetas: EtiquetaInstagram[]
  primerComentario: string
  comentariosHabilitados: boolean
  /** `sin_elegir`: prendido, pero falta decir cómo pasa a reel normal. */
  reelDePrueba: '' | 'sin_elegir' | 'automatico' | 'manual'
}

export const INSTAGRAM_INICIAL: ValoresInstagram = {
  colaboradores: '',
  etiquetas: [],
  primerComentario: '',
  comentariosHabilitados: true,
  reelDePrueba: '',
}

export const FALTA_ELEGIR_GRADUACION = 'Elegí cómo pasa a reel normal el reel de prueba'

/** «@ana, beto» → ['ana', 'beto']. */
export const separarUsuarios = (texto: string): string[] =>
  texto
    .split(/[\s,;]+/)
    .map((u) => u.replace(/^@/, ''))
    .filter(Boolean)

/** Los valores del formulario de las opciones guardadas en una pieza. */
export function valoresDeOpciones(op: OpcionesInstagram | null | undefined): ValoresInstagram {
  return {
    colaboradores: (op?.colaboradores ?? []).map((c) => `@${c}`).join(', '),
    etiquetas: op?.etiquetas ?? [],
    primerComentario: op?.primerComentario ?? '',
    comentariosHabilitados: op?.comentariosHabilitados !== false,
    reelDePrueba: op?.reelDePrueba ?? '',
  }
}

/** Lo que se manda: solo lo elegido, o `null` si no se tocó nada (o el tipo no lleva opciones). */
export function opcionesDeValores(
  v: ValoresInstagram,
  tipo: TipoPieza | '',
): OpcionesInstagram | null {
  if (!admiteOpcionesInstagram(tipo)) return null
  const colaboradores = separarUsuarios(v.colaboradores)
  const comentario = v.primerComentario.trim()
  const op: OpcionesInstagram = {
    ...(colaboradores.length ? { colaboradores } : {}),
    ...(v.etiquetas.length
      ? {
          etiquetas: v.etiquetas.map((e) => ({
            usuario: e.usuario.trim().replace(/^@/, ''),
            medioUrl: e.medioUrl,
            ...(e.x != null && e.y != null ? { x: e.x, y: e.y } : {}),
          })),
        }
      : {}),
    ...(comentario ? { primerComentario: comentario } : {}),
    ...(v.comentariosHabilitados ? {} : { comentariosHabilitados: false }),
    ...(v.reelDePrueba && v.reelDePrueba !== 'sin_elegir' ? { reelDePrueba: v.reelDePrueba } : {}),
  }
  return Object.keys(op).length ? op : null
}

/** Cuántas opciones están activas, para el título del apartado cerrado. */
export function contarActivas(v: ValoresInstagram): number {
  return [
    separarUsuarios(v.colaboradores).length > 0,
    v.etiquetas.length > 0,
    v.primerComentario.trim() !== '',
    !v.comentariosHabilitados,
    v.reelDePrueba !== '',
  ].filter(Boolean).length
}

/**
 * Al cambiar de tipo se conserva lo que sigue valiendo. Las etiquetas quedan porque los archivos
 * también (`sinArchivosQuitados` saca las de los que se quiten); el reel de prueba, solo en un reel.
 * Una historia no lleva nada.
 */
export function alCambiarTipo(v: ValoresInstagram, nuevo: TipoPieza): ValoresInstagram {
  if (!admiteOpcionesInstagram(nuevo)) return INSTAGRAM_INICIAL
  return { ...v, reelDePrueba: nuevo === 'reel' ? v.reelDePrueba : '' }
}

/** Si se quita un archivo, sus etiquetas se van con él. Reordenar no cambia nada. */
export function sinArchivosQuitados(
  v: ValoresInstagram,
  medios: readonly Medio[],
): ValoresInstagram {
  const etiquetas = v.etiquetas.filter((e) => medios.some((m) => m.url === e.medioUrl))
  return etiquetas.length === v.etiquetas.length ? v : { ...v, etiquetas }
}
