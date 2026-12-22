import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '@/api/http'
import {
  mensajeDeWhatsapp,
  useActivarWhatsapp,
  useApagarWhatsapp,
  useContactoWhatsapp,
} from '@/api/whatsapp'
import { esErrorDeAcceso, mensajeDeApi } from '@/api/errores'
import { EstadoError } from '@/components/estados'
import { Boton } from '@/components/ui/Boton'
import { Interruptor } from '@/components/ui/Interruptor'
import {
  armarTelefono,
  esDeOtroPais,
  telefonoLegible,
  terminacion,
  type ContactoWhatsapp,
} from '@/domain/whatsapp'
import { CAMPO, OPCION } from '@/features/contexto/estilos'
import { cn } from '@/lib/utils'

/**
 * «Avisos por WhatsApp» en «Perfil de marca»: el informe se genera siempre; acá se elige si avisamos cuando está.
 * No aparece con la bandera apagada ni si el backend los tiene apagados (404).
 */
export function AvisosWhatsapp() {
  const contacto = useContactoWhatsapp()
  const idTitulo = useId()
  const apagado = contacto.error instanceof ApiError && contacto.error.status === 404
  if (contacto.isPending || apagado) return null
  return (
    <section aria-labelledby={idTitulo} className="grid gap-4">
      <div className="grid gap-1">
        <h2 id={idTitulo} className="m-0 text-xl font-bold">
          Avisos por WhatsApp
        </h2>
        <p className="m-0 text-sm text-muted">
          Tu informe semanal siempre está en la app. Si querés, te avisamos cuando esté listo.
        </p>
      </div>
      {contacto.data ? (
        <Ajuste contacto={contacto.data} />
      ) : (
        <EstadoError
          mensaje={mensajeDeApi(contacto.error, 'No pudimos cargar tus avisos.')}
          onReintentar={esErrorDeAcceso(contacto.error) ? undefined : () => void contacto.refetch()}
        />
      )}
    </section>
  )
}

/** `numero`: escribirlo. `revisar`: confirmarlo antes de guardar. `reactivar`: prender el ya guardado. */
type Paso = 'cerrado' | 'numero' | 'revisar' | 'reactivar'

function Ajuste({ contacto }: { contacto: ContactoWhatsapp }) {
  const activar = useActivarWhatsapp()
  const apagar = useApagarWhatsapp()
  const [paso, setPaso] = useState<Paso>('cerrado')
  const [texto, setTexto] = useState('')
  const [acepta, setAcepta] = useState(false)
  const [telefono, setTelefono] = useState('')
  const [aviso, setAviso] = useState('')
  const ocupado = activar.isPending || apagar.isPending

  /** Abre un paso desde cero: la aceptación se marca cada vez. */
  function abrir(nuevo: Paso) {
    activar.reset()
    apagar.reset()
    setTexto('')
    setAcepta(false)
    setAviso('')
    setPaso(nuevo)
  }

  function alternar(prender: boolean) {
    if (!prender)
      return apagar.mutate(undefined, {
        onSuccess: () => {
          abrir('cerrado')
          setAviso('Listo, no te vamos a avisar más por WhatsApp.')
        },
      })
    if (paso !== 'cerrado') return abrir('cerrado')
    abrir(contacto.telefono ? 'reactivar' : 'numero')
  }

  const guardar = (numero?: string) =>
    activar.mutate(numero, {
      onSuccess: () => {
        abrir('cerrado')
        setAviso('Listo, activamos los avisos.')
      },
    })

  const final = contacto.telefono && terminacion(contacto.telefono)
  return (
    <div className="grid gap-3">
      <Interruptor
        etiqueta="Avisarme por WhatsApp cuando esté mi informe"
        ayuda={
          contacto.acepta ? `Te avisamos los lunes al número terminado en ${final}` : undefined
        }
        activado={contacto.acepta}
        onChange={alternar}
        disabled={ocupado}
      />
      {apagar.isError && <Problema>{mensajeDeWhatsapp(apagar.error)}</Problema>}
      <p role="status" className="m-0 text-sm font-semibold text-success empty:hidden">
        {aviso}
      </p>

      {paso === 'cerrado' && contacto.acepta && (
        <Boton
          tamano="sm"
          className="justify-self-start"
          disabled={ocupado}
          onClick={() => abrir('numero')}
        >
          Cambiar número
        </Boton>
      )}
      {paso === 'numero' && (
        <EscribirNumero
          texto={texto}
          onTexto={setTexto}
          acepta={acepta}
          onAcepta={setAcepta}
          onCancelar={() => abrir('cerrado')}
          onContinuar={(numero) => {
            setTelefono(numero)
            setPaso('revisar')
          }}
        />
      )}
      {paso === 'revisar' && (
        <RevisarNumero
          telefono={telefono}
          guardando={activar.isPending}
          error={activar.isError ? mensajeDeWhatsapp(activar.error) : undefined}
          onConfirmar={() => guardar(telefono)}
          onCorregir={() => {
            activar.reset()
            setPaso('numero')
          }}
        />
      )}
      {paso === 'reactivar' && (
        <form
          aria-label="Volver a activar los avisos"
          className={PANEL}
          onSubmit={(e) => {
            e.preventDefault()
            if (acepta) guardar()
          }}
        >
          <p className="m-0 text-sm">
            Vamos a avisarte al número terminado en <b className="cifra">{final}</b>.
          </p>
          <Aceptacion acepta={acepta} onAcepta={setAcepta} />
          {activar.isError && <Problema>{mensajeDeWhatsapp(activar.error)}</Problema>}
          <div className="flex flex-wrap gap-2">
            <Boton type="submit" variante="primario" disabled={!acepta || ocupado}>
              {activar.isPending ? 'Activando…' : 'Activar'}
            </Boton>
            <Boton disabled={ocupado} onClick={() => abrir('numero')}>
              Usar otro número
            </Boton>
          </div>
        </form>
      )}
    </div>
  )
}

const PANEL = 'grid gap-4 rounded-lg border border-line bg-raised p-4 sm:p-5'

function Problema({ id, children }: { id?: string; children: string }) {
  return (
    <p id={id} role="alert" className="m-0 text-sm text-danger">
      {children}
    </p>
  )
}

function Aceptacion({
  acepta,
  onAcepta,
}: {
  acepta: boolean
  onAcepta: (acepta: boolean) => void
}) {
  return (
    <label
      className={cn(OPCION, acepta ? 'border-accent bg-accent-soft' : 'border-line bg-raised')}
    >
      <input
        type="checkbox"
        checked={acepta}
        onChange={(e) => onAcepta(e.target.checked)}
        className="size-4 shrink-0 accent-(--accent)"
      />
      Acepto recibir por WhatsApp el aviso de mi informe semanal. Puedo dejar de recibirlo cuando
      quiera.
    </label>
  )
}

function EscribirNumero({
  texto,
  onTexto,
  acepta,
  onAcepta,
  onContinuar,
  onCancelar,
}: {
  texto: string
  onTexto: (texto: string) => void
  acepta: boolean
  onAcepta: (acepta: boolean) => void
  onContinuar: (telefono: string) => void
  onCancelar: () => void
}) {
  const id = useId()
  const [error, setError] = useState<string>()
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => campo.current?.focus(), [])

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (!acepta) return
    const armado = armarTelefono(texto)
    if ('telefono' in armado) return onContinuar(armado.telefono)
    setError(armado.error)
    campo.current?.focus()
  }

  return (
    <form aria-label="Tu número de WhatsApp" noValidate onSubmit={enviar} className={PANEL}>
      <div className="grid gap-1.5">
        <label htmlFor={id} className="text-sm font-semibold">
          Tu celular
        </label>
        <div className="flex items-center gap-2">
          {/* Quien pega un número con su «+» ya trae el código de país. */}
          {!texto.trim().startsWith('+') && (
            <span aria-hidden="true" className="cifra shrink-0 text-base text-muted">
              +54 9
            </span>
          )}
          <input
            ref={campo}
            id={id}
            type="tel"
            autoComplete="tel-national"
            maxLength={30}
            placeholder="351 555 1234"
            value={texto}
            onChange={(e) => {
              setError(undefined)
              onTexto(e.target.value)
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={`${id}-ayuda${error ? ` ${id}-error` : ''}`}
            className={CAMPO}
          />
        </div>
        <p id={`${id}-ayuda`} className="m-0 text-xs text-muted">
          {esDeOtroPais(texto)
            ? 'Con el código de país y el número completo.'
            : 'Con el código de área, sin el 0 ni el 15. Por ejemplo: 351 555 1234.'}
        </p>
        {error && <Problema id={`${id}-error`}>{error}</Problema>}
      </div>
      <Aceptacion acepta={acepta} onAcepta={onAcepta} />
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" variante="primario" disabled={!acepta || !texto.trim()}>
          Continuar
        </Boton>
        <Boton onClick={onCancelar}>Cancelar</Boton>
      </div>
    </form>
  )
}

/** No verificamos el celular con un código: este paso es para que la persona lo mire completo antes de guardar. */
function RevisarNumero({
  telefono,
  guardando,
  error,
  onConfirmar,
  onCorregir,
}: {
  telefono: string
  guardando: boolean
  error?: string
  onConfirmar: () => void
  onCorregir: () => void
}) {
  const idTitulo = useId()
  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => titulo.current?.focus(), [])
  return (
    <div role="group" aria-labelledby={idTitulo} className={PANEL}>
      <div className="grid gap-1">
        <h3
          id={idTitulo}
          ref={titulo}
          tabIndex={-1}
          className="m-0 text-sm font-semibold outline-none"
        >
          ¿Está bien este número?
        </h3>
        <p className="cifra m-0 text-2xl font-bold tracking-wide">{telefonoLegible(telefono)}</p>
        <p className="m-0 text-sm text-muted">
          Revisá que esté bien: a este número te va a llegar el aviso.
        </p>
      </div>
      {error && <Problema>{error}</Problema>}
      <div className="flex flex-wrap gap-2">
        <Boton variante="primario" disabled={guardando} onClick={onConfirmar}>
          {guardando ? 'Activando…' : 'Sí, activar'}
        </Boton>
        <Boton disabled={guardando} onClick={onCorregir}>
          Corregir
        </Boton>
      </div>
    </div>
  )
}
