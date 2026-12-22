import { UserButton } from '@clerk/react'
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { CalendarDays, FileText, LayoutGrid, Moon, Store, Sun } from 'lucide-react'
import { useEffect } from 'react'
import { Toaster } from 'sonner'
import { USAR_MOCKS } from '@/api/http'
import { useYo } from '@/api/registro'
import { LogoComercio } from '@/components/LogoComercio'
import { Marca } from '@/components/Marca'
import { Boton } from '@/components/ui/Boton'
import { BarraFidel } from '@/features/chat/BarraFidel'
import { useFidel } from '@/features/chat/contexto'
import { FidelProvider } from '@/features/chat/FidelProvider'
import { HojaFidel } from '@/features/chat/HojaFidel'
import { cn } from '@/lib/utils'
import { informeHabilitado } from './informe'
import { useFotoDeMarcaEnClerk } from './useFotoDeMarcaEnClerk'
import { useTheme } from './useTheme'

/** Un solo dashboard: el calendario, con Fidel al costado (escritorio) o a mano (móvil). */
export function Layout() {
  return (
    <FidelProvider>
      <Marco />
    </FidelProvider>
  )
}

function EnlaceDeSeccion({
  to,
  Icono,
  texto,
}: {
  to: '/' | '/feed' | '/informe'
  Icono: typeof CalendarDays
  texto: string
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: true, includeSearch: false }}
      activeProps={{ 'aria-current': 'page', className: 'bg-inset text-ink' }}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-muted transition-colors duration-(--dur-fast) ease-brand hover:text-ink"
    >
      <Icono className="size-4" aria-hidden="true" />
      <span>{texto}</span>
    </Link>
  )
}

/** En el celular las secciones van en un dock fijo abajo, al lado del botón de Fidel. */
function EnlaceDelDock({
  to,
  Icono,
  texto,
}: {
  to: '/' | '/feed' | '/informe'
  Icono: typeof CalendarDays
  texto: string
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: true, includeSearch: false }}
      activeProps={{ 'aria-current': 'page', className: 'bg-inset text-ink' }}
      inactiveProps={{ className: 'text-muted' }}
      className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors duration-(--dur-fast) ease-brand select-none [-webkit-tap-highlight-color:transparent] active:text-ink"
    >
      <Icono className="size-5" aria-hidden="true" />
      <span className="truncate">{texto}</span>
    </Link>
  )
}

/** Fondo casi opaco (no `bg-glass`): pasa por encima de fotos y los textos se tienen que leer igual. */
function DockDeSecciones() {
  return (
    <nav
      aria-label="Secciones"
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4 right-[calc(1rem+3.5rem+0.75rem)] z-30 flex h-14 items-stretch gap-1 rounded-full border border-glass-line bg-raised/92 p-1 shadow-pop backdrop-blur-xl backdrop-saturate-150"
    >
      <EnlaceDelDock to="/" Icono={CalendarDays} texto="Calendario" />
      <EnlaceDelDock to="/feed" Icono={LayoutGrid} texto="Publicaciones" />
      {informeHabilitado() && <EnlaceDelDock to="/informe" Icono={FileText} texto="Informe" />}
    </nav>
  )
}

function Marco() {
  const { tema, alternar } = useTheme()
  const { escritorio } = useFidel()
  const navegar = useNavigate()
  const comercio = useYo().data?.comercio ?? null
  useFotoDeMarcaEnClerk(comercio?.marca)
  useEffect(() => {
    document.title = comercio ? `${comercio.nombre} · social engine` : 'social engine · engineX'
  }, [comercio])
  // En escritorio ancho el panel de detalle convive con la grilla: se reserva su espacio.
  const conPanel = useRouterState({
    select: (s) =>
      (s.location.pathname === '/' || s.location.pathname === '/feed') &&
      Boolean(
        (s.location.search as { item?: string; nueva?: boolean }).item ||
        (s.location.search as { nueva?: boolean }).nueva,
      ),
  })

  // El calendario aprovecha más ancho que el resto de las pantallas.
  const enCalendario = useRouterState({ select: (s) => s.location.pathname === '/' })

  return (
    <div className="min-h-dvh [--alto-cabecera:3.5rem]">
      <header className="sticky top-0 z-30 flex h-(--alto-cabecera) items-center gap-3 border-b border-hairline bg-glass px-4 backdrop-blur-xl backdrop-saturate-150 sm:px-6">
        <Link to="/" aria-label="social engine, ir al calendario" className="rounded-md">
          <Marca />
        </Link>
        {escritorio && (
          <nav aria-label="Secciones" className="flex items-center gap-1">
            <EnlaceDeSeccion to="/" Icono={CalendarDays} texto="Calendario" />
            <EnlaceDeSeccion to="/feed" Icono={LayoutGrid} texto="Publicaciones" />
            {informeHabilitado() && (
              <EnlaceDeSeccion to="/informe" Icono={FileText} texto="Informe" />
            )}
          </nav>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-2">
          {comercio && (
            <Link
              to="/perfil"
              title="Perfil de marca"
              className="flex min-h-9 min-w-0 items-center gap-2 rounded-full border border-hairline bg-raised py-1 pr-3 pl-1 text-[13px] font-semibold transition-colors duration-(--dur-fast) ease-brand hover:border-line-strong max-sm:pr-1"
            >
              <LogoComercio nombre={comercio.nombre} fotoUrl={comercio.marca.fotoUrl} />
              <span className="max-w-32 truncate max-sm:sr-only sm:max-w-48">
                {comercio.nombre}
              </span>
              {USAR_MOCKS && (
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold tracking-wide text-accent-ink max-sm:hidden">
                  Demo
                </span>
              )}
            </Link>
          )}
          <Boton
            tamano="icono-sm"
            onClick={alternar}
            aria-label="Cambiar entre modo claro y oscuro"
            className="rounded-full"
          >
            {tema === 'dark' ? (
              <Sun className="size-4" aria-hidden="true" />
            ) : (
              <Moon className="size-4" aria-hidden="true" />
            )}
          </Boton>
          <UserButton>
            <UserButton.MenuItems>
              {comercio && (
                <UserButton.Action
                  label={comercio.nombre}
                  labelIcon={<Store className="size-4" aria-hidden="true" />}
                  onClick={() => void navegar({ to: '/perfil' })}
                />
              )}
              <UserButton.Action
                label="Perfil de marca"
                labelIcon={<Store className="size-4" aria-hidden="true" />}
                onClick={() => void navegar({ to: '/perfil' })}
              />
            </UserButton.MenuItems>
          </UserButton>
        </div>
      </header>
      <div className="flex">
        {escritorio && <BarraFidel />}
        <main
          className={cn(
            'min-w-0 flex-1 px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] transition-[padding] duration-(--dur-base) ease-brand sm:px-6 lg:pb-12',
            conPanel && 'min-[1440px]:pr-[464px]!',
          )}
        >
          <div
            className={cn('mx-auto', enCalendario ? 'max-w-[1800px]' : 'max-w-[1400px]')}
            data-testid="contenido"
          >
            <Outlet />
          </div>
        </main>
      </div>
      {!escritorio && <DockDeSecciones />}
      {!escritorio && <HojaFidel />}
      <Toaster
        theme={tema}
        position="bottom-center"
        offset={{ bottom: '1.5rem' }}
        mobileOffset={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}
        toastOptions={{
          style: {
            background: 'var(--ink)',
            color: 'var(--surface)',
            border: 'none',
            fontFamily: 'var(--font-sans)',
            fontWeight: 600,
            borderRadius: '12px',
          },
        }}
      />
    </div>
  )
}
