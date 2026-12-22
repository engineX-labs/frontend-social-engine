import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import { Interruptor } from '@/components/ui/Interruptor'
import { admiteReelDePrueba, MAX_COLABORADORES, MAX_COMENTARIO } from '@/domain/opcionesInstagram'
import type { Medio, TipoPieza } from '@/domain/types'
import { cn } from '@/lib/utils'
import { EtiquetarPersonas } from './EtiquetarPersonas'
import { contarActivas, type ValoresInstagram } from './opcionesInstagram'

const GRADUACION = [
  {
    valor: 'automatico',
    titulo: 'Automático, si funciona bien',
    ayuda: 'Instagram lo muestra también a tus seguidores.',
  },
  {
    valor: 'manual',
    titulo: 'Lo decido yo en Instagram',
    ayuda: 'Sigue de prueba hasta que lo cambies desde la app.',
  },
] as const

interface Props {
  tipo: TipoPieza
  medios: readonly Medio[]
  seguidores: number | null | undefined
  valor: ValoresInstagram
  onChange: (valor: ValoresInstagram) => void
  abierto: boolean
  onAbierto: (abierto: boolean) => void
  disabled?: boolean
  claseCampo: string
}

/** «Más opciones» de una foto, un carrusel o un reel de Instagram. Todo es opcional. */
export function OpcionesInstagramForm({
  tipo,
  medios,
  seguidores,
  valor,
  onChange,
  abierto,
  onAbierto,
  disabled,
  claseCampo,
}: Props) {
  const id = useId()
  const activas = contarActivas(valor)
  const cambiar = (cambios: Partial<ValoresInstagram>) => onChange({ ...valor, ...cambios })
  const sobra = valor.primerComentario.trim().length - MAX_COMENTARIO

  return (
    <details
      open={abierto}
      onToggle={(e) => onAbierto(e.currentTarget.open)}
      className="group rounded-xl ring-1 ring-line"
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 text-sm font-bold transition-colors duration-(--dur-fast) hover:bg-raised [&::-webkit-details-marker]:hidden">
        <span>
          Más opciones
          {activas > 0 && (
            <span className="font-normal text-muted">
              {` · ${activas} ${activas === 1 ? 'activa' : 'activas'}`}
            </span>
          )}
        </span>
        <ChevronDown
          className="size-4 text-muted transition-transform duration-(--dur-base) ease-brand group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="grid gap-6 px-4 pt-2 pb-4">
        <div className="grid gap-2">
          <label htmlFor={`${id}-colaboradores`} className="text-sm font-bold">
            Invitar colaboradores
          </label>
          <input
            id={`${id}-colaboradores`}
            value={valor.colaboradores}
            disabled={disabled}
            placeholder="@usuario, @otro"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby={`${id}-ayuda-colaboradores`}
            onChange={(e) => cambiar({ colaboradores: e.target.value })}
            className={claseCampo}
          />
          <p id={`${id}-ayuda-colaboradores`} className="m-0 text-xs text-muted">
            Hasta {MAX_COLABORADORES} cuentas profesionales y públicas, separadas por comas. Tienen
            que aceptar la invitación.
          </p>
        </div>

        <div role="group" aria-labelledby={`${id}-etiquetas`} className="grid gap-2">
          <span id={`${id}-etiquetas`} className="text-sm font-bold">
            Etiquetar personas
          </span>
          <EtiquetarPersonas
            medios={medios}
            valor={valor.etiquetas}
            onChange={(etiquetas) => cambiar({ etiquetas })}
            disabled={disabled}
            claseCampo={claseCampo}
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor={`${id}-comentario`} className="text-sm font-bold">
            Primer comentario
          </label>
          <textarea
            id={`${id}-comentario`}
            rows={2}
            value={valor.primerComentario}
            disabled={disabled}
            aria-invalid={sobra > 0}
            aria-describedby={`${id}-ayuda-comentario`}
            onChange={(e) => cambiar({ primerComentario: e.target.value })}
            className={cn(claseCampo, 'resize-y leading-6')}
          />
          <p
            id={`${id}-ayuda-comentario`}
            className={cn('m-0 text-xs', sobra > 0 ? 'text-danger' : 'text-muted')}
          >
            {sobra > 0
              ? `${sobra} de más (máximo ${MAX_COMENTARIO})`
              : 'Se publica solo, apenas sale la publicación.'}
          </p>
        </div>

        <Interruptor
          etiqueta="Permitir comentarios"
          ayuda="Si lo apagás, los cerramos apenas se publica. Si Instagram no lo acepta, quedan abiertos."
          activado={valor.comentariosHabilitados}
          onChange={(comentariosHabilitados) => cambiar({ comentariosHabilitados })}
          disabled={disabled}
        />

        {tipo === 'reel' && admiteReelDePrueba(seguidores) && (
          <div className="grid gap-3">
            <Interruptor
              etiqueta="Reel de prueba"
              ayuda="Se muestra primero a personas que no te siguen. No admite colaboradores."
              activado={valor.reelDePrueba !== ''}
              onChange={(si) => cambiar({ reelDePrueba: si ? 'sin_elegir' : '' })}
              disabled={disabled}
            />
            {valor.reelDePrueba !== '' && (
              <div role="radiogroup" aria-labelledby={`${id}-graduacion`} className="grid gap-2">
                <span id={`${id}-graduacion`} className="text-xs font-semibold text-muted">
                  ¿Cómo pasa a reel normal?
                </span>
                {GRADUACION.map((g) => (
                  <label
                    key={g.valor}
                    className={cn(
                      'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 transition-colors duration-(--dur-fast) ease-brand has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--focus-ring)',
                      valor.reelDePrueba === g.valor
                        ? 'border-accent bg-accent-soft'
                        : 'border-line bg-raised hover:border-line-strong',
                    )}
                  >
                    <input
                      type="radio"
                      name={`${id}-graduacion`}
                      value={g.valor}
                      checked={valor.reelDePrueba === g.valor}
                      disabled={disabled}
                      onChange={() => cambiar({ reelDePrueba: g.valor })}
                      className="size-5 shrink-0 accent-(--accent)"
                    />
                    <span>
                      <span className="block text-sm font-semibold">{g.titulo}</span>
                      <span className="block text-xs text-muted">{g.ayuda}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </details>
  )
}
