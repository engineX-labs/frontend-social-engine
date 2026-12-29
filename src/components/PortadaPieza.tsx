import { useState } from 'react'
import { urlDeImagen } from '@/api/http'
import { portadaDePieza } from '@/domain/publicacion'
import type { Programada } from '@/domain/types'
import { cn } from '@/lib/utils'
import { PlantillaPortada } from './PlantillaPortada'

/**
 * Portada 4:5 de una pieza guardada desde la app: la elegida o la primera imagen (en una ya publicada, la
 * copia propia del backend). Un video sin portada muestra un fotograma (el navegador lo pide con
 * `preload="metadata"`). Sin nada que mostrar, o si el archivo ya no carga (Zernio borra lo subido poco
 * después de publicar), la plantilla del formato: nunca un hueco ni una imagen rota.
 */
export function PortadaPieza({
  pieza,
  className,
}: {
  pieza: Pick<Programada, 'portadaUrl' | 'medios' | 'formato'>
  className?: string
}) {
  // Una URL que falló no se reintenta mientras sea la misma: al cambiar, se vuelve a probar.
  const [fallida, setFallida] = useState<string | null>(null)
  const imagen = portadaDePieza(pieza)
  const url = imagen ?? pieza.medios.find((m) => m.tipo === 'video')?.url ?? null
  const base = 'size-full bg-inset object-cover'
  if (!url || fallida === url)
    return (
      <PlantillaPortada
        formato={pieza.formato}
        vencida={Boolean(url)}
        decorativa
        className={className}
      />
    )
  if (imagen)
    return (
      <img
        src={urlDeImagen(url)}
        alt=""
        decoding="async"
        onError={() => setFallida(url)}
        className={cn(base, className)}
      />
    )
  return (
    <video
      src={`${url}#t=0.1`}
      muted
      playsInline
      preload="metadata"
      aria-hidden="true"
      tabIndex={-1}
      onError={() => setFallida(url)}
      className={cn(base, 'pointer-events-none', className)}
    />
  )
}
