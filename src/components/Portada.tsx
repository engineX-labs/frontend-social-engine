import { useState } from 'react'
import { urlDeImagen } from '@/api/http'
import { cn } from '@/lib/utils'
import { PlantillaPortada } from './PlantillaPortada'
import { AvatarFidel } from './ui/AvatarFidel'

/**
 * Portada 4:5; ocupa el contenedor. Sin imagen:
 * - `idea`: marcador de Fidel (todavía no existe la pieza, es una sugerencia);
 * - si no, la plantilla de su `formato` (`PlantillaPortada`).
 * Si la imagen no carga (las URLs de CDN de Instagram y TikTok vencen), muestra la plantilla.
 */
export function Portada({
  url,
  className,
  mini = false,
  idea = false,
  formato,
}: {
  url: string | null
  className?: string
  mini?: boolean
  idea?: boolean
  formato?: string
}) {
  // Una URL que falló no se reintenta mientras sea la misma: al cambiar, se vuelve a probar.
  const [fallida, setFallida] = useState<string | null>(null)
  if (url && fallida !== url)
    return (
      <img
        src={urlDeImagen(url)}
        alt=""
        decoding="async"
        onError={() => setFallida(url)}
        className={cn('size-full bg-inset object-cover', className)}
      />
    )
  if (idea)
    return (
      <span className={cn('grid size-full place-items-center bg-fidel-soft', className)}>
        <AvatarFidel tamano={mini ? 'xs' : 'md'} className={mini ? 'size-3.5' : undefined} />
      </span>
    )
  return (
    <PlantillaPortada
      formato={formato}
      vencida={Boolean(url)}
      decorativa={mini}
      className={className}
    />
  )
}
