import { ChevronDown } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { API_URL } from '@/api/http'
import { Boton } from '@/components/ui/Boton'
import { botonClases } from '@/components/ui/boton-clases'
import { CAMPO } from '@/features/contexto/estilos'
import { cn } from '@/lib/utils'

const NOMBRE = 'Social Engine'
const CLAUDE = 'https://claude.ai/customize/connectors'
const CLAUDE_ORGANIZACION = 'https://claude.ai/admin-settings/connectors'
const CHATGPT = 'https://chatgpt.com/plugins'
const PREGUNTA = '¿Qué publiqué mejor este mes?'

const CHATS = [
  { id: 'claude', nombre: 'Claude', empresa: 'Anthropic' },
  { id: 'chatgpt', nombre: 'ChatGPT', empresa: 'OpenAI' },
] as const

/** Abre en Claude el formulario para agregar un conector, con el nombre y la dirección ya cargados. */
function enlaceDeClaude(url: string) {
  const datos = new URLSearchParams({
    modal: 'add-custom-connector',
    connectorName: NOMBRE,
    connectorUrl: url,
  })
  return `${CLAUDE}?${datos}`
}

/** La dirección del conector: `/mcp` en el dominio de la API. Sin backend (demo) o con `false` no hay. */
function direccion() {
  const propia = String(import.meta.env.VITE_CONECTOR_URL ?? '').trim()
  if (propia === 'false') return ''
  if (propia) return propia
  return URL.canParse(API_URL) ? `${new URL(API_URL).origin}/mcp` : ''
}

/**
 * «Usalo desde Claude o ChatGPT» en «Perfil de marca»: cómo agregar el conector del backend (`/mcp`).
 * Prendido por defecto con el backend real; `VITE_CONECTOR_URL=false` lo esconde.
 */
export function ConectorChat() {
  const url = direccion()
  const escribe = import.meta.env.VITE_CONECTOR_ESCRITURA !== 'false'
  const id = useId()
  const [elegido, setElegido] = useState(0)
  const pestanas = useRef<(HTMLButtonElement | null)[]>([])
  if (!url) return null
  const chat = CHATS[elegido] ?? CHATS[0]

  function conTeclado(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const destino = {
      ArrowRight: (elegido + 1) % CHATS.length,
      ArrowLeft: (elegido - 1 + CHATS.length) % CHATS.length,
      Home: 0,
      End: CHATS.length - 1,
    }[e.key]
    if (destino === undefined) return
    e.preventDefault()
    setElegido(destino)
    pestanas.current[destino]?.focus()
  }

  return (
    <section aria-labelledby={`${id}-titulo`} className="grid gap-4">
      <div className="grid gap-1">
        <h2 id={`${id}-titulo`} className="m-0 text-xl font-bold">
          Usalo desde Claude o ChatGPT
        </h2>
        <p className="m-0 text-sm text-muted">
          {escribe
            ? 'Preguntá por tus métricas, pedí ideas, programá y publicá desde el chat que ya usás. La foto o el video los subís acá, en la web.'
            : 'Preguntá por tus métricas y consultá tu informe y tus ideas desde el chat que ya usás.'}
        </p>
      </div>
      <div
        role="tablist"
        aria-label="Elegí tu chat"
        onKeyDown={conTeclado}
        className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-inset p-1"
      >
        {CHATS.map((c, i) => (
          <button
            key={c.id}
            ref={(boton) => {
              pestanas.current[i] = boton
            }}
            type="button"
            role="tab"
            id={`${id}-${c.id}`}
            aria-selected={i === elegido}
            aria-controls={i === elegido ? `${id}-panel` : undefined}
            tabIndex={i === elegido ? 0 : -1}
            onClick={() => setElegido(i)}
            className={cn(
              'min-h-11 cursor-pointer rounded-md border text-sm font-semibold transition-colors duration-(--dur-fast) ease-brand',
              i === elegido
                ? 'border-line bg-raised text-ink'
                : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {c.nombre}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${chat.id}`}
        className="rounded-lg border border-line bg-raised p-4 text-sm sm:p-5"
      >
        <Pasos key={chat.id} chat={chat.id} url={url} />
      </div>
      <p className="m-0 text-sm text-muted">
        Lo que consultes desde ahí (métricas, textos y borradores) lo recibe {chat.empresa}, la
        empresa de {chat.nombre}. Las preguntas a Fidel cuentan para tu límite diario. Podés
        desconectarlo cuando quieras desde el mismo chat.
      </p>
    </section>
  )
}

function Pasos({ chat, url }: { chat: (typeof CHATS)[number]['id']; url: string }) {
  const copia = useCopiar()
  return (
    <div className="grid gap-5">
      {chat === 'claude' ? (
        <PasosClaude url={url} copia={copia} />
      ) : (
        <PasosChatGPT url={url} copia={copia} />
      )}
      <PreguntaDePrueba copia={copia} />
    </div>
  )
}

function PasosClaude({ url, copia }: { url: string; copia: Copia }) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-1">
        <h3 className="m-0 text-base font-bold">Se abre Claude con todo cargado</h3>
        <p className="m-0 text-muted">
          Confirmá, entrá con tu cuenta de Social Engine y aceptá los permisos. El plan gratis de
          Claude admite un solo conector propio.
        </p>
      </div>
      <a
        href={enlaceDeClaude(url)}
        target="_blank"
        rel="noreferrer"
        className={cn(botonClases({ variante: 'primario' }), 'sm:justify-self-start')}
      >
        Agregar a Claude
      </a>
      <Desplegable titulo="¿No se abrió o usás Claude en equipo?">
        <p className="m-0 text-muted">
          Abrí{' '}
          <a href={CLAUDE} target="_blank" rel="noreferrer" className="text-ink underline">
            los conectores de Claude
          </a>
          , elegí agregar un conector personalizado y pegá esta dirección. En los planes Team y
          Enterprise lo agrega un Owner desde{' '}
          <a
            href={CLAUDE_ORGANIZACION}
            target="_blank"
            rel="noreferrer"
            className="text-ink underline"
          >
            la configuración de la organización
          </a>
          .
        </p>
        <Direccion url={url} copia={copia} />
      </Desplegable>
    </div>
  )
}

function PasosChatGPT({ url, copia }: { url: string; copia: Copia }) {
  const [ayuda, setAyuda] = useState(false)

  async function copiarDireccion() {
    if (!(await copia.copiar('abrir', url, 'Dirección copiada.'))) setAyuda(true)
  }

  return (
    <div className="grid gap-4">
      <p className="m-0 rounded-md bg-inset p-3">
        <strong>Antes de empezar:</strong> hacelo desde la compu. ChatGPT lo permite en los planes
        Business, Enterprise y Edu; si tenés otro, puede que no te aparezca la opción.
      </p>
      <ol role="list" className="m-0 grid list-none gap-4 p-0">
        <Paso numero={1}>
          <div className="grid gap-2">
            <p className="m-0">Copiá la dirección y abrí los plugins de ChatGPT.</p>
            {/* Enlace y no `window.open`: el navegador no lo bloquea, y se abre aunque falle la copia. */}
            <a
              href={CHATGPT}
              target="_blank"
              rel="noreferrer"
              onClick={() => void copiarDireccion()}
              onAuxClick={(e) => e.button === 1 && void copiarDireccion()}
              className={cn(botonClases({ variante: 'primario' }), 'sm:justify-self-start')}
            >
              Copiar y abrir ChatGPT
            </a>
            <Aviso>{copia.avisoEn('abrir')}</Aviso>
          </div>
        </Paso>
        <Paso numero={2}>
          Tocá <strong>+</strong> y elegí <strong>Add custom MCP server</strong>.
        </Paso>
        <Paso numero={3}>
          Poné <strong>{NOMBRE}</strong> de nombre y pegá la dirección en{' '}
          <strong>Connection</strong>.
        </Paso>
        <Paso numero={4}>
          Aceptá el aviso de ChatGPT y tocá <strong>Create as a plugin</strong>. Instalalo y entrá
          con tu cuenta de Social Engine.
        </Paso>
        <Paso numero={5}>
          Abrí un chat nuevo, escribí <strong>@</strong> y elegí {NOMBRE}.
        </Paso>
      </ol>
      <Desplegable titulo="¿No se copió la dirección?" abierto={ayuda} onAbierto={setAyuda}>
        <Direccion url={url} copia={copia} />
      </Desplegable>
    </div>
  )
}

function Paso({ numero, children }: { numero: number; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[1.75rem_1fr] gap-3">
      <span
        aria-hidden="true"
        className="grid size-7 place-items-center rounded-full border border-line-strong text-[13px] font-semibold"
      >
        {numero}
      </span>
      <div className="pt-1">
        <span className="sr-only">Paso {numero}: </span>
        {children}
      </div>
    </li>
  )
}

function PreguntaDePrueba({ copia }: { copia: Copia }) {
  return (
    <div className="grid gap-3 border-t border-line pt-5">
      <h3 className="m-0 text-base font-bold">Cuando esté listo, probá preguntarle</h3>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-inset p-2 pl-4">
        <span className="font-semibold">{PREGUNTA}</span>
        <Boton onClick={() => void copia.copiar('pregunta', PREGUNTA, 'Pregunta copiada.')}>
          Copiar pregunta
        </Boton>
      </div>
      <Aviso>{copia.avisoEn('pregunta')}</Aviso>
    </div>
  )
}

function Desplegable({
  titulo,
  abierto,
  onAbierto,
  children,
}: {
  titulo: string
  abierto?: boolean
  onAbierto?: (abierto: boolean) => void
  children: ReactNode
}) {
  return (
    <details
      open={abierto}
      onToggle={(e) => onAbierto?.(e.currentTarget.open)}
      className="group rounded-md ring-1 ring-line"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-md px-3 font-semibold text-muted transition-colors duration-(--dur-fast) hover:text-ink [&::-webkit-details-marker]:hidden">
        {titulo}
        <ChevronDown
          className="size-4 shrink-0 transition-transform duration-(--dur-base) ease-brand group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="grid gap-3 px-3 pt-1 pb-3">{children}</div>
    </details>
  )
}

function Direccion({ url, copia }: { url: string; copia: Copia }) {
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <input
          readOnly
          value={url}
          aria-label="Dirección del conector"
          onFocus={(e) => e.currentTarget.select()}
          className={cn(CAMPO, 'min-w-0 flex-1 basis-56')}
        />
        <Boton onClick={() => void copia.copiar('direccion', url, 'Dirección copiada.')}>
          Copiar dirección
        </Boton>
      </div>
      <Aviso>{copia.avisoEn('direccion')}</Aviso>
    </div>
  )
}

function Aviso({ children }: { children: string }) {
  return (
    <p role="status" className="m-0 text-muted empty:sr-only">
      {children}
    </p>
  )
}

type Lugar = 'abrir' | 'direccion' | 'pregunta'
type Copia = ReturnType<typeof useCopiar>

/** Copia un texto y avisa al lado de lo que se tocó: queda a la vista solo el último aviso. */
function useCopiar() {
  const [aviso, setAviso] = useState<{ lugar: Lugar; texto: string }>()

  async function copiar(lugar: Lugar, texto: string, listo: string) {
    setAviso(undefined)
    try {
      await navigator.clipboard.writeText(texto)
      setAviso({ lugar, texto: listo })
      return true
    } catch {
      setAviso({ lugar, texto: 'No pudimos copiarla. Seleccionala y copiala a mano.' })
      return false
    }
  }

  return { copiar, avisoEn: (lugar: Lugar) => (aviso?.lugar === lugar ? aviso.texto : '') }
}
