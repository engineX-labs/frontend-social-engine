import { aprobarCuenta, fijarRegistro } from '@/mocks/registro'
import { ApiError, apiFetch, urlApi } from './http'

/** Los mocks copian el contrato del backend: estos tests fijan esa copia (estados, códigos, mensajes). */
const estado = async (path: string, init?: Parameters<typeof apiFetch>[1]) =>
  apiFetch(path, init).then(
    () => 200,
    (e: unknown) => (e instanceof ApiError ? e.status : -1),
  )

describe('contrato del alta (mocks)', () => {
  it('GET /api/yo: sin comercio es null y con comercio trae su estado', async () => {
    fijarRegistro('sin_comercio')
    expect(await apiFetch('/api/yo')).toEqual({ comercio: null })
    for (const e of ['pending_approval', 'ready_for_oauth', 'completed'] as const) {
      fijarRegistro(e)
      expect(await apiFetch('/api/yo')).toEqual({
        comercio: {
          id: expect.any(String),
          nombre: 'Casa Álamo',
          estado: e,
          contexto: 'pendiente',
          marca: {
            fotoUrl: null,
            fotoVersion: null,
            redPrincipal:
              e === 'completed'
                ? { plataforma: 'instagram', username: 'casaalamo', perfilUrl: expect.any(String) }
                : null,
          },
        },
      })
    }
  })

  it('PATCH /api/comercio: cambia el nombre, valida el largo y pide comercio', async () => {
    const pedir = (cuerpo: object) =>
      fetch(urlApi('/api/comercio'), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      })
    const bien = await pedir({ nombre: '  Rústico Oliva ' })
    expect(bien.status).toBe(200)
    expect(await bien.json()).toMatchObject({ nombre: 'Rústico Oliva' })
    expect(await apiFetch('/api/yo')).toMatchObject({ comercio: { nombre: 'Rústico Oliva' } })
    expect((await pedir({ nombre: '' })).status).toBe(422)
    fijarRegistro('sin_comercio')
    expect((await pedir({ nombre: 'X' })).status).toBe(403)
  })

  it('POST /api/comercio: 201 si lo crea, 200 (el mismo) si ya existía', async () => {
    fijarRegistro('sin_comercio')
    const pedir = (nombre: string) =>
      fetch(urlApi('/api/comercio'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre }),
      })
    const primero = await pedir('  Panadería Sol ')
    expect(primero.status).toBe(201)
    const creado = await primero.json()
    expect(creado).toMatchObject({ nombre: 'Panadería Sol', estado: 'pending_approval' })
    const segundo = await pedir('Otro nombre')
    expect(segundo.status).toBe(200)
    expect(await segundo.json()).toEqual(creado)
  })

  it('POST /api/comercio: el nombre va de 1 a 80 caracteres (422 con detalle)', async () => {
    fijarRegistro('sin_comercio')
    for (const nombre of ['', '   ', 'x'.repeat(81)])
      expect(await estado('/api/comercio', { method: 'POST', json: { nombre } })).toBe(422)
    expect(
      await estado('/api/comercio', { method: 'POST', json: { nombre: 'x'.repeat(80) } }),
    ).toBe(200)
  })

  const conectar = (json: object) => estado('/api/onboarding/connect', { method: 'POST', json })

  it('sin comercio, las rutas de conexión dan 403', async () => {
    fijarRegistro('sin_comercio')
    expect(await estado('/api/conexion/redes')).toBe(403)
    expect(await estado('/api/onboarding/status')).toBe(403)
  })

  it('pendiente es 409 al conectar; aprobada, plataforma no soportada es 400', async () => {
    fijarRegistro('pending_approval')
    expect(await conectar({ plataforma: 'instagram' })).toBe(409)
    aprobarCuenta()
    expect(await conectar({ plataforma: 'facebook' })).toBe(400)
    expect(await conectar({ plataforma: 'instagram' })).toBe(200)
  })

  it('GET /api/onboarding/status: estado, perfil, cupo, redes e intento pendiente', async () => {
    fijarRegistro('pending_approval')
    expect(await apiFetch('/api/onboarding/status')).toEqual({
      estado: 'pending_approval',
      profileId: null,
      maxRedes: 2,
      redes: [],
      plataformasFaltantes: ['instagram', 'tiktok'],
      conexionPendiente: null,
    })
    fijarRegistro('ready_for_oauth')
    const { conexionId } = await apiFetch<{ conexionId: string }>('/api/onboarding/connect', {
      method: 'POST',
      json: { plataforma: 'tiktok' },
    })
    expect(await apiFetch('/api/onboarding/status')).toMatchObject({
      profileId: expect.any(String),
      conexionPendiente: conexionId,
    })
  })

  it('GET /api/conexion/redes lista las redes y las plataformas que faltan', async () => {
    fijarRegistro('completed')
    expect(await apiFetch('/api/conexion/redes')).toEqual({
      redes: [
        {
          id: 'red-ig',
          plataforma: 'instagram',
          username: 'casaalamo',
          estado: 'conectada',
          sincronizando: false,
        },
      ],
      plataformasFaltantes: ['tiktok'],
    })
  })

  it('volver del OAuth registra la red una sola vez y completa el onboarding', async () => {
    fijarRegistro('ready_for_oauth')
    const { conexionId } = await apiFetch<{ conexionId: string }>('/api/onboarding/connect', {
      method: 'POST',
      json: { plataforma: 'tiktok' },
    })
    const volver = () =>
      apiFetch<{ nuevas: number; redes: unknown[] }>(
        `/api/onboarding/callback?conexion=${conexionId}`,
      )
    expect(await volver()).toMatchObject({ status: 'connected', nuevas: 1 })
    const segundo = await volver()
    expect(segundo).toMatchObject({ status: 'connected', nuevas: 0 })
    expect(segundo.redes).toHaveLength(1)
    expect(await apiFetch('/api/yo')).toMatchObject({ comercio: { estado: 'completed' } })
  })

  it('pasado el cupo de dos redes, conectar otra es 403', async () => {
    fijarRegistro('completed')
    const { conexionId } = await apiFetch<{ conexionId: string }>('/api/onboarding/connect', {
      method: 'POST',
      json: { plataforma: 'tiktok' },
    })
    await apiFetch(`/api/onboarding/callback?conexion=${conexionId}`)
    expect(await conectar({ plataforma: 'instagram' })).toBe(403)
  })
})
