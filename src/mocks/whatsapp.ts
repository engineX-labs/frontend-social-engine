/** `/api/whatsapp` en memoria, con los mismos estados y mensajes que el backend. */
interface Guardado {
  telefono: string
  baja: boolean
}

let guardado: Guardado | null = null

export function fijarWhatsapp(contacto: Guardado | null) {
  guardado = contacto
}
export const whatsappGuardado = () => guardado
export const reiniciarWhatsapp = () => fijarWhatsapp(null)

export function contactoDelMock() {
  return guardado
    ? {
        telefono: `…${guardado.telefono.slice(-4)}`,
        acepta: !guardado.baja,
        baja: guardado.baja,
      }
    : { telefono: null, acepta: false, baja: false }
}
