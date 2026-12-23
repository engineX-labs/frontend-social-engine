import { mesEnMinuscula } from './formato'

const pad = (n: number) => String(n).padStart(2, '0')

function aFecha(dia: string): Date {
  const [a = 1970, m = 1, d = 1] = dia.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d))
}

function aClave(f: Date): string {
  return `${f.getUTCFullYear()}-${pad(f.getUTCMonth() + 1)}-${pad(f.getUTCDate())}`
}

/** Los 7 días (YYYY-MM-DD) de la semana de `dia`, de lunes a domingo. */
export function diasDeSemana(dia: string): string[] {
  const f = aFecha(dia)
  const lunes = Date.UTC(
    f.getUTCFullYear(),
    f.getUTCMonth(),
    f.getUTCDate() - ((f.getUTCDay() + 6) % 7),
  )
  return Array.from({ length: 7 }, (_, i) => aClave(new Date(lunes + i * 86_400_000)))
}

/** El mismo día de la semana, `n` semanas después (o antes, si es negativo). */
export function desplazarSemana(dia: string, n: number): string {
  const f = aFecha(dia)
  return aClave(new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate() + n * 7)))
}

/** Los meses (YYYY-MM) que toca una semana: uno, o dos si cruza el fin de mes. */
export function mesesDeSemana(dias: readonly string[]): string[] {
  return [...new Set(dias.map((d) => d.slice(0, 7)))]
}

/**
 * Título de una semana: «7–13 de diciembre 2026»; si cruza de mes, «30 nov – 6 dic 2026»; si cruza de
 * año, «28 dic 2026 – 3 ene 2027». El año va siempre al final (la barra lo pone en gris). Con `corto`
 * (celular), el mes va abreviado y el año una sola vez: «7–13 dic 2026», «28 dic – 3 ene 2027».
 */
export function tituloDeSemana(dias: readonly string[], corto = false): string {
  const primero = dias[0]!
  const ultimo = dias[dias.length - 1]!
  const [a1, m1, d1] = primero.split('-').map(Number) as [number, number, number]
  const [a2, m2, d2] = ultimo.split('-').map(Number) as [number, number, number]
  const abreviado = (dia: string) => mesEnMinuscula(dia.slice(0, 7)).slice(0, 3)
  if (a1 === a2 && m1 === m2 && corto) return `${d1}–${d2} ${abreviado(primero)} ${a1}`
  if (a1 === a2 && m1 === m2) return `${d1}–${d2} de ${mesEnMinuscula(primero.slice(0, 7))} ${a1}`
  if (a1 === a2 || corto) return `${d1} ${abreviado(primero)} – ${d2} ${abreviado(ultimo)} ${a2}`
  return `${d1} ${abreviado(primero)} ${a1} – ${d2} ${abreviado(ultimo)} ${a2}`
}
