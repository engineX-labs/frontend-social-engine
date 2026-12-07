import type { Formato, Red } from './types'

/** Una publicación del feed: lo mismo que una `Publicada` sin análisis, y con las cifras en `null` si todavía no hay. */
export interface PublicacionFeed {
  id: string
  red: Red
  /** Sin «Historia»: el feed no las muestra. */
  formato: Exclude<Formato, 'Historia'>
  /** ISO 8601 en UTC. */
  fecha: string
  copy: string
  portadaUrl: string | null
  urlPublicacion: string | null
  alcance: number | null
  interacciones: number | null
}

export interface PaginaDelFeed {
  publicaciones: PublicacionFeed[]
  /** Cursor opaco de la página que sigue; `null` en la última. */
  siguiente: string | null
}

export interface RedDelFeed {
  red: Red
  username: string
  perfilUrl: string | null
  /** Las que hay en nuestra base, sin historias: puede ser menos que lo que dice la red. */
  publicaciones: number
  seguidores: number | null
}

export interface CabeceraDelFeed {
  redes: RedDelFeed[]
}

/** Filtro de la grilla: una red o todas. */
export type FiltroRed = Red | 'todas'
export const FILTROS_RED: readonly FiltroRed[] = ['todas', 'instagram', 'tiktok']
