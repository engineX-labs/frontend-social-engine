import { zodResolver } from '@hookform/resolvers/zod'
import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useRenombrarComercio, useYo } from '@/api/registro'
import { IconoRed } from '@/components/IconoRed'
import { LogoComercio } from '@/components/LogoComercio'
import { Boton } from '@/components/ui/Boton'
import { NOMBRE_COMERCIO_MAX } from '@/domain/registro'

const esquema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, 'Escribí el nombre.')
    .max(NOMBRE_COMERCIO_MAX, `Hasta ${NOMBRE_COMERCIO_MAX} caracteres.`),
})
type Valores = z.infer<typeof esquema>

/** Arriba de «Perfil de marca»: el logo, el nombre (editable) y el usuario de su red principal. */
export function EncabezadoMarca() {
  const comercio = useYo().data?.comercio
  const [editando, setEditando] = useState(false)
  const red = comercio?.marca.redPrincipal

  return (
    <header className="flex items-center gap-4">
      {comercio && (
        <LogoComercio nombre={comercio.nombre} fotoUrl={comercio.marca.fotoUrl} tamano="lg" />
      )}
      <div className="grid min-w-0 gap-1">
        <h1 className="m-0 text-2xl font-extrabold">Perfil de marca</h1>
        {comercio &&
          (editando ? (
            <FormularioNombre nombre={comercio.nombre} onListo={() => setEditando(false)} />
          ) : (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="m-0 min-w-0 text-lg font-bold break-words">{comercio.nombre}</p>
              <Boton tamano="sm" onClick={() => setEditando(true)}>
                Cambiar nombre
              </Boton>
            </div>
          ))}
        {red &&
          (red.perfilUrl ? (
            <a
              href={red.perfilUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
            >
              <IconoRed red={red.plataforma} className="size-3.5" />@{red.username}
              <ExternalLink className="size-3" aria-label="Abre en otra pestaña" />
            </a>
          ) : (
            <p className="m-0 inline-flex items-center gap-1.5 text-sm font-semibold text-muted">
              <IconoRed red={red.plataforma} className="size-3.5" />@{red.username}
            </p>
          ))}
      </div>
    </header>
  )
}

function FormularioNombre({ nombre, onListo }: { nombre: string; onListo: () => void }) {
  const renombrar = useRenombrarComercio()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Valores>({ resolver: zodResolver(esquema), defaultValues: { nombre } })
  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ nombre: nuevo }) =>
        renombrar.mutate(nuevo, { onSuccess: onListo }),
      )}
      className="grid gap-2"
    >
      <label htmlFor="nombre-de-la-marca" className="text-sm font-semibold">
        Nombre de la marca
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id="nombre-de-la-marca"
          type="text"
          autoComplete="organization"
          autoFocus
          aria-invalid={errors.nombre ? true : undefined}
          aria-describedby={errors.nombre ? 'error-nombre-de-la-marca' : undefined}
          className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-inset px-3 text-sm text-ink"
          {...register('nombre')}
        />
        <Boton type="submit" variante="primario" disabled={renombrar.isPending}>
          {renombrar.isPending ? 'Guardando…' : 'Guardar'}
        </Boton>
        <Boton onClick={onListo} disabled={renombrar.isPending}>
          Cancelar
        </Boton>
      </div>
      {errors.nombre && (
        <p id="error-nombre-de-la-marca" role="alert" className="m-0 text-sm text-danger">
          {errors.nombre.message}
        </p>
      )}
      {renombrar.isError && (
        <p role="alert" className="m-0 text-sm text-danger">
          No pudimos cambiar el nombre. Probá de nuevo.
        </p>
      )}
    </form>
  )
}
