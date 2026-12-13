import { useCallback, useEffect, useRef, useState } from 'react'
import { streamChat } from './api'
import { borrarConversacion, cargarConversacion, guardarConversacion } from './guardado'
import type { MensajeApi, MensajeChat } from './tipos'

/** `esperando`: pidió y todavía no llegó texto. `respondiendo`: llegan deltas. */
export type EstadoChat = 'reposo' | 'esperando' | 'respondiendo'

let contador = 0
// Con prefijo propio de cada carga: los ids de lo guardado no chocan con los nuevos.
const prefijo = Math.random().toString(36).slice(2, 7)
const nuevoId = () => `m${prefijo}${++contador}`

function aPeticion(historial: MensajeChat[]): { mensajes: MensajeApi[]; itemId?: string } {
  const mensajes: MensajeApi[] = []
  for (const m of historial) {
    if (!m.texto || (m.rol === 'fidel' && m.estado !== 'listo' && m.estado !== 'detenido')) continue
    const previo = mensajes.at(-1)
    // Si una respuesta falló, dos preguntas quedan seguidas: se juntan para que los roles alternen.
    if (previo && previo.rol === m.rol) previo.texto += `\n\n${m.texto}`
    else mensajes.push({ rol: m.rol, texto: m.texto })
  }
  const ultimoUsuario = [...historial].reverse().find((m) => m.rol === 'usuario')
  return { mensajes, itemId: ultimoUsuario?.itemId }
}

/** `clave`: dónde se guarda la conversación en este navegador (`null`: no se guarda). */
export function useChat({
  itemId,
  clave = null,
  alGenerarIdeas,
}: { itemId?: string; clave?: string | null; alGenerarIdeas?: () => void } = {}) {
  const [mensajes, setMensajes] = useState<MensajeChat[]>(() => cargarConversacion(clave))
  const [estado, setEstado] = useState<EstadoChat>('reposo')
  const refMensajes = useRef<MensajeChat[]>(mensajes)
  const refAbort = useRef<AbortController | null>(null)
  const refItem = useRef(itemId)
  const refGeneroIdeas = useRef(alGenerarIdeas)
  useEffect(() => {
    refItem.current = itemId
    refGeneroIdeas.current = alGenerarIdeas
  }, [itemId, alGenerarIdeas])

  const aplicar = useCallback((fn: (prev: MensajeChat[]) => MensajeChat[]) => {
    refMensajes.current = fn(refMensajes.current)
    setMensajes(refMensajes.current)
  }, [])

  const responder = useCallback(
    async (historial: MensajeChat[]) => {
      const idFidel = nuevoId()
      const control = new AbortController()
      refAbort.current = control
      const parche = (p: Partial<MensajeChat>) =>
        aplicar((prev) => prev.map((m) => (m.id === idFidel ? { ...m, ...p } : m)))

      aplicar(() => [...historial, { id: idFidel, rol: 'fidel', texto: '', estado: 'streaming' }])
      setEstado('esperando')
      try {
        for await (const delta of streamChat(aPeticion(historial), control.signal, () =>
          refGeneroIdeas.current?.(),
        )) {
          setEstado('respondiendo')
          aplicar((prev) =>
            prev.map((m) => (m.id === idFidel ? { ...m, texto: m.texto + delta } : m)),
          )
        }
        parche({ estado: 'listo' })
      } catch (e) {
        if (control.signal.aborted) parche({ estado: 'detenido' })
        else
          parche({
            estado: 'error',
            error: e instanceof Error ? e.message : 'No pudimos hablar con Fidel.',
          })
      } finally {
        // Si el usuario ya empezó otra pregunta tras detener, no pisar su estado.
        if (refAbort.current === control || refAbort.current === null) {
          refAbort.current = null
          setEstado('reposo')
        }
      }
    },
    [aplicar],
  )

  const enviar = useCallback(
    (texto: string) => {
      const limpio = texto.trim()
      if (!limpio || refAbort.current) return false
      const usuario: MensajeChat = {
        id: nuevoId(),
        rol: 'usuario',
        texto: limpio,
        estado: 'listo',
        itemId: refItem.current,
      }
      void responder([...refMensajes.current, usuario])
      return true
    },
    [responder],
  )

  const detener = useCallback(() => {
    refAbort.current?.abort()
    refAbort.current = null
    setEstado('reposo')
  }, [])

  /** Descarta la respuesta fallida y vuelve a preguntar lo mismo. */
  const reintentar = useCallback(() => {
    if (refAbort.current) return
    const ultimo = refMensajes.current.at(-1)
    if (ultimo?.rol !== 'fidel' || ultimo.estado !== 'error') return
    void responder(refMensajes.current.slice(0, -1))
  }, [responder])

  /** Empieza de cero: corta lo que se esté respondiendo y borra lo guardado. */
  const nueva = useCallback(() => {
    refAbort.current?.abort()
    refAbort.current = null
    refMensajes.current = []
    setMensajes([])
    setEstado('reposo')
    borrarConversacion(clave)
  }, [clave])

  // Se guarda cuando Fidel terminó (no a cada trozo del stream), y solo si lo que hay en pantalla es de esa clave.
  // Este efecto va ANTES del que cambia de cuenta: así, en el render en que cambia `clave`, no escribe la
  // conversación vieja bajo la clave nueva.
  const claveCargada = useRef(clave)
  useEffect(() => {
    if (estado === 'reposo' && claveCargada.current === clave) guardarConversacion(clave, mensajes)
  }, [estado, mensajes, clave])

  // Otra cuenta: se carga su conversación. Si la clave recién llegó (antes no había cuenta) y ya se escribió algo,
  // eso se conserva y pasa a ser de esa cuenta.
  useEffect(() => {
    if (claveCargada.current === clave) return
    const antes = claveCargada.current
    claveCargada.current = clave
    if (antes === null && refMensajes.current.length > 0) return
    aplicar(() => cargarConversacion(clave))
  }, [clave, aplicar])

  useEffect(() => () => refAbort.current?.abort(), [])

  return { mensajes, estado, ocupado: estado !== 'reposo', enviar, detener, reintentar, nueva }
}
