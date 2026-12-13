import { http, HttpResponse } from 'msw'
import {
  ErrorRegistroMock,
  crearComercio,
  renombrarComercio,
  redesDeConexion,
  yo,
} from '../registro'
import { completarSeleccion, conectar, estadoOnboarding, volverDelOAuth } from '../onboarding'
import type { PedidoConectar } from '@/api/onboarding'

/** Responde con el resultado, o con el error del mock tal como lo mandaría el backend. */
async function responder(fn: () => Response | Promise<Response>): Promise<Response> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof ErrorRegistroMock) return HttpResponse.json(e.cuerpo, { status: e.status })
    throw e
  }
}

export const registroHandlers = [
  http.get('*/api/yo', () => responder(() => HttpResponse.json(yo()))),
  http.post('*/api/comercio', ({ request }) =>
    responder(async () => {
      const cuerpo = (await request.json().catch(() => ({}))) as { nombre?: unknown }
      const { comercio, estado } = crearComercio(cuerpo)
      return HttpResponse.json(comercio, { status: estado })
    }),
  ),
  http.patch('*/api/comercio', ({ request }) =>
    responder(async () =>
      HttpResponse.json(renombrarComercio((await request.json().catch(() => ({}))) as object)),
    ),
  ),
  http.get('*/api/conexion/redes', () => responder(() => HttpResponse.json(redesDeConexion()))),
  http.get('*/api/onboarding/status', () => responder(() => HttpResponse.json(estadoOnboarding()))),
  http.post('*/api/onboarding/connect', ({ request }) =>
    responder(async () => HttpResponse.json(conectar((await request.json()) as PedidoConectar))),
  ),
  http.get('*/api/onboarding/callback', ({ request }) =>
    responder(() => {
      const id = new URL(request.url).searchParams.get('conexion') ?? ''
      return HttpResponse.json(volverDelOAuth(id))
    }),
  ),
  http.post('*/api/onboarding/complete-selection', ({ request }) =>
    responder(async () =>
      HttpResponse.json(
        completarSeleccion((await request.json()) as { conexionId: string; optionIds: string[] }),
      ),
    ),
  ),
]
