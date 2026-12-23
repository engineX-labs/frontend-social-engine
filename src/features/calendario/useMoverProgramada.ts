import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { mensajeDePublicar } from '@/api/errores'
import { useEditarProgramada } from '@/api/publicacion'
import { situacionDe, validarFecha } from '@/domain/publicacion'
import { conReintentoSiProcesando } from '@/features/publicar/reintento'
import { claveDia, diaLargo, hora } from '@/lib/fecha'
import type { ProgramadaConFecha } from './agrupar'

const DIA_MS = 86_400_000
/** Lo que queda a la vista «Deshacer»: más que un aviso común, porque cambia cuándo sale el post. */
const DURACION_AVISO_MS = 10_000

/** La misma hora (de Buenos Aires, sin horario de verano) en otro día YYYY-MM-DD. */
export function fechaEnDia(fecha: string, dia: string): string {
  const dias = Math.round((Date.parse(dia) - Date.parse(claveDia(fecha))) / DIA_MS)
  return new Date(Date.parse(fecha) + dias * DIA_MS).toISOString()
}

/**
 * Reprograma una pieza al soltarla en otro día: conserva la hora, guarda enseguida y ofrece
 * «Deshacer». Si no se puede, la pieza queda donde estaba y se dice por qué.
 */
export function useMoverProgramada() {
  const editar = useEditarProgramada()
  const enCurso = useRef(new Set<string>())
  const [moviendo, setMoviendo] = useState<ReadonlySet<string>>(() => new Set())

  async function reprogramar(id: string, fecha: string, alGuardar: () => void) {
    // Un aviso por pieza: el «Deshacer» de un movimiento anterior no queda colgado.
    const aviso = { id: `mover-${id}`, action: undefined }
    if (enCurso.current.has(id)) return
    const problema = validarFecha(fecha, Date.now())
    if (problema) {
      toast.error(`No la movimos. ${problema}.`, aviso)
      return
    }
    enCurso.current.add(id)
    setMoviendo(new Set(enCurso.current))
    try {
      await conReintentoSiProcesando(() =>
        editar.mutateAsync({ id, cambios: { programadaPara: fecha } }),
      )
      alGuardar()
    } catch (e) {
      const motivo = mensajeDePublicar(e, 'Probá de nuevo en unos segundos.')
      toast.error(`No la movimos. ${motivo}`, aviso)
    } finally {
      enCurso.current.delete(id)
      setMoviendo(new Set(enCurso.current))
    }
  }

  const mover = (pieza: ProgramadaConFecha, dia: string) => {
    if (situacionDe(pieza) !== 'programada' || claveDia(pieza.fecha) === dia) return
    const { id, fecha: anterior } = pieza
    const nueva = fechaEnDia(anterior, dia)
    const cuando = (f: string) => `el ${diaLargo(f)} a las ${hora(f)}`
    void reprogramar(id, nueva, () =>
      toast(`Reprogramada para ${cuando(nueva)}.`, {
        id: `mover-${id}`,
        duration: DURACION_AVISO_MS,
        action: {
          label: 'Deshacer',
          onClick: (e) => {
            // El aviso queda y se reemplaza por el resultado, también si no se pudo.
            e.preventDefault()
            void reprogramar(id, anterior, () =>
              toast(`Volvió a quedar para ${cuando(anterior)}.`, {
                id: `mover-${id}`,
                action: undefined,
              }),
            )
          },
        },
      }),
    )
  }

  return { mover, moviendo }
}
