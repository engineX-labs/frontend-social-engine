import { useState } from 'react'
import { urlDeImagen } from '@/api/http'
import { inicialesDe } from '@/domain/marca'
import { cn } from '@/lib/utils'

const TAMANOS = {
  sm: 'size-6 text-[10px]',
  md: 'size-8 text-xs',
  lg: 'size-16 text-xl',
} as const

/**
 * El logo del comercio: su foto de perfil de Instagram (o TikTok). Sin foto, o si no carga, las iniciales sobre el
 * color de acento: nunca una imagen rota. Es decorativo: el nombre va al lado, en texto.
 */
export function LogoComercio({
  nombre,
  fotoUrl,
  tamano = 'md',
  className,
}: {
  nombre: string
  fotoUrl: string | null
  tamano?: keyof typeof TAMANOS
  className?: string
}) {
  // Una URL que falló no se reintenta mientras sea la misma: al cambiar, se vuelve a probar.
  const [fallida, setFallida] = useState<string | null>(null)
  const base = cn('shrink-0 rounded-full', TAMANOS[tamano], className)
  if (fotoUrl && fallida !== fotoUrl)
    return (
      <img
        src={urlDeImagen(fotoUrl)}
        alt=""
        decoding="async"
        onError={() => setFallida(fotoUrl)}
        className={cn(base, 'bg-inset object-cover')}
      />
    )
  return (
    <span
      aria-hidden="true"
      className={cn(
        base,
        'grid place-items-center bg-accent-soft font-extrabold text-accent-ink select-none',
      )}
    >
      {inicialesDe(nombre)}
    </span>
  )
}
