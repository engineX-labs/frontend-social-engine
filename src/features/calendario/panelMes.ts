import { situacionDe, type SituacionProgramada } from '@/domain/publicacion'
import type { CalendarioMes, Idea } from '@/domain/types'
import { claveDia, diasDeGrilla } from '@/lib/fecha'
import { programadasDelCalendario, type ProgramadaConFecha } from './agrupar'

/** Un fallo que el usuario tiene que mirar: falló o quedó confirmado que no se publicó. */
const FALLOS: readonly SituacionProgramada[] = ['fallida', 'no-se-publico']
/** Piezas guardadas que van camino a publicarse (los borradores con fecha todavía no). */
const PLANIFICADAS: readonly SituacionProgramada[] = ['programada', 'publicando', 'confirmando']

export const esFallo = (p: ProgramadaConFecha): boolean => FALLOS.includes(situacionDe(p))

/** Las piezas del mes que fallaron, la más próxima primero. */
export function fallosDelMes(datos: CalendarioMes): ProgramadaConFecha[] {
  return programadasDelCalendario(datos)
    .filter(esFallo)
    .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))
}

/** Las próximas piezas programadas desde `hoy` (YYYY-MM-DD, hora de Buenos Aires), la más cercana primero. */
export function proximasProgramadas(
  datos: CalendarioMes,
  hoy: string,
  cuantas: number,
): ProgramadaConFecha[] {
  return programadasDelCalendario(datos)
    .filter((p) => situacionDe(p) === 'programada' && claveDia(p.fecha) >= hoy)
    .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))
    .slice(0, cuantas)
}

/** Las ideas de Fidel del mes, la primera en fecha primero. */
export const ideasPorFecha = (ideas: readonly Idea[]): Idea[] =>
  [...ideas].sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))

export interface SemanaDelMes {
  /** Primer y último día de la semana de la grilla (YYYY-MM-DD, lunes a domingo). */
  desde: string
  hasta: string
  /** Publicaciones y piezas programadas de esa semana que son de este mes (sin ideas ni fallos). */
  cantidad: number
}

export interface RitmoDelMes {
  publicadas: number
  programadas: number
  ideas: number
  /** Publicadas más programadas: lo que ya está hecho o encaminado. */
  confirmadas: number
  semanas: SemanaDelMes[]
}

/**
 * Cuánto hay en el mes y cómo se reparte por semana. Solo cuenta lo que hay: el backend no tiene una
 * meta de ritmo, así que no se juzga ninguna semana.
 */
export function ritmoDelMes(datos: CalendarioMes, mes: string): RitmoDelMes {
  const guardadas = programadasDelCalendario(datos)
  const yaPublicadas = guardadas.filter((p) => situacionDe(p) === 'publicada')
  const encaminadas = guardadas.filter((p) => PLANIFICADAS.includes(situacionDe(p)))
  const diasConPieza = [
    ...datos.publicadas.map((p) => claveDia(p.fecha)),
    ...yaPublicadas.map((p) => claveDia(p.fecha)),
    ...encaminadas.map((p) => claveDia(p.fecha)),
  ].filter((d) => d.startsWith(mes))

  const dias = diasDeGrilla(mes)
  const semanas: SemanaDelMes[] = []
  for (let i = 0; i < dias.length; i += 7) {
    const semana = dias.slice(i, i + 7)
    semanas.push({
      desde: semana[0]!,
      hasta: semana[6]!,
      cantidad: diasConPieza.filter((d) => semana.includes(d)).length,
    })
  }
  const publicadas = datos.publicadas.length + yaPublicadas.length
  return {
    publicadas,
    programadas: encaminadas.length,
    ideas: datos.ideas.length,
    confirmadas: publicadas + encaminadas.length,
    semanas,
  }
}

/** Tipo de dato con el que se arrastra un borrador desde «Tu mes» hasta un día de la grilla. */
export const TIPO_ARRASTRE = 'application/x-borrador-sin-fecha'
/** Tipo de dato con el que se arrastra una pieza programada de un día a otro. */
export const TIPO_ARRASTRE_PROGRAMADA = 'application/x-pieza-programada'
/** Marca del día de origen: al pasar por encima solo se leen los tipos, no los datos. */
export const tipoDeOrigen = (dia: string) => `application/x-origen-${dia}`
