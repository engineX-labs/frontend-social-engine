import { useEffect, useState } from 'react'
import { ApiError } from '@/api/http'
import {
  useCompletarSeleccion,
  useConectar,
  useEstadoOnboarding,
  useVueltaDelOAuth,
  type PedidoConectar,
} from '@/api/onboarding'
import { irA } from '@/lib/navegar'
import { limpiarRetorno, type Retorno } from './retorno'

/**
 * Lo que hace el asistente de conexión: el intento que hay que resolver es el de la vuelta (`retorno`) o, si
 * no hay vuelta, el que quedó pendiente (`retomado`: ese no avisa si nunca se autorizó).
 */
export function useAsistente(retorno: Retorno | null) {
  const estado = useEstadoOnboarding()
  const conectar = useConectar()
  const completar = useCompletarSeleccion()
  const [intento, setIntento] = useState({ id: retorno?.conexionId ?? null, retomado: false })
  const [miroPendiente, setMiroPendiente] = useState(retorno !== null)
  if (!miroPendiente && estado.data) {
    setMiroPendiente(true)
    if (estado.data.conexionPendiente)
      setIntento({ id: estado.data.conexionPendiente, retomado: true })
  }
  const vuelta = useVueltaDelOAuth(intento.id)

  useEffect(() => {
    if (retorno) limpiarRetorno()
  }, [retorno])

  function empezar(pedido: PedidoConectar) {
    setMiroPendiente(true)
    setIntento({ id: null, retomado: false })
    completar.reset()
    conectar.mutate(pedido, {
      onSuccess: ({ authUrl, conexionId }) => {
        if (authUrl) irA(authUrl)
        else setIntento({ id: conexionId, retomado: false }) // no hizo falta salir de la app
      },
    })
  }

  const resultado = completar.data ?? vuelta.data ?? null
  return {
    estado,
    conectar,
    completar,
    vuelta,
    resultado,
    retomado: intento.retomado,
    // Con `authUrl` el navegador ya está saliendo: los botones quedan apagados.
    ocupado: conectar.isPending || Boolean(conectar.data?.authUrl),
    empezar,
    elegir: (opcionId: string) => {
      if (intento.id) completar.mutate({ conexionId: intento.id, optionIds: [opcionId] })
    },
  }
}

/** Los `detalle` de estos códigos están escritos para mostrarse; el resto es un mensaje genérico. */
export function mensajeDe(error: unknown, generico: string): string {
  if (error instanceof ApiError && [400, 403, 404, 409, 502, 503].includes(error.status))
    return error.message
  return generico
}
