import { situacionDe } from '@/domain/publicacion'
import type { ItemCalendario } from './agrupar'

/** Cuántos chips se dibujan por celda cuando no se mide la fila (tests, grilla que no ocupa todo el alto). */
export const CHIPS_POR_DEFECTO = 2

/** Alto fijo de la cabecera de una celda (número del día y su «+»), con el relleno de arriba y de abajo. */
const ALTO_CABECERA = 44
/** Alto de un chip: la miniatura (40) más relleno y borde; el de una programada con tres líneas es el más alto. */
const ALTO_CHIP = 54
const SEPARACION = 4
/** Alto del botón «+N más». */
const ALTO_MAS = 24

/**
 * Cuántos chips entran en una celda de `altoFila` píxeles que tiene `total` piezas. Si entran todas,
 * devuelve un número ≥ `total`; si no, reserva lugar para el «+N más», que nunca debe quedar cortado.
 * Siempre deja al menos uno. Sin altura medida (`null`), `CHIPS_POR_DEFECTO`.
 */
export function chipsQueEntran(altoFila: number | null, total: number): number {
  if (altoFila === null) return CHIPS_POR_DEFECTO
  const libre = altoFila - ALTO_CABECERA
  const caben = (alto: number) => Math.floor((alto + SEPARACION) / (ALTO_CHIP + SEPARACION))
  const todas = caben(libre)
  if (total <= todas) return Math.max(todas, 1)
  return Math.max(caben(libre - ALTO_MAS), 1)
}

/** Lo que falló va primero: es lo que no puede quedar escondido detrás de «+N más». El resto, en su orden. */
export function conFallosPrimero(items: readonly ItemCalendario[]): ItemCalendario[] {
  const falla = (it: ItemCalendario) =>
    it.tipo === 'programada' && ['fallida', 'no-se-publico'].includes(situacionDe(it))
  return [...items.filter(falla), ...items.filter((it) => !falla(it))]
}
