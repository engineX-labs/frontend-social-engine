import { useState, type DragEvent } from 'react'
import { TIPO_ARRASTRE, TIPO_ARRASTRE_PROGRAMADA, tipoDeOrigen } from './panelMes'

interface Opciones {
  /** Se soltó un borrador sin fecha sobre un día. Sin esto no se acepta. */
  onSoltar?: (id: string, dia: string) => void
  /** Se soltó una pieza programada sobre un día. Sin esto no se acepta. */
  onMover?: (id: string, dia: string) => void
}

/**
 * Un día del calendario como destino de lo que se arrastra: un borrador sin fecha de «Tu mes» o una
 * pieza ya programada. `aviso(dia)` es el texto a mostrar mientras algo está sobre ese día.
 */
export function useSoltarEnDia({ onSoltar, onMover }: Opciones) {
  const [sobre, setSobre] = useState<{ dia: string; aviso: string } | null>(null)
  const destinos = [
    { tipo: TIPO_ARRASTRE, soltar: onSoltar, aviso: 'Soltá para programar' },
    { tipo: TIPO_ARRASTRE_PROGRAMADA, soltar: onMover, aviso: 'Soltá para mover acá' },
  ]
  /** El día del que salió una pieza no es un destino: soltarla ahí no cambia nada. */
  const destinoDe = (e: DragEvent, dia: string) =>
    e.dataTransfer.types.includes(tipoDeOrigen(dia))
      ? undefined
      : destinos.find((d) => d.soltar && e.dataTransfer.types.includes(d.tipo))
  return {
    aviso: (dia: string) => (sobre?.dia === dia ? sobre.aviso : null),
    /** Manejadores del elemento del día; vacío si ese día no acepta nada (pasado o de otro mes). */
    destino: (dia: string, acepta: boolean) =>
      acepta && (onSoltar || onMover)
        ? {
            onDragOver: (e: DragEvent) => {
              const d = destinoDe(e, dia)
              if (!d) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              if (sobre?.dia !== dia || sobre.aviso !== d.aviso) setSobre({ dia, aviso: d.aviso })
            },
            onDragLeave: (e: DragEvent) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                setSobre((actual) => (actual?.dia === dia ? null : actual))
            },
            onDrop: (e: DragEvent) => {
              const d = destinoDe(e, dia)
              const id = d && e.dataTransfer.getData(d.tipo)
              setSobre(null)
              if (!d || !id) return
              e.preventDefault()
              d.soltar?.(id, dia)
            },
          }
        : {},
  }
}
