import { useState } from 'react'
import type { Opcion } from '@/api/onboarding'
import { Boton } from '@/components/ui/Boton'
import { OPCION } from '@/features/contexto/estilos'
import { cn } from '@/lib/utils'
import { BarraDeAcciones } from './BarraDeAcciones'

/** Cuando el acceso alcanza varias páginas o perfiles, la persona elige cuál conectar. */
export function SelectorDeCuenta({
  opciones,
  ocupado,
  onElegir,
}: {
  opciones: Opcion[]
  ocupado: boolean
  onElegir: (opcionId: string) => void
}) {
  const [elegida, setElegida] = useState<string | null>(null)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (elegida) onElegir(elegida)
      }}
      className="flex flex-1 flex-col gap-4"
    >
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        {/* El título de la pantalla («Elegí la cuenta») ya lo dice a la vista. */}
        <legend className="sr-only">¿Qué cuenta querés conectar?</legend>
        {opciones.map((opcion) => (
          <label
            key={opcion.id}
            className={cn(
              OPCION,
              'min-h-12 border-line bg-raised font-normal has-checked:border-accent',
            )}
          >
            <input
              type="radio"
              name="cuenta"
              value={opcion.id}
              checked={elegida === opcion.id}
              onChange={() => setElegida(opcion.id)}
              className="accent-accent"
            />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{opcion.nombre}</span>
              {opcion.detalle && (
                <span className="block truncate text-sm text-muted">{opcion.detalle}</span>
              )}
            </span>
          </label>
        ))}
      </fieldset>
      <BarraDeAcciones>
        <Boton
          type="submit"
          variante="primario"
          tamano="lg"
          disabled={!elegida || ocupado}
          className="flex-1"
        >
          {ocupado ? 'Conectando…' : 'Conectar esta cuenta'}
        </Boton>
      </BarraDeAcciones>
    </form>
  )
}
