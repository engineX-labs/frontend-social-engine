import { Clapperboard, Image, ImageOff, Layers } from 'lucide-react'
import { createElement } from 'react'

import { cn } from '@/lib/utils'
import { IconoInstagram } from './ui/IconoInstagram'

const ICONO: Partial<Record<string, typeof Image>> = {
  reel: Clapperboard,
  video: Clapperboard,
  carrusel: Layers,
  fotos: Layers,
  foto: Image,
}

/**
 * Lo que va en lugar de una portada que no hay o que ya no carga. Una historia se reconoce por el logo de
 * Instagram dentro de un anillo en tramos, como el de las historias; el resto lleva el ícono de su formato.
 * Se adapta al ancho de su caja: el texto aparece solo si entra (en una miniatura ya está al lado).
 */
export function PlantillaPortada({
  formato,
  vencida = false,
  decorativa = false,
  className,
}: {
  /** Como lo dice la pieza («historia») o la publicación («Historia»). */
  formato?: string
  /** Había una imagen y dejó de cargar. */
  vencida?: boolean
  /** Lo que muestra ya lo dice el texto de al lado: no se anuncia. */
  decorativa?: boolean
  className?: string
}) {
  const tipo = formato?.toLowerCase()
  return (
    <span
      {...(decorativa ? { 'aria-hidden': true } : { role: 'img', 'aria-label': 'Sin portada' })}
      data-plantilla={tipo ?? 'general'}
      className={cn(
        '@container flex size-full flex-col items-center justify-center gap-2 bg-ink/8 text-muted',
        className,
      )}
    >
      {tipo === 'historia' ? (
        <>
          <span className="relative grid aspect-square w-[82%] max-w-10 @min-[84px]:max-w-14 place-items-center">
            <svg viewBox="0 0 48 48" fill="none" className="absolute inset-0 size-full text-accent">
              <circle
                cx="24"
                cy="24"
                r="21"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                pathLength="60"
                strokeDasharray="15 5"
              />
            </svg>
            <IconoInstagram className="size-1/2 text-ink" />
          </span>
          <span className="hidden flex-col gap-0.5 px-2 text-center @min-[100px]:flex">
            <span className="text-sm font-bold text-ink">Historia</span>
            {vencida && (
              <span className="text-xs leading-snug">La imagen ya no está disponible</span>
            )}
          </span>
        </>
      ) : (
        createElement((tipo && ICONO[tipo]) || ImageOff, { className: 'w-1/2 max-w-6' })
      )}
    </span>
  )
}
