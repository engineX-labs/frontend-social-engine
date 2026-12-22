import { Film, UserPlus, X } from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { Boton } from '@/components/ui/Boton'
import { MAX_ETIQUETAS } from '@/domain/opcionesInstagram'
import type { EtiquetaInstagram, Medio } from '@/domain/types'
import { cn } from '@/lib/utils'

const PASO = 0.02
/** Píxeles que hay que mover para que cuente como arrastre y no como un toque. */
const UMBRAL = 4
/** De 0 a 1 con 4 decimales: alcanza para un punto exacto y deja los valores legibles. */
const acotar = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 10_000) / 10_000
const porciento = (n: number | null | undefined) => Math.round((n ?? 0.5) * 100)

const FLECHAS: Record<string, [number, number]> = {
  ArrowLeft: [-PASO, 0],
  ArrowRight: [PASO, 0],
  ArrowUp: [0, -PASO],
  ArrowDown: [0, PASO],
}

interface Props {
  /** Los archivos ya subidos, en el orden de la publicación. */
  medios: readonly Medio[]
  valor: EtiquetaInstagram[]
  onChange: (valor: EtiquetaInstagram[]) => void
  disabled?: boolean
  /** Clases de los campos de texto del formulario. */
  claseCampo: string
}

/**
 * Etiquetar personas: en una imagen se toca el punto y se escribe el usuario; en un video va solo el
 * usuario. Cada etiqueta guarda la URL de su archivo, así reordenar un carrusel no las cruza.
 */
export function EtiquetarPersonas({ medios, valor, onChange, disabled, claseCampo }: Props) {
  const id = useId()
  const [elegido, setElegido] = useState('')
  const [sinVista, setSinVista] = useState<string[]>([])
  const imagenRef = useRef<HTMLDivElement>(null)
  const enfocarNueva = useRef(false)
  /** Dónde se agarró la etiqueta y a qué distancia de su centro (en fracción de la imagen). */
  const agarre = useRef({ x: 0, y: 0, dx: 0, dy: 0, arrastrando: false })
  const listaRef = useRef<HTMLUListElement>(null)
  const medio = medios.find((m) => m.url === elegido) ?? medios[0]
  const lleno = valor.length >= MAX_ETIQUETAS

  // Una etiqueta recién puesta pide el usuario enseguida.
  useEffect(() => {
    if (!enfocarNueva.current) return
    enfocarNueva.current = false
    const campos = listaRef.current?.querySelectorAll('input')
    campos?.[campos.length - 1]?.focus()
  }, [valor])

  if (!medio)
    return (
      <p className="m-0 text-xs text-muted">Subí primero el archivo para etiquetar personas.</p>
    )

  const esImagen = medio.tipo === 'imagen'
  const propias = valor
    .map((etiqueta, indice) => ({ etiqueta, indice }))
    .filter(({ etiqueta }) => etiqueta.medioUrl === medio.url)

  const cambiar = (indice: number, cambios: Partial<EtiquetaInstagram>) =>
    onChange(valor.map((e, i) => (i === indice ? { ...e, ...cambios } : e)))
  const agregar = (punto?: { x: number; y: number }) => {
    if (disabled || lleno) return
    enfocarNueva.current = true
    onChange([
      ...valor,
      { usuario: '', medioUrl: medio.url, ...(esImagen ? (punto ?? { x: 0.5, y: 0.5 }) : {}) },
    ])
  }
  const puntoDe = (e: MouseEvent | PointerEvent) => {
    const r = imagenRef.current?.getBoundingClientRect()
    if (!r?.width || !r.height) return null
    return {
      x: acotar((e.clientX - r.left) / r.width),
      y: acotar((e.clientY - r.top) / r.height),
    }
  }
  const moverConTeclado = (e: KeyboardEvent, indice: number, etiqueta: EtiquetaInstagram) => {
    const paso = FLECHAS[e.key]
    if (!paso) return
    e.preventDefault()
    cambiar(indice, {
      x: acotar((etiqueta.x ?? 0.5) + paso[0]),
      y: acotar((etiqueta.y ?? 0.5) + paso[1]),
    })
  }

  return (
    <div className="grid gap-3">
      {medios.length > 1 && (
        <div role="group" aria-label="Archivo a etiquetar" className="flex flex-wrap gap-2">
          {medios.map((m, i) => {
            const cuantas = valor.filter((e) => e.medioUrl === m.url).length
            return (
              <button
                key={m.url}
                type="button"
                aria-pressed={m.url === medio.url}
                onClick={() => setElegido(m.url)}
                className={cn(
                  'min-h-11 rounded-md border px-3 text-sm font-semibold transition-colors duration-(--dur-fast) ease-brand',
                  m.url === medio.url
                    ? 'border-accent bg-accent-soft'
                    : 'border-line bg-raised hover:border-line-strong',
                )}
              >
                {m.tipo === 'imagen' ? 'Imagen' : 'Video'} {i + 1}
                {cuantas > 0 && ` · ${cuantas} ${cuantas === 1 ? 'etiqueta' : 'etiquetas'}`}
              </button>
            )
          })}
        </div>
      )}

      {!esImagen ? (
        <p className="m-0 flex items-center gap-2 text-xs text-muted">
          <Film className="size-4 shrink-0" aria-hidden="true" />
          En un video se etiqueta a la persona, sin marcar un punto.
        </p>
      ) : sinVista.includes(medio.url) ? (
        <p className="m-0 text-xs text-muted">
          No pudimos mostrar la imagen. Podés agregar la etiqueta igual: queda en el centro.
        </p>
      ) : (
        <>
          <p className="m-0 text-xs text-muted">
            Tocá la imagen donde va la etiqueta. Para moverla, arrastrala o usá las flechas.
          </p>
          <div
            ref={imagenRef}
            data-testid="imagen-a-etiquetar"
            onClick={(e) => {
              const punto = puntoDe(e)
              if (punto) agregar(punto)
            }}
            className={cn(
              'relative mx-auto w-fit max-w-full overflow-hidden rounded-lg bg-inset',
              disabled || lleno ? 'cursor-not-allowed' : 'cursor-crosshair',
            )}
          >
            {/* Entera y sin recortar: el punto se mide sobre la imagen que se publica. */}
            <img
              src={medio.url}
              alt="Imagen para etiquetar"
              draggable={false}
              onError={() => setSinVista((xs) => [...xs, medio.url])}
              className="block max-h-96 max-w-full select-none"
            />
            {propias.map(({ etiqueta, indice }) => (
              <button
                key={indice}
                type="button"
                disabled={disabled}
                aria-label={`Etiqueta de ${etiqueta.usuario ? `@${etiqueta.usuario.replace(/^@/, '')}` : 'una persona sin nombre'}, a ${porciento(etiqueta.x)} % de la izquierda y ${porciento(etiqueta.y)} % de arriba. Movela con las flechas.`}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => moverConTeclado(e, indice, etiqueta)}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  const punto = puntoDe(e)
                  agarre.current = {
                    x: e.clientX,
                    y: e.clientY,
                    dx: punto ? punto.x - (etiqueta.x ?? 0.5) : 0,
                    dy: punto ? punto.y - (etiqueta.y ?? 0.5) : 0,
                    arrastrando: false,
                  }
                }}
                onPointerMove={(e) => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                  const g = agarre.current
                  if (Math.hypot(e.clientX - g.x, e.clientY - g.y) >= UMBRAL) g.arrastrando = true
                  const punto = puntoDe(e)
                  if (g.arrastrando && punto)
                    cambiar(indice, { x: acotar(punto.x - g.dx), y: acotar(punto.y - g.dy) })
                }}
                style={{
                  left: `${(etiqueta.x ?? 0.5) * 100}%`,
                  top: `${(etiqueta.y ?? 0.5) * 100}%`,
                }}
                className="absolute grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-full active:cursor-grabbing"
              >
                <span className="size-5 rounded-full border-2 border-on-accent bg-accent shadow-md" />
              </button>
            ))}
          </div>
        </>
      )}

      {propias.length > 0 && (
        <ul ref={listaRef} className="m-0 grid list-none gap-2 p-0">
          {propias.map(({ etiqueta, indice }, n) => (
            <li key={indice} className="flex items-center gap-2">
              <label htmlFor={`${id}-${indice}`} className="sr-only">
                Usuario de la etiqueta {n + 1}
              </label>
              <input
                id={`${id}-${indice}`}
                value={etiqueta.usuario}
                disabled={disabled}
                placeholder="@usuario"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => cambiar(indice, { usuario: e.target.value })}
                className={claseCampo}
              />
              <Boton
                variante="fantasma"
                disabled={disabled}
                aria-label={`Quitar la etiqueta ${n + 1}`}
                onClick={() => onChange(valor.filter((_, i) => i !== indice))}
              >
                <X className="size-4" aria-hidden="true" />
              </Boton>
            </li>
          ))}
        </ul>
      )}

      <Boton disabled={disabled || lleno} onClick={() => agregar()} className="justify-self-start">
        <UserPlus className="size-4" aria-hidden="true" />
        Agregar etiqueta
      </Boton>
      {lleno && (
        <p className="m-0 text-xs text-muted">Llegaste al máximo de {MAX_ETIQUETAS} etiquetas.</p>
      )}
    </div>
  )
}
