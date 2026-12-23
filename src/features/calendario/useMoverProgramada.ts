import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { mensajeDePublicar } from '@/api/errores'
import { ApiError } from '@/api/http'
import { programadaQuery, useEditarProgramada } from '@/api/publicacion'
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

const cuando = (fecha: string) => `el ${diaLargo(fecha)} a las ${hora(fecha)}`

/**
 * Reprograma una pieza al soltarla en otro día: conserva la hora, guarda enseguida y ofrece
 * «Deshacer». Si no se puede, la pieza queda donde estaba y se dice por qué.
 */
export function useMoverProgramada() {
  const editar = useEditarProgramada()
  const queryClient = useQueryClient()
  const enCurso = useRef(new Set<string>())
  const [moviendo, setMoviendo] = useState<ReadonlySet<string>>(() => new Set())

  /** Los errores van en su propio aviso: el de «Deshacer» sigue a la vista y se puede reintentar. */
  const avisarError = (id: string, texto: string) => toast.error(texto, { id: `mover-error-${id}` })

  /** Corre `guardar` de a una por pieza; `alGuardar` se llama con el calendario ya actualizado. */
  async function guardarFecha(
    id: string,
    fecha: string,
    { antes, alGuardar }: { antes?: () => Promise<boolean>; alGuardar: () => void },
  ) {
    if (enCurso.current.has(id)) {
      avisarError(id, 'Todavía se está guardando. Probá de nuevo en unos segundos.')
      return
    }
    const problema = validarFecha(fecha, Date.now())
    if (problema) {
      avisarError(id, `No la movimos. ${problema}.`)
      return
    }
    enCurso.current.add(id)
    setMoviendo(new Set(enCurso.current))
    try {
      if (antes && !(await antes())) return
      await conReintentoSiProcesando(() =>
        editar.mutateAsync({ id, cambios: { programadaPara: fecha } }),
      )
      toast.dismiss(`mover-error-${id}`)
      alGuardar()
    } catch (e) {
      avisarError(
        id,
        e instanceof ApiError
          ? `No la movimos. ${mensajeDePublicar(e, 'Probá de nuevo en unos segundos.')}`
          : // Sin respuesta no se sabe si llegó a guardarse.
            'No pudimos confirmar el cambio. Fijate en el calendario en qué día quedó.',
      )
    } finally {
      enCurso.current.delete(id)
      setMoviendo(new Set(enCurso.current))
    }
  }

  const deshacer = (id: string, anterior: string, nueva: string) =>
    guardarFecha(id, anterior, {
      // Si la volvieron a reprogramar después, «Deshacer» no pisa ese cambio.
      antes: async () => {
        const actual = await queryClient.fetchQuery({ ...programadaQuery(id), staleTime: 0 })
        if (actual.fecha && Date.parse(actual.fecha) === Date.parse(nueva)) return true
        toast('La publicación cambió después de moverla. La dejamos como está.', {
          id: `mover-${id}`,
          action: undefined,
        })
        return false
      },
      alGuardar: () =>
        toast(`Volvió a quedar para ${cuando(anterior)}.`, {
          id: `mover-${id}`,
          action: undefined,
        }),
    })

  const mover = (pieza: ProgramadaConFecha, dia: string) => {
    if (situacionDe(pieza) !== 'programada' || claveDia(pieza.fecha) === dia) return
    const { id, fecha: anterior } = pieza
    const nueva = fechaEnDia(anterior, dia)
    void guardarFecha(id, nueva, {
      alGuardar: () =>
        toast(`Reprogramada para ${cuando(nueva)}.`, {
          id: `mover-${id}`,
          duration: DURACION_AVISO_MS,
          action: {
            label: 'Deshacer',
            onClick: (e) => {
              // El aviso queda hasta que se sepa el resultado, que lo reemplaza.
              e.preventDefault()
              void deshacer(id, anterior, nueva)
            },
          },
        }),
    })
  }

  return { mover, moviendo }
}
