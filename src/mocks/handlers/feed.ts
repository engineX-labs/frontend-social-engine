import { http, HttpResponse } from 'msw'
import { FILTROS_RED, type FiltroRed } from '@/domain/feed'
import { cabeceraDelFeed, PAGINA_DEMO, paginaDelFeed } from '../feed'

export const feedHandlers = [
  http.get('*/api/feed/cabecera', () => HttpResponse.json(cabeceraDelFeed())),
  http.get('*/api/feed', ({ request }) => {
    const q = new URL(request.url).searchParams
    const red = (q.get('red') ?? 'todas') as FiltroRed
    if (!FILTROS_RED.includes(red))
      return HttpResponse.json({ detalle: 'Red inválida' }, { status: 422 })
    return HttpResponse.json(
      paginaDelFeed(q.get('cursor'), red, Number(q.get('limite')) || PAGINA_DEMO),
    )
  }),
]
