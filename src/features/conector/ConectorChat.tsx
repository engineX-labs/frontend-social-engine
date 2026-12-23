import { useId, useState } from 'react'
import { Boton } from '@/components/ui/Boton'
import { botonClases } from '@/components/ui/boton-clases'
import { CAMPO } from '@/features/contexto/estilos'
import { cn } from '@/lib/utils'

const NOMBRE = 'Social Engine'
const CHATGPT = 'https://chatgpt.com/plugins'

/** Abre en Claude el formulario para agregar un conector, con el nombre y la dirección ya cargados. */
function enlaceDeClaude(url: string) {
  const datos = new URLSearchParams({
    modal: 'add-custom-connector',
    connectorName: NOMBRE,
    connectorUrl: url,
  })
  return `https://claude.ai/customize/connectors?${datos}`
}

/**
 * «Usalo desde Claude o ChatGPT» en «Perfil de marca»: cómo agregar el conector del backend (`/mcp`).
 * Solo aparece si `VITE_CONECTOR_URL` tiene la dirección.
 */
export function ConectorChat() {
  const url = String(import.meta.env.VITE_CONECTOR_URL ?? '').trim()
  const escribe = import.meta.env.VITE_CONECTOR_ESCRITURA === 'true'
  const idTitulo = useId()
  if (!url) return null
  return (
    <section aria-labelledby={idTitulo} className="grid gap-4">
      <div className="grid gap-1">
        <h2 id={idTitulo} className="m-0 text-xl font-bold">
          Usalo desde Claude o ChatGPT
        </h2>
        <p className="m-0 text-sm text-muted">
          Preguntale a Fidel por tus métricas y consultá tu informe y tus ideas desde el chat que ya
          usás.{' '}
          {escribe &&
            'También podés armar, programar y publicar: la foto o el video los subís acá, en la web. '}
          Entrás con tu misma cuenta de Social Engine.
        </p>
      </div>
      <div className="grid gap-5 rounded-lg border border-line bg-raised p-4 text-sm sm:p-5">
        <div className="grid justify-items-start gap-2">
          <h3 className="m-0 text-base font-bold">Claude</h3>
          <p className="m-0">Se abre con los datos cargados: confirmá, iniciá sesión y aceptá.</p>
          <a
            href={enlaceDeClaude(url)}
            target="_blank"
            rel="noreferrer"
            className={botonClases({ variante: 'primario' })}
          >
            Agregar a Claude
          </a>
        </div>
        <div className="grid gap-2">
          <h3 className="m-0 text-base font-bold">ChatGPT</h3>
          <ol className="m-0 grid list-decimal gap-1 pl-5">
            <li>Copiá esta dirección.</li>
            <li>
              Abrí{' '}
              <a href={CHATGPT} target="_blank" rel="noreferrer" className="underline">
                la sección de plugins de ChatGPT
              </a>
              , tocá «+» y elegí agregar un servidor MCP propio.
            </li>
            <li>Pegá la dirección, iniciá sesión y aceptá. Puede no estar en todos los planes.</li>
          </ol>
          <Direccion url={url} />
        </div>
        <p className="m-0 border-t border-line pt-4 text-muted">
          Lo que consultes desde ahí (métricas, textos y borradores) lo recibe el chat que elijas:
          Anthropic en Claude, OpenAI en ChatGPT. Las preguntas a Fidel cuentan para tu límite
          diario. Podés desconectarlo cuando quieras desde el mismo chat.
        </p>
      </div>
    </section>
  )
}

function Direccion({ url }: { url: string }) {
  const [aviso, setAviso] = useState('')

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url)
      setAviso('Dirección copiada.')
    } catch {
      setAviso('No pudimos copiarla. Seleccionala y copiala a mano.')
    }
  }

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
        <Boton onClick={() => void copiar()}>Copiar dirección</Boton>
      </div>
      <p role="status" className="m-0 text-muted empty:hidden">
        {aviso}
      </p>
    </div>
  )
}
