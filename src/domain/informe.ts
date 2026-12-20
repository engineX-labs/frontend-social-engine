import type { Red } from './types'

/**
 * Informe semanal (contrato: «Informe semanal» de `CONTRATO-API.md` del backend). Las cifras las calcula el
 * backend; los textos los escribe el modelo y pasan por el validador de cifras. Un informe en `error` trae solo
 * `mensaje`, para mostrar tal cual con «Reintentar».
 */
export type Rendimiento = 'rindio' | 'normal' | 'no_rindio'

/** Con qué se mide cada red: alcance en Instagram, vistas en TikTok (cada una contra lo habitual de esa red). */
export type BaseTexto = 'alcance' | 'vistas'

export interface PublicacionDelInforme {
  id: string
  red: Red
  formato: string
  /** dd/mm/aaaa, hora de Buenos Aires. */
  fecha: string
  diaSemana: string
  hora: number
  tema?: string
  /** El alcance (Instagram) o las vistas (TikTok). Sin esto, la red todavía no informó el dato. */
  base?: number
  baseTexto?: BaseTexto
  interacciones?: number
  vecesLoHabitual?: number
  /** Sin esto, la cuenta tiene muy pocas publicaciones para comparar. */
  rendimiento?: Rendimiento
  superaA?: number
  deOtras?: number
  engagementPorcentaje?: number
  copy: string
  /** `/?item=<id>&mes=AAAA-MM`: la publicación en el calendario. */
  enlace: string
  portadaUrl?: string
  urlPublicacion?: string
  porQue?: string
}

export interface InformeListo {
  semana: string
  semanaTexto: string
  estado: 'listo'
  saludo: string
  resumen: {
    cantidad: number
    vecesLoHabitual?: number
    rindieron: number
    normales: number
    noRindieron: number
  }
  loHabitual: {
    periodoTexto: string
    cantidad: number
    porRed: { red: Red; baseTexto: BaseTexto; mediana: number; cantidad: number }[]
    pocasPublicaciones: boolean
    usaHistorialPorFaltaDeDatos: boolean
  }
  mejores: PublicacionDelInforme[]
  peor?: PublicacionDelInforme
  recomendacion: { tipo: 'tema' | 'formato' | 'dia' | 'constancia'; texto: string }
}

export interface InformeEnError {
  semana: string
  estado: 'error'
  mensaje: string
  mejores: []
}

export type Informe = InformeListo | InformeEnError

export const TEXTO_RENDIMIENTO: Record<Rendimiento, string> = {
  rindio: 'Rindió',
  normal: 'Normal',
  no_rindio: 'No rindió',
}

/** «2 veces lo habitual», «0,6 veces lo habitual». */
export function textoVeces(veces: number): string {
  return `${String(veces).replace('.', ',')} veces lo habitual`
}

/** El mes del enlace al calendario (`/?item=…&mes=2026-11`), para abrirlo con el router. */
export function mesDelEnlace(enlace: string): string | undefined {
  const mes = new URLSearchParams(enlace.split('?')[1] ?? '').get('mes')
  return mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? mes : undefined
}
