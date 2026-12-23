import type { ClaseRendimiento } from '@/domain/metrics'
import { nombreMes } from '@/lib/fecha'

/** "noviembre" a partir de "2026-11". */
export function mesEnMinuscula(mes: string): string {
  return (nombreMes(mes).split(' ')[0] ?? '').toLowerCase()
}

/** Color del puntito de una publicada según su rendimiento contra la mediana. */
export const COLOR_PUNTO: Record<ClaseRendimiento, string> = {
  sube: 'bg-success',
  normal: 'bg-muted',
  baja: 'bg-danger',
}

export interface Rendimiento {
  razon: number
  clase: ClaseRendimiento
}
