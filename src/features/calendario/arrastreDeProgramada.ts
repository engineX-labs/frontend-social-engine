import type { DragEvent } from 'react'
import { TIPO_ARRASTRE_PROGRAMADA } from './panelMes'

/** Lo que hace arrastrable a una pieza programada, igual en la grilla del mes y en la semana. */
export const arrastreDeProgramada = (id: string) => ({
  draggable: true,
  title: 'Arrastrala a otro día para reprogramarla',
  onDragStart: (e: DragEvent) => {
    e.dataTransfer.setData(TIPO_ARRASTRE_PROGRAMADA, id)
    e.dataTransfer.setData('text/plain', id)
    e.dataTransfer.effectAllowed = 'move'
  },
})
