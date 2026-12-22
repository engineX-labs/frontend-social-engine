/** Avisos por WhatsApp (contrato: «Avisos por WhatsApp» de `CONTRATO-API.md` del backend). */
export interface ContactoWhatsapp {
  /** Siempre enmascarado (`…1234`): el número completo nunca vuelve del servidor. */
  telefono: string | null
  acepta: boolean
  /** Se dio de baja, desde la app o respondiendo BAJA. */
  baja: boolean
}

export type TelefonoArmado = { telefono: string } | { error: string }

const INCOMPLETO = 'Escribí el código de área y el número: son 10 dígitos en total'
const SIN_15 = 'Escribilo con el código de área y sin el 15'
/** Código de área (2 a 4 dígitos) + 15 + el resto. */
const CON_15 = /^(?:11|[23]\d{1,3})15\d+$/

/** ¿Es de otro país? Con `+` y un código que no es el de Argentina se manda tal cual. */
export const esDeOtroPais = (texto: string) => /^\s*\+(?!\s*5\s*4)\s*\d/.test(texto)

/**
 * El número como lo pide WhatsApp: solo dígitos y con código de país (en Argentina `549` + área + número).
 * Acepta lo que la persona suele escribir o pegar, pero si no está claro avisa en vez de adivinar.
 */
export function armarTelefono(texto: string): TelefonoArmado {
  if (/[^\d\s()+.-]/.test(texto)) return { error: 'Escribí solo números' }
  const digitos = texto.replace(/\D/g, '')
  if (esDeOtroPais(texto))
    return digitos.length >= 10 && digitos.length <= 15
      ? { telefono: digitos }
      : { error: 'Escribí el número completo, con el código de país' }
  // Ningún código de área empieza con 5 ni con 9: lo que venga adelante es el prefijo.
  const nacional = digitos.replace(/^54/, '').replace(/^9/, '').replace(/^0/, '')
  if (nacional.startsWith('15') || (nacional.length === 12 && CON_15.test(nacional)))
    return { error: SIN_15 }
  if (!/^(?:11|[23]\d)\d{8}$/.test(nacional)) return { error: INCOMPLETO }
  return { telefono: `549${nacional}` }
}

/** Para revisarlo antes de guardar: `+54 9 351555 1234` (el largo del código de área varía). */
export function telefonoLegible(telefono: string): string {
  const [prefijo, resto] = telefono.startsWith('549')
    ? ['+54 9 ', telefono.slice(3)]
    : ['+', telefono]
  return `${prefijo}${resto.slice(0, -4)} ${resto.slice(-4)}`
}

/** `…1234` → `1234`. */
export const terminacion = (enmascarado: string) => enmascarado.replace(/\D/g, '')
