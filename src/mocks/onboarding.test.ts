/** El OAuth sale de la página y vuelve: el backend simulado tiene que acordarse, como el real. */
async function recargar() {
  vi.resetModules()
  return {
    registro: await import('./registro'),
    onboarding: await import('./onboarding'),
  }
}

describe('mock del onboarding: recargar la página', () => {
  it('conserva la aprobación, el intento y las redes conectadas', async () => {
    const antes = await recargar()
    antes.registro.fijarRegistro('ready_for_oauth')
    const { conexionId } = antes.onboarding.conectar({ plataforma: 'tiktok' })

    const vuelta = await recargar()
    expect(vuelta.onboarding.volverDelOAuth(conexionId)).toMatchObject({ status: 'connected' })

    const despues = await recargar()
    expect(despues.registro.estadoDelComercio()).toBe('completed')
  })

  it('fijar un punto de partida descarta lo guardado', async () => {
    const antes = await recargar()
    antes.registro.fijarRegistro('ready_for_oauth')
    antes.onboarding.conectar({ plataforma: 'tiktok' })
    antes.registro.fijarRegistro('pending_approval')

    const despues = await recargar()
    expect(despues.registro.estadoDelComercio()).not.toBe('ready_for_oauth')
  })
})
