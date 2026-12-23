import type { Medio, OpcionesInstagram, TipoPieza } from './types'

/**
 * Reglas de las opciones de Instagram. Copian las del backend
 * (`app/publicacion/opciones_instagram.py`) para avisar antes de enviar: la que manda es la del backend.
 */
export const MAX_COLABORADORES = 3
export const MAX_ETIQUETAS = 20
export const MAX_COMENTARIO = 2200
export const MIN_SEGUIDORES_REEL_DE_PRUEBA = 200
const USUARIO = /^[A-Za-z0-9._]{1,30}$/

/** Los tipos de Instagram que llevan opciones: una historia no. */
export const admiteOpcionesInstagram = (tipo: TipoPieza | ''): boolean =>
  tipo === 'foto' || tipo === 'carrusel' || tipo === 'reel'

/** Sin dato de seguidores no se puede confirmar que la cuenta cumpla: no se ofrece. */
export const admiteReelDePrueba = (seguidores: number | null | undefined): boolean =>
  (seguidores ?? 0) >= MIN_SEGUIDORES_REEL_DE_PRUEBA

const hayRepetidos = (xs: string[]) => new Set(xs).size !== xs.length
const usuariosMal = (usuarios: string[]) =>
  [...new Set(usuarios)]
    .filter((u) => !USUARIO.test(u))
    .map((u) =>
      u ? `«${u}» no es un usuario de Instagram válido` : 'Falta escribir a quién etiquetás',
    )

/** Lo que se sabe de la cuenta en la que se publica. */
export interface CuentaInstagram {
  username: string
  seguidores?: number | null
}

/** Problemas en castellano; lista vacía = opciones válidas. */
export function validarOpcionesInstagram(
  tipo: TipoPieza,
  medios: readonly Medio[],
  opciones: OpcionesInstagram | null | undefined,
  cuenta?: CuentaInstagram,
): string[] {
  if (!opciones || Object.keys(opciones).length === 0) return []
  if (tipo === 'historia') return ['Las historias no llevan opciones de Instagram']
  const colaboradores = opciones.colaboradores ?? []
  const etiquetas = opciones.etiquetas ?? []
  const comentario = opciones.primerComentario ?? ''
  const problemas = usuariosMal(colaboradores)
  if (colaboradores.length > MAX_COLABORADORES)
    problemas.push(`Podés invitar hasta ${MAX_COLABORADORES} colaboradores`)
  if (hayRepetidos(colaboradores.map((c) => c.toLowerCase())))
    problemas.push('Hay un colaborador repetido')
  if (cuenta && colaboradores.some((c) => c.toLowerCase() === cuenta.username.toLowerCase()))
    problemas.push('No podés invitar a tu propia cuenta como colaboradora')

  problemas.push(...usuariosMal(etiquetas.map((e) => e.usuario)))
  if (etiquetas.length > MAX_ETIQUETAS)
    problemas.push(`Podés etiquetar hasta ${MAX_ETIQUETAS} personas`)
  if (hayRepetidos(etiquetas.map((e) => `${e.medioUrl}\n${e.usuario.toLowerCase()}`)))
    problemas.push('Hay una persona etiquetada dos veces en el mismo archivo')
  const tipos = new Map(medios.map((m) => [m.url, m.tipo]))
  if (etiquetas.some((e) => !tipos.has(e.medioUrl)))
    problemas.push('Hay una etiqueta de un archivo que no está en la publicación')
  if (etiquetas.some((e) => tipos.get(e.medioUrl) === 'imagen' && (e.x == null || e.y == null)))
    problemas.push('Falta marcar en la imagen dónde va una etiqueta')

  if (comentario.length > MAX_COMENTARIO)
    problemas.push(`El primer comentario supera los ${MAX_COMENTARIO} caracteres`)
  if (comentario && opciones.comentariosHabilitados === false)
    problemas.push('Para dejar un primer comentario tenés que permitir los comentarios')

  if (opciones.reelDePrueba) {
    if (tipo !== 'reel') problemas.push('Solo un reel puede ser de prueba')
    if (colaboradores.length) problemas.push('Un reel de prueba no puede tener colaboradores')
    if (cuenta && !admiteReelDePrueba(cuenta.seguidores))
      problemas.push(
        `El reel de prueba necesita una cuenta con ${MIN_SEGUIDORES_REEL_DE_PRUEBA} seguidores o más`,
      )
  }
  return problemas
}
