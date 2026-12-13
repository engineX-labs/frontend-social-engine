import { useState } from 'react'
import type { Opcion } from '@/api/onboarding'
import { Boton } from '@/components/ui/Boton'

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
      className="flex flex-col gap-3"
    >
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-base font-bold">¿Qué cuenta querés conectar?</legend>
        {opciones.map((opcion) => (
          <label
            key={opcion.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line bg-raised p-3 has-checked:border-accent"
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
      <Boton
        type="submit"
        variante="primario"
        disabled={!elegida || ocupado}
        className="self-start"
      >
        {ocupado ? 'Conectando…' : 'Conectar esta cuenta'}
      </Boton>
    </form>
  )
}
