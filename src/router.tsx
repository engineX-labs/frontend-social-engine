import { createRootRoute, createRoute, createRouter, redirect } from '@tanstack/react-router'
import { Layout } from '@/app/Layout'
import {
  esLunes,
  validarCalendarioSearch,
  validarChatSearch,
  validarFeedSearch,
  validarInformeSearch,
} from '@/app/search'
import { CalendarioView } from '@/features/calendario/CalendarioView'
import { PerfilNegocio } from '@/features/contexto/PerfilNegocio'
import { FeedView } from '@/features/feed/FeedView'
import { InformeView } from '@/features/informe/InformeView'
import { DetallePanel } from '@/features/detalle/DetallePanel'
import { PanelPublicar } from '@/features/publicar/PanelPublicar'

const rootRoute = createRootRoute({ component: Layout })

/** Los features leen su búsqueda con `getRouteApi('/')`, sin importar este archivo. */
const calendarioRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: validarCalendarioSearch,
  // El botón del aviso por WhatsApp abre `/?informe=<lunes>`: se muestra el informe de esa semana.
  // `beforeLoad` puede recibir la búsqueda sin validar: se vuelve a chequear que sea un lunes.
  beforeLoad: ({ search }) => {
    const semana: unknown = search.informe
    if (typeof semana === 'string' && esLunes(semana))
      throw redirect({ to: '/informe', search: { semana }, replace: true })
  },
  component: () => (
    <>
      <CalendarioView />
      <DetallePanel />
      <PanelPublicar />
    </>
  ),
})

/** Las publicaciones de todas las redes juntas. Lee su búsqueda con `getRouteApi('/feed')`. */
const feedRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/feed',
  validateSearch: validarFeedSearch,
  component: () => (
    <>
      <FeedView />
      <DetallePanel soloPublicadas />
    </>
  ),
})

const chatRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/chat',
  validateSearch: validarChatSearch,
  // Fidel ya no es una pantalla: vive en la barra lateral del calendario.
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/', search: { sobre: search.item, fidel: 'abierto' }, replace: true })
  },
})

/** El informe semanal. Lee su búsqueda con `getRouteApi('/informe')`. */
const informeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/informe',
  validateSearch: validarInformeSearch,
  component: InformeView,
})

const perfilRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/perfil',
  component: PerfilNegocio,
})

const routeTree = rootRoute.addChildren([
  calendarioRoute,
  feedRoute,
  informeRoute,
  chatRoute,
  perfilRoute,
])

export function crearRouter(history?: Parameters<typeof createRouter>[0]['history']) {
  return createRouter({ routeTree, history, defaultPreload: 'intent' })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof crearRouter>
  }
}
