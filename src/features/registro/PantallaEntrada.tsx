import { useAuth } from '@clerk/react'
import type { ReactNode } from 'react'
import { Marca } from '@/components/Marca'
import { Boton } from '@/components/ui/Boton'

/** Cuántos pasos tiene la entrada: tu marca, las preguntas y tus redes. */
const PASOS = 3

const LATERALES =
  'pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]'

/**
 * El marco de las pantallas de antes del calendario, pensado para el celular: barra superior con la
 * marca, el paso y «Salir»; el contenido arriba (no centrado, así nada salta entre pantallas). Cada
 * pantalla pone su raíz en `flex flex-1 flex-col` y sus botones en `BarraDeAcciones`.
 */
export function PantallaEntrada({ paso, children }: { paso?: 1 | 2 | 3; children: ReactNode }) {
  const { signOut } = useAuth()
  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink">
      <header className="sticky top-0 z-10 bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className={`mx-auto flex h-13 w-full max-w-[520px] items-center gap-3 ${LATERALES}`}>
          <Marca />
          <span className="flex-1" />
          {paso && (
            <p className="m-0 text-xs font-semibold text-muted">
              Paso {paso} de {PASOS}
            </p>
          )}
          <Boton variante="fantasma" className="-mr-2" onClick={() => void signOut()}>
            Salir
          </Boton>
        </div>
      </header>
      <main
        className={`mx-auto flex w-full max-w-[520px] flex-1 animate-aparecer flex-col pt-4 lg:pt-10 ${LATERALES}`}
      >
        {children}
      </main>
    </div>
  )
}
