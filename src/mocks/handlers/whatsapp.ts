import { http, HttpResponse } from 'msw'
import { contactoDelMock, fijarWhatsapp, whatsappGuardado } from '../whatsapp'

const invalido = (detalle: string) => HttpResponse.json({ detalle }, { status: 422 })

export const whatsappHandlers = [
  http.get('*/api/whatsapp', () => HttpResponse.json(contactoDelMock())),
  http.put('*/api/whatsapp', async ({ request }) => {
    const cuerpo = (await request.json()) as { telefono?: string; acepta?: boolean }
    if (cuerpo.acepta !== true)
      return invalido('Hace falta aceptar recibir los avisos por WhatsApp')
    const telefono = cuerpo.telefono?.replace(/[\s()+-]/g, '') ?? whatsappGuardado()?.telefono
    if (!telefono) return invalido('Escribí tu número de celular')
    if (!/^\d{10,15}$/.test(telefono))
      return invalido('Escribí el número con código de país, entre 10 y 15 dígitos')
    if (/^54(?!9)/.test(telefono))
      return invalido('En Argentina, WhatsApp usa 549 + característica + número (falta el 9)')
    fijarWhatsapp({ telefono, baja: false })
    return HttpResponse.json(contactoDelMock())
  }),
  http.delete('*/api/whatsapp', () => {
    const actual = whatsappGuardado()
    if (!actual) return HttpResponse.json({ detalle: 'No encontrado' }, { status: 404 })
    fijarWhatsapp({ ...actual, baja: true })
    return new HttpResponse(null, { status: 204 })
  }),
]
