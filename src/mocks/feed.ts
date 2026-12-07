import type { CabeceraDelFeed, FiltroRed, PaginaDelFeed, PublicacionFeed } from '@/domain/feed'
import type { PublicadaDelDetalle } from '@/domain/types'
import { fechaDemo, PUBLICADAS } from './datos'
import { portadaDemo } from './portadas'

/**
 * El backend del feed en memoria: las publicaciones de Instagram del calendario, más videos de TikTok y dos
 * publicaciones recién salidas, todavía sin cifras ni portada. Del más nuevo al más viejo.
 */
const TIKTOK: PublicacionFeed[] = Array.from({ length: 12 }, (_, i) => ({
  id: `tk-${i + 1}`,
  red: 'tiktok' as const,
  formato: 'Video' as const,
  fecha: fechaDemo(i < 6 ? 11 : 10, i < 6 ? 2 + i * 2 : 5 + (i - 6) * 3, 19, 10 + i),
  copy: `Un día en el local, parte ${i + 1}.`,
  portadaUrl: portadaDemo(i + 3, 'Video'),
  urlPublicacion: `https://www.tiktok.com/@casaalamo/video/${1000 + i}`,
  alcance: 800 + i * 130,
  interacciones: 40 + i * 9,
}))

const RECIENTES: PublicacionFeed[] = [
  {
    id: 'nueva-1',
    red: 'instagram',
    formato: 'Foto',
    fecha: fechaDemo(11, 14, 9, 30),
    copy: 'Recién publicada: todavía no hay cifras.',
    portadaUrl: null,
    urlPublicacion: 'https://www.instagram.com/p/demo-nueva/',
    alcance: null,
    interacciones: null,
  },
  {
    id: 'nueva-2',
    red: 'tiktok',
    formato: 'Video',
    fecha: fechaDemo(11, 13, 21, 0),
    copy: 'Otro video recién salido.',
    portadaUrl: null,
    urlPublicacion: null,
    alcance: null,
    interacciones: null,
  },
]

const DE_INSTAGRAM: PublicacionFeed[] = PUBLICADAS.map((p) => ({
  id: p.id,
  red: p.red,
  formato: p.formato as PublicacionFeed['formato'],
  fecha: p.fecha,
  copy: p.copy,
  portadaUrl: p.portadaUrl,
  urlPublicacion: `https://www.instagram.com/p/demo-${p.id}/`,
  alcance: p.alcance,
  interacciones: p.interacciones,
}))

export const FEED: PublicacionFeed[] = [...RECIENTES, ...DE_INSTAGRAM, ...TIKTOK].sort(
  (a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id),
)

/** Cuántas publicaciones trae cada página del mock: con los datos de ejemplo alcanza para ver «Cargar más». */
export const PAGINA_DEMO = 18

const aCursor = (desde: number) => btoa(String(desde))
const desdeCursor = (cursor: string | null) => (cursor ? Number(atob(cursor)) : 0)

export function paginaDelFeed(
  cursor: string | null,
  red: FiltroRed,
  limite: number,
): PaginaDelFeed {
  const todas = red === 'todas' ? FEED : FEED.filter((p) => p.red === red)
  const desde = desdeCursor(cursor)
  const publicaciones = todas.slice(desde, desde + limite)
  return {
    publicaciones,
    siguiente: desde + limite < todas.length ? aCursor(desde + limite) : null,
  }
}

export function cabeceraDelFeed(): CabeceraDelFeed {
  const cuenta = (red: 'instagram' | 'tiktok') => FEED.filter((p) => p.red === red).length
  return {
    redes: [
      {
        red: 'instagram',
        username: 'casa_alamo',
        perfilUrl: 'https://www.instagram.com/casa_alamo/',
        publicaciones: cuenta('instagram'),
        seguidores: 1284,
      },
      {
        red: 'tiktok',
        username: 'casaalamo',
        perfilUrl: 'https://www.tiktok.com/@casaalamo',
        publicaciones: cuenta('tiktok'),
        seguidores: 342,
      },
    ],
  }
}

/** Lo que devuelve `GET /api/items/{id}` para una publicación del feed que el calendario no tiene. */
export function detalleDelFeed(id: string): PublicadaDelDetalle | null {
  const p = FEED.find((x) => x.id === id)
  if (!p) return null
  return { tipo: 'publicada', analisis: '', ...p }
}
