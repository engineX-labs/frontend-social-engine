import type { DragEvent } from 'react'
import { claveDia } from '@/lib/fecha'
import type { ProgramadaConFecha } from './agrupar'
import { TIPO_ARRASTRE_PROGRAMADA, tipoDeOrigen } from './panelMes'

/** Lo que hace arrastrable a una pieza programada, igual en la grilla del mes y en la semana. */
export const arrastreDeProgramada = (pieza: ProgramadaConFecha) => ({
  draggable: true,
  title: 'Arrastrala a otro día para reprogramarla',
  onDragStart: (e: DragEvent) => {
    e.dataTransfer.setData(TIPO_ARRASTRE_PROGRAMADA, pieza.id)
    e.dataTransfer.setData(tipoDeOrigen(claveDia(pieza.fecha)), pieza.id)
    e.dataTransfer.setData('text/plain', pieza.id)
    e.dataTransfer.effectAllowed = 'move'
  },
})
