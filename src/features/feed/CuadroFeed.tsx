import { Clapperboard, Layers } from 'lucide-react'
import { IconoRed } from '@/components/IconoRed'
import { Portada } from '@/components/Portada'
import type { PublicacionFeed } from '@/domain/feed'
import { diaLargo } from '@/lib/fecha'
import { num } from '@/lib/formato'
import { NOMBRE_RED } from '@/lib/redes'

/** El ícono del formato, como en Instagram: reel y video con el suyo, carrusel con el suyo y la foto sin ninguno. */
function IconoFormato({ formato }: { formato: PublicacionFeed['formato'] }) {
  if (formato === 'Reel' || formato === 'Video')
    return <Clapperboard className="size-4" strokeWidth={2.25} aria-hidden="true" />
  if (formato === 'Carrusel')
    return <Layers className="size-4" strokeWidth={2.25} aria-hidden="true" />
  return null
}

const CHIP = 'rounded-full bg-black/55 p-1.5 text-white backdrop-blur-sm'

/** Un cuadro de la grilla: la portada con la red arriba a la izquierda y el formato arriba a la derecha. */
export function CuadroFeed({
  pub,
  alAbrir,
}: {
  pub: PublicacionFeed
  alAbrir: (id: string) => void
}) {
  const conFormato = pub.formato !== 'Foto'
  const etiqueta = `${pub.formato} de ${NOMBRE_RED[pub.red]} del ${diaLargo(pub.fecha)}`
  return (
    <li>
      <button
        type="button"
        aria-label={etiqueta}
        onClick={() => alAbrir(pub.id)}
        className="group relative block aspect-[4/5] w-full overflow-hidden bg-inset focus-visible:z-10"
      >
        <Portada url={pub.portadaUrl} formato={pub.formato} />
        <span className={`${CHIP} absolute top-2 left-2`} aria-hidden="true">
          <IconoRed red={pub.red} className="size-4" />
        </span>
        {conFormato && (
          <span className={`${CHIP} absolute top-2 right-2`} aria-hidden="true">
            <IconoFormato formato={pub.formato} />
          </span>
        )}
        {pub.alcance !== null && (
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 flex justify-center gap-4 bg-gradient-to-t from-black/70 to-transparent px-2 pt-8 pb-2.5 text-xs font-bold text-white opacity-0 transition-opacity duration-(--dur-fast) group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <span className="cifra">{num(pub.alcance)} alcance</span>
            {pub.interacciones !== null && (
              <span className="cifra">{num(pub.interacciones)} interacciones</span>
            )}
          </span>
        )}
      </button>
    </li>
  )
}
