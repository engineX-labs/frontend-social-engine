import { http, HttpResponse } from 'msw'
import { fijarInforme, informeDelMock, informeDemo } from '../informe'

/** Como el backend: el último informe o el de la semana pedida; reintentar devuelve uno listo. */
export const informeHandlers = [
  http.get('*/api/informe', ({ request }) => {
    const informe = informeDelMock(new URL(request.url).searchParams.get('semana') ?? undefined)
    return informe
      ? HttpResponse.json(informe)
      : HttpResponse.json({ detalle: 'Todavía no hay informe de esa semana' }, { status: 404 })
  }),
  http.post('*/api/informe/reintentar', ({ request }) => {
    const semana = new URL(request.url).searchParams.get('semana') ?? undefined
    const listo = informeDemo(semana)
    fijarInforme(listo)
    return HttpResponse.json(listo)
  }),
]
