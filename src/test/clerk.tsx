import { useSyncExternalStore, type ReactNode } from 'react'
import { vi } from 'vitest'

/**
 * Doble de `@clerk/react` para los tests: no hay red ni clave. El estado se cambia con
 * `clerkPrueba.fijar(...)` y los componentes que usan `useAuth` se vuelven a pintar.
 */
interface EstadoClerk {
  isLoaded: boolean
  isSignedIn: boolean
  token: string | null
}

const INICIAL: EstadoClerk = { isLoaded: true, isSignedIn: true, token: 'token-de-prueba' }
let estado: EstadoClerk = { ...INICIAL }
const oyentes = new Set<() => void>()

function suscribir(oyente: () => void) {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}

const getToken = async () => (estado.isSignedIn ? estado.token : null)

/** El usuario de Clerk de los tests: solo lo que usa la app (la foto de perfil). */
const usuario = { id: 'user_de_prueba', setProfileImage: vi.fn(async () => ({})) }

export const clerkPrueba = {
  usuario,
  signOut: vi.fn(async () => clerkPrueba.fijar({ isSignedIn: false })),
  fijar(parcial: Partial<EstadoClerk>) {
    estado = { ...estado, ...parcial }
    for (const oyente of [...oyentes]) oyente()
  },
  restablecer() {
    estado = { ...INICIAL }
    clerkPrueba.signOut.mockClear()
    usuario.setProfileImage.mockClear()
  },
}

function useAuth() {
  const actual = useSyncExternalStore(suscribir, () => estado)
  return {
    isLoaded: actual.isLoaded,
    isSignedIn: actual.isSignedIn,
    getToken,
    signOut: clerkPrueba.signOut,
  }
}

function useUser() {
  const actual = useSyncExternalStore(suscribir, () => estado)
  return {
    isLoaded: actual.isLoaded,
    isSignedIn: actual.isSignedIn,
    user: actual.isSignedIn ? usuario : null,
  }
}

export const moduloClerkDePrueba = {
  ClerkProvider: ({ children }: { children: ReactNode }) => children,
  SignIn: () => <div data-testid="clerk-sign-in" />,
  SignUp: () => <div data-testid="clerk-sign-up" />,
  Waitlist: () => <div data-testid="clerk-waitlist" />,
  UserButton: Object.assign(
    ({ children }: { children?: ReactNode }) => (
      <div data-testid="clerk-user-button">{children}</div>
    ),
    {
      // En Clerk las acciones del menú son parte de su menú desplegable; el doble las deja a la vista
      // para poder probar que existen y navegan.
      MenuItems: ({ children }: { children?: ReactNode }) => <>{children}</>,
      Action: ({
        label,
        onClick,
      }: {
        label: string
        labelIcon?: ReactNode
        onClick?: () => void
      }) => (
        <button type="button" onClick={onClick}>
          {label}
        </button>
      ),
    },
  ),
  useAuth,
  useUser,
}
