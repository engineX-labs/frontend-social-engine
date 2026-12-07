import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { redesDeConexionQuery } from '@/api/registro'
import { esperandoPrimerSync, limpiarEsperaDelPrimerSync } from '@/api/primerSync'

export const CADA_MS = 3_000
export const TOPE_MS = 120_000

export type EstadoPrimerSync = 'trayendo' | 'tardo' | null

/**
 * Sigue el primer sync de las redes recién conectadas. Mientras alguna esté `sincronizando` (o se esté esperando
 * el sync tras el alta) pregunta cada 3 s; cuando termina, vuelve a pedir el calendario y los ítems para que las
 * publicaciones aparezcan sin recargar. Pasados 2 minutos deja de preguntar.
 * - `trayendo`: todavía está en curso.
 * - `tardo`: pasó el tope y sigue sin terminar (el job diario lo completa).
 * - `null`: nada que avisar.
 */
export function usePrimerSync({ cadaMs = CADA_MS, topeMs = TOPE_MS } = {}): EstadoPrimerSync {
  const consultas = useQueryClient()
  const [vencio, setVencio] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setVencio(true), topeMs)
    return () => clearTimeout(t)
  }, [topeMs])

  const esperaDelAlta = useRef(esperandoPrimerSync())
  const { data } = useQuery({
    ...redesDeConexionQuery(),
    refetchInterval: (q) => {
      const sincronizando = q.state.data?.redes.some((r) => r.sincronizando) ?? false
      return (sincronizando || esperaDelAlta.current) && !vencio ? cadaMs : false
    },
  })
  const sincronizando = data?.redes.some((r) => r.sincronizando) ?? false

  const venia = useRef(false)
  useEffect(() => {
    if (!data) return
    const termino = !sincronizando && (venia.current || esperaDelAlta.current)
    venia.current = sincronizando
    if (!termino) return
    esperaDelAlta.current = false
    limpiarEsperaDelPrimerSync()
    void consultas.invalidateQueries({ queryKey: ['calendario'] })
    void consultas.invalidateQueries({ queryKey: ['item'] })
    void consultas.invalidateQueries({ queryKey: ['feed'] })
  }, [data, sincronizando, consultas])

  if (!sincronizando) return null
  return vencio ? 'tardo' : 'trayendo'
}
