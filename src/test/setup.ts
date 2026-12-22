import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { registrarProveedorDeToken } from '@/api/auth'
import { reiniciarContexto } from '@/mocks/contexto'
import { fijarInforme } from '@/mocks/informe'
import { reiniciarProgramadas } from '@/mocks/programadas'
import { reiniciarRegistro } from '@/mocks/registro'
import { server } from '@/mocks/server'
import { reiniciarWhatsapp } from '@/mocks/whatsapp'
import { clerkPrueba } from './clerk'

// Clerk necesita red y una clave real: en los tests se usa un doble (ver `clerk.tsx`).
vi.mock('@clerk/react', async () => (await import('./clerk')).moduloClerkDePrueba)

// jsdom no implementa `scrollIntoView`.
Element.prototype.scrollIntoView = vi.fn()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  server.resetHandlers()
  reiniciarProgramadas()
  reiniciarRegistro()
  reiniciarContexto()
  reiniciarWhatsapp()
  fijarInforme(undefined)
  clerkPrueba.restablecer()
  registrarProveedorDeToken(null)
})
afterAll(() => server.close())
