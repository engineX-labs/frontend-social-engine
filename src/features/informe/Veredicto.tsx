import {
  type InformeListo,
  numVeces,
  TEXTO_VEREDICTO,
  textoVeces,
  veredicto,
} from '@/domain/informe'
import { useContar } from './contar'

/** La escala del veredicto va de 0 a 2 veces lo habitual; la raya del medio es lo habitual. */
const TOPE_ESCALA = 2

/**
 * Lo primero que se ve: cómo fue la semana. Bloque con el degradé de la marca (oscurecido para que
 * el texto blanco se lea), la cifra grande que cuenta hasta su valor y la escala contra lo habitual.
 * Sin cifra (cuenta con muy pocas publicaciones) muestra solo cuántas publicaciones hubo.
 */
export function Veredicto({ informe }: { informe: InformeListo }) {
  const { resumen } = informe
  const veces = resumen.vecesLoHabitual
  return (
    <section aria-label="Cómo fue tu semana" className="space-y-4">
      <div className="relative overflow-hidden rounded-3xl bg-[linear-gradient(#00000033,#00000033),var(--fidel-gradient)] p-5 text-white shadow-[var(--pop-shadow)] sm:p-7">
        <h1 className="m-0 text-[13px] font-semibold text-white/85">
          Tu informe semanal
          <span className="block font-normal">Semana {informe.semanaTexto}</span>
        </h1>
        {veces !== undefined ? (
          <ConCifra veces={veces} />
        ) : (
          <p className="m-0 mt-4 text-3xl font-extrabold tracking-tight">
            {resumen.cantidad} {resumen.cantidad === 1 ? 'publicación' : 'publicaciones'}
          </p>
        )}
      </div>
      <Leyenda resumen={resumen} />
      {informe.loHabitual.pocasPublicaciones && (
        <p className="m-0 rounded-xl border border-dashed border-line px-4 py-3 text-[13px] text-muted">
          Todavía hay pocas publicaciones para comparar
          {informe.loHabitual.usaHistorialPorFaltaDeDatos ? ' (se usó todo el historial)' : ''}:
          tomalo como una referencia.
        </p>
      )}
      <p className="m-0 text-[15px] leading-relaxed">{informe.saludo}</p>
    </section>
  )
}

function ConCifra({ veces }: { veces: number }) {
  const contada = useContar(veces)
  const lleno = Math.min(1, veces / TOPE_ESCALA) * 100
  return (
    <>
      <p className="m-0 mt-4 leading-[0.9] font-extrabold tracking-[-0.05em]">
        <span aria-hidden="true" className="cifra text-[84px]">
          {numVeces(contada)}
          <span className="text-[28px] tracking-tight">×</span>
        </span>
        <span className="sr-only">{textoVeces(veces)}</span>
      </p>
      <p className="m-0 mt-1.5 text-2xl font-extrabold tracking-tight">
        {TEXTO_VEREDICTO[veredicto(veces)]}
      </p>
      <div aria-hidden="true" className="mt-6">
        <div className="relative h-2 rounded-full bg-white/25">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-white transition-[width] duration-(--dur-slow) ease-out-expo"
            style={{ width: `${lleno}%` }}
          />
          <div className="absolute -top-1.5 left-1/2 h-5 w-0.5 -translate-x-1/2 rounded-full bg-white" />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] font-semibold text-white/85">
          <span>0</span>
          <span>lo habitual</span>
          <span>{TOPE_ESCALA}×</span>
        </div>
      </div>
    </>
  )
}

function Leyenda({ resumen }: { resumen: InformeListo['resumen'] }) {
  const grupos = [
    {
      n: resumen.rindieron,
      texto: resumen.rindieron === 1 ? 'rindió' : 'rindieron',
      color: 'bg-success',
    },
    {
      n: resumen.normales,
      texto: resumen.normales === 1 ? 'normal' : 'normales',
      color: 'bg-line-strong',
    },
    {
      n: resumen.noRindieron,
      texto: resumen.noRindieron === 1 ? 'no rindió' : 'no rindieron',
      color: 'bg-danger/60',
    },
  ].filter((g) => g.n > 0)
  if (grupos.length === 0) return null
  return (
    <ul
      aria-label="Tus publicaciones de la semana"
      className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[13px] text-muted"
    >
      {grupos.map((g) => (
        <li key={g.texto} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`size-2.5 rounded-[3px] ${g.color}`} />
          <span>
            <span className="cifra font-semibold text-ink">{g.n}</span> {g.texto}
          </span>
        </li>
      ))}
    </ul>
  )
}
