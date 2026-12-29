import { Film } from 'lucide-react'
import { useState } from 'react'
import { Portada } from '@/components/Portada'
import type { Medio, TipoPieza } from '@/domain/types'

/**
 * Un archivo subido de una pieza. Zernio lo borra poco después de publicar: si ya no carga se muestra
 * `respaldo` (la portada de la pieza) y, si tampoco está, la plantilla del formato.
 */
export function ArchivoDePieza({
  medio,
  etiqueta,
  respaldo,
  formato,
}: {
  medio: Medio
  etiqueta: string
  respaldo: string | null
  formato: TipoPieza
}) {
  const [fallida, setFallida] = useState<string | null>(null)
  if (fallida === medio.url)
    return <Portada url={respaldo === medio.url ? null : respaldo} formato={formato} />
  const clase = 'absolute inset-0 size-full object-cover'
  const alFallar = () => setFallida(medio.url)
  return (
    <>
      <Film className="size-6 text-muted" aria-hidden="true" />
      {medio.tipo === 'imagen' ? (
        <img src={medio.url} alt={etiqueta} loading="lazy" onError={alFallar} className={clase} />
      ) : (
        <video
          src={medio.url}
          preload="metadata"
          muted
          aria-label={etiqueta}
          onError={alFallar}
          className={clase}
        />
      )}
    </>
  )
}
