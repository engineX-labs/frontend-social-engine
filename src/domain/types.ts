/** Contrato de datos del front con la API de social engine (a reemplazar por openapi-typescript). */
/**
 * Formato de una publicación ya publicada. «Video» es de TikTok e «Historia» de Instagram: no se
 * comparan con los Reels (R6). El backend los empieza a mandar con «Backend · Formato correcto en el
 * calendario»; hasta entonces las Stories y los videos de TikTok llegan en `programadas`.
 */
export type Formato = 'Reel' | 'Carrusel' | 'Foto' | 'Video' | 'Historia'
/** Los formatos que Fidel sugiere en una idea. */
/** «Historia»: `copyPropuestas` trae UN texto para poner dentro de la imagen (la API no deja caption ni link). */
export type FormatoIdea = 'Reel' | 'Carrusel' | 'Foto' | 'Historia'
export type Red = 'instagram' | 'tiktok'

export interface Publicada {
  tipo: 'publicada'
  id: string
  red: Red
  /** ISO 8601 en UTC. */
  fecha: string
  formato: Formato
  copy: string
  portadaUrl: string | null
  /** El post en la red, si se conoce (solo lo manda `GET /api/items/{id}`). */
  urlPublicacion?: string | null
  alcance: number
  interacciones: number
  /** Texto que redacta el modelo a partir de métricas ya calculadas. */
  analisis: string
}

/**
 * Lo que devuelve `GET /api/items/{id}`: como una `Publicada`, pero una publicación que todavía no tiene
 * cifras (recién publicada, abierta desde el feed) trae `alcance` e `interacciones` en `null`. El calendario
 * nunca las manda así.
 */
export type PublicadaDelDetalle = Omit<Publicada, 'alcance' | 'interacciones'> & {
  alcance: number | null
  interacciones: number | null
}

/** Historia de Instagram ya publicada: marca en el calendario, sin métricas ni detalle propio. */
export interface Historia {
  tipo: 'historia'
  id: string
  red: 'instagram'
  /** ISO 8601 en UTC. */
  fecha: string
  portadaUrl: string | null
  /** Enlace a la historia en Instagram, si lo hay. */
  url: string | null
}

export interface Idea {
  tipo: 'idea'
  id: string
  red: Red
  /** Fecha y hora sugeridas, ISO 8601 en UTC. */
  fecha: string
  formato: FormatoIdea
  ideaPortada: string
  /** Propuestas de copy de Fidel, de la mejor a la menos buena. */
  copyPropuestas: string[]
  porQue: string[]
  /** Publicación en la que se apoya la idea. */
  referenciaId?: string | null
  /** Tema de la lista cerrada del backend (`producto`, `promo`…). */
  tema?: string | null
}

export type Item = Publicada | Idea
/** El item del panel de detalle: una publicada puede no tener cifras todavía. */
export type ItemDelDetalle = PublicadaDelDetalle | Idea

/** Tipo de pieza que se publica o programa. En Instagram: foto, carrusel, reel, historia; en TikTok: video, fotos. */
export type TipoPieza = 'foto' | 'carrusel' | 'reel' | 'historia' | 'video' | 'fotos'
export type EstadoProgramada =
  'borrador' | 'programada' | 'publicando' | 'publicada' | 'fallida' | 'cancelada'

export interface Medio {
  /** `https`, con el prefijo de la `publicUrl` que devuelve `POST /api/medios`. */
  url: string
  tipo: 'imagen' | 'video'
}

/** Opciones de TikTok, en camelCase (el backend las pasa a Zernio). */
export interface OpcionesTikTok {
  privacyLevel?: string
  allowComment?: boolean
  allowDuet?: boolean
  allowStitch?: boolean
  contentPreviewConfirmed?: boolean
  expressConsentGiven?: boolean
  commercialContentType?: string
  videoCoverTimestampMs?: number
}

/** Persona etiquetada en un archivo. En imágenes, `x` e `y` van de 0 a 1 desde arriba a la izquierda. */
export interface EtiquetaInstagram {
  usuario: string
  medioUrl: string
  x?: number | null
  y?: number | null
}

/** Opciones de Instagram («Más opciones»): foto, carrusel y reel. */
export interface OpcionesInstagram {
  colaboradores?: string[] | null
  etiquetas?: EtiquetaInstagram[] | null
  primerComentario?: string | null
  comentariosHabilitados?: boolean | null
  reelDePrueba?: 'automatico' | 'manual' | null
}

/** Pieza que el comercio guardó, programó o publicó desde la app. */
export interface Programada {
  tipo: 'programada'
  id: string
  red: Red
  redId: string
  estado: EstadoProgramada
  formato: TipoPieza
  texto: string | null
  medios: Medio[]
  /**
   * Portada: la imagen elegida; si no hay, la primera imagen de `medios`; en un reel o video sin portada,
   * `null`. Puede faltar en respuestas viejas.
   */
  portadaUrl?: string | null
  /** ISO 8601 en UTC; `null` en un borrador sin fecha. */
  fecha: string | null
  /**
   * `estado_desconocido` = «Confirmando…» (no es un fallo, se resuelve solo); `No se publicó` = final;
   * cualquier otro texto es el motivo del fallo.
   */
  error: string | null
  urlPublicada: string | null
  /** Id de la publicación (con métricas) cuando ya se enlazó. */
  itemId: string | null
  /** Solo en Instagram: las de TikTok no se devuelven. Puede faltar en respuestas viejas. */
  opciones?: OpcionesInstagram | null
  /** Colaboradores que Instagram no aceptó al publicar. */
  colaboradoresRechazados?: string[]
}

export interface RedConectada {
  id: string
  red: Red
  username: string
  /** Salud de la conexión; `null` si todavía no se midió. */
  salud: string | null
  /** Último dato del sync; `null` (o ausente) si todavía no hay. */
  seguidores?: number | null
}

export interface OpcionesTikTokRed {
  privacidades: string[]
  duracionMaximaSegundos: number | null
  puedePublicarMas: boolean | null
  comentariosDeshabilitados: boolean | null
  duetDeshabilitado: boolean | null
  stitchDeshabilitado: boolean | null
}

export interface SubidaMedio {
  uploadUrl: string
  publicUrl: string
}

export interface ResumenMetricas {
  cantidad: number
  medianaAlcance: number
  medianaPorFormato: Partial<Record<Formato, number>>
  /** Hora (0-23, hora de Buenos Aires) de la publicación con más alcance. */
  mejorHora: number
  medianaNoche: number | null
  medianaResto: number | null
  mejorAlcance: number
}

export interface CalendarioMes {
  /** Formato YYYY-MM (hora de Buenos Aires). */
  mes: string
  publicadas: Publicada[]
  /** Piezas guardadas desde la app. Con la publicación apagada en el backend no llega o llega vacío. */
  programadas?: Programada[]
  /** Historias de Instagram del mes: aparte de `publicadas` para no mezclarlas con las métricas. */
  historias?: Historia[]
  ideas: Idea[]
  resumen: ResumenMetricas
}
