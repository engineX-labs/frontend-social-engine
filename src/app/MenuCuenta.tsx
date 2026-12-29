import { useAuth, useClerk } from '@clerk/react'
import { useNavigate } from '@tanstack/react-router'
import { ChevronDown, LogOut, Store, User, UserCog } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { USAR_MOCKS } from '@/api/http'
import type { ComercioPropio } from '@/api/registro'
import { LogoComercio } from '@/components/LogoComercio'
import { cn } from '@/lib/utils'

/**
 * El único perfil de la cabecera: la foto y el nombre del comercio, con el menú de la marca y de la cuenta.
 * Está siempre, también antes de saber cuál es el comercio: es la forma de cerrar sesión.
 */
export function MenuCuenta({ comercio }: { comercio: ComercioPropio | null }) {
  const { signOut } = useAuth()
  const clerk = useClerk()
  const navegar = useNavigate()
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!abierto) return
    menu.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus()
    const afuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', afuera)
    return () => document.removeEventListener('pointerdown', afuera)
  }, [abierto])

  const opciones = [
    { texto: 'Perfil de marca', Icono: Store, hacer: () => void navegar({ to: '/perfil' }) },
    { texto: 'Administrar cuenta', Icono: UserCog, hacer: () => clerk.openUserProfile() },
    { texto: 'Cerrar sesión', Icono: LogOut, hacer: () => void signOut() },
  ]

  function alTeclear(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      // Que no cierre además el panel de detalle, que también escucha Escape.
      e.stopPropagation()
      setAbierto(false)
      boton.current?.focus()
      return
    }
    if (e.key === 'Tab') {
      setAbierto(false)
      return
    }
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])
    const actual = items.indexOf(document.activeElement as HTMLElement)
    const destino = {
      ArrowDown: (actual + 1) % items.length,
      ArrowUp: (actual - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[e.key]
    if (destino === undefined) return
    e.preventDefault()
    items[destino]?.focus()
  }

  return (
    <div ref={caja} className="relative min-w-0">
      <button
        ref={boton}
        type="button"
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? id : undefined}
        aria-label={comercio ? `Tu cuenta, ${comercio.nombre}` : 'Tu cuenta'}
        onClick={() => setAbierto((a) => !a)}
        className="flex min-h-9 max-w-full min-w-0 items-center gap-2 rounded-full border border-hairline bg-raised py-1 pr-2.5 pl-1 text-[13px] font-semibold transition-colors duration-(--dur-fast) ease-brand hover:border-line-strong aria-expanded:border-line-strong max-sm:pr-1"
      >
        {comercio ? (
          <LogoComercio nombre={comercio.nombre} fotoUrl={comercio.marca.fotoUrl} />
        ) : (
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-inset text-muted">
            <User className="size-4" aria-hidden="true" />
          </span>
        )}
        {comercio && (
          <span className="max-w-32 truncate max-sm:hidden sm:max-w-48">{comercio.nombre}</span>
        )}
        {comercio && USAR_MOCKS && (
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold tracking-wide text-accent-ink max-sm:hidden">
            Demo
          </span>
        )}
        <ChevronDown
          className={cn(
            'size-3.5 shrink-0 text-muted transition-transform duration-(--dur-fast) ease-brand max-sm:hidden',
            abierto && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </button>
      {abierto && (
        <div
          ref={menu}
          id={id}
          role="menu"
          tabIndex={-1}
          aria-label="Tu cuenta"
          onKeyDown={alTeclear}
          className="absolute top-full right-0 mt-2 w-56 animate-aparecer rounded-xl border border-line bg-raised p-1.5 shadow-pop [animation-duration:var(--dur-fast)]"
        >
          {/* En el celular el chip es solo la foto: el nombre se lee acá. */}
          {comercio && (
            <p className="m-0 truncate px-2.5 pt-1.5 pb-2 text-xs text-muted sm:hidden">
              {comercio.nombre}
            </p>
          )}
          {opciones.map(({ texto, Icono, hacer }, i) => (
            <button
              key={texto}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                setAbierto(false)
                // El foco vuelve al chip; si la opción abre una ventana, esa ventana lo toma después.
                boton.current?.focus()
                hacer()
              }}
              className={cn(
                'flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-semibold hover:bg-inset focus-visible:bg-inset max-sm:min-h-11',
                i === opciones.length - 1 && 'mt-1',
              )}
            >
              <Icono className="size-4 shrink-0 text-muted" aria-hidden="true" />
              {texto}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
