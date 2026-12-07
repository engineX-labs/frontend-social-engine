import { createRootRoute, createRoute, createRouter, redirect } from '@tanstack/react-router'
import { Layout } from '@/app/Layout'
import { validarCalendarioSearch, validarChatSearch, validarFeedSearch } from '@/app/search'
import { CalendarioView } from '@/features/calendario/CalendarioView'
import { PerfilNegocio } from '@/features/contexto/PerfilNegocio'
import { FeedView } from '@/features/feed/FeedView'
import { DetallePanel } from '@/features/detalle/DetallePanel'
import { PanelPublicar } from '@/features/publicar/PanelPublicar'

const rootRoute = createRootRoute({ component: Layout })

/** Los features leen su búsqueda con `getRouteApi('/')`, sin importar este archivo. */
const calendarioRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: validarCalendarioSearch,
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

const perfilRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/perfil',
  component: PerfilNegocio,
})

const routeTree = rootRoute.addChildren([calendarioRoute, feedRoute, chatRoute, perfilRoute])

export function crearRouter(history?: Parameters<typeof createRouter>[0]['history']) {
  return createRouter({ routeTree, history, defaultPreload: 'intent' })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof crearRouter>
  }
}
