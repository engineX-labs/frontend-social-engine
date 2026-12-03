import { Info } from 'lucide-react'
import { usePrimerSync } from './usePrimerSync'

/** Arriba del calendario: avisa que se están trayendo las publicaciones de las redes recién conectadas. */
export function AvisoPrimerSync() {
  const estado = usePrimerSync()
  if (!estado) return null
  if (estado === 'tardo')
    return (
      <p
        role="status"
        className="m-0 flex items-start gap-2 rounded-lg border border-line bg-raised p-3 text-sm text-muted"
      >
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        No pudimos traer todas tus publicaciones. Lo volvemos a intentar esta noche.
      </p>
    )
  return (
    <p
      role="status"
      className="m-0 flex items-center gap-2 rounded-lg border border-line bg-raised p-3 text-sm text-muted"
    >
      <span
        aria-hidden="true"
        className="size-4 shrink-0 animate-girar rounded-full border-2 border-line border-t-accent motion-reduce:animate-none motion-reduce:border-accent"
      />
      Estamos trayendo tus publicaciones…
    </p>
  )
}
