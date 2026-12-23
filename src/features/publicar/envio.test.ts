import { PRIVACIDAD_PUBLICA } from '@/domain/publicacion'
import type { Medio, Programada, RedConectada } from '@/domain/types'
import {
  armarCambios,
  armarCuerpo,
  armarCuerpos,
  esquemaValores,
  fechaHoraAUtc,
  utcAFechaHora,
  valoresDePieza,
  type ValoresPieza,
} from './envio'
import { INSTAGRAM_INICIAL } from './opcionesInstagram'

const AHORA = Date.UTC(2026, 10, 17, 15, 0) // 12:00 en Buenos Aires
const foto: Medio = { url: 'https://mock.zernio.test/medios/a.jpg', tipo: 'imagen' }
const video: Medio = { url: 'https://mock.zernio.test/medios/a.mp4', tipo: 'video' }
const base = (extra: Partial<ValoresPieza> = {}): ValoresPieza => ({
  redId: 'red-ig',
  redTikTokId: '',
  tipo: 'foto',
  texto: ' Hola ',
  textoPropio: false,
  textoTikTok: '',
  fecha: '2026-11-20',
  hora: '20:00',
  medios: [foto],
  portada: '',
  opciones: {},
  instagram: INSTAGRAM_INICIAL,
  ...extra,
})
const opcionesTikTok = {
  privacyLevel: PRIVACIDAD_PUBLICA,
  allowComment: true,
  allowDuet: false,
  allowStitch: false,
  contentPreviewConfirmed: true,
  expressConsentGiven: true,
}

describe('fecha y hora en Buenos Aires', () => {
  it('pasa a UTC sumando 3 horas y vuelve igual', () => {
    expect(fechaHoraAUtc('2026-11-20', '20:00')).toBe('2026-11-20T23:00:00.000Z')
    expect(fechaHoraAUtc('2026-11-20', '22:30')).toBe('2026-11-21T01:30:00.000Z')
    expect(utcAFechaHora('2026-11-21T01:30:00.000Z')).toEqual({
      fecha: '2026-11-20',
      hora: '22:30',
    })
    expect(utcAFechaHora('2026-11-20T03:00:00.000Z')).toEqual({
      fecha: '2026-11-20',
      hora: '00:00',
    })
  })
})

describe('armarCuerpo · programar', () => {
  it('arma el cuerpo con la fecha en UTC y el texto sin espacios', () => {
    expect(armarCuerpo(base(), 'instagram', 'programar', AHORA)).toEqual({
      problemas: [],
      cuerpo: {
        redId: 'red-ig',
        accion: 'programar',
        tipo: 'foto',
        texto: 'Hola',
        medios: [foto],
        programadaPara: '2026-11-20T23:00:00.000Z',
      },
    })
  })

  it('pide la red, el tipo y la fecha', () => {
    expect(armarCuerpo(base({ redId: '' }), undefined, 'programar', AHORA).problemas).toEqual([
      'Elegí en qué red publicar',
    ])
    expect(armarCuerpo(base({ tipo: '' }), 'instagram', 'programar', AHORA).problemas).toEqual([
      'Elegí qué vas a publicar',
    ])
    expect(
      armarCuerpo(base({ fecha: '', hora: '' }), 'instagram', 'programar', AHORA).problemas,
    ).toEqual(['Elegí la fecha y la hora para programar'])
    expect(armarCuerpo(base({ hora: '' }), 'instagram', 'programar', AHORA).problemas).toEqual([
      'Completá la fecha y la hora, o dejá las dos vacías',
    ])
  })

  it('rechaza una fecha a menos de 5 minutos y acepta justo 5', () => {
    const ahoraBA = fechaHoraAUtc('2026-11-17', '12:00')
    expect(Date.parse(ahoraBA)).toBe(AHORA)
    expect(
      armarCuerpo(base({ fecha: '2026-11-17', hora: '12:04' }), 'instagram', 'programar', AHORA)
        .problemas,
    ).toEqual(['La fecha tiene que ser al menos 5 minutos en el futuro'])
    expect(
      armarCuerpo(base({ fecha: '2026-11-17', hora: '12:05' }), 'instagram', 'programar', AHORA)
        .problemas,
    ).toEqual([])
  })

  it('aplica las reglas de la pieza', () => {
    expect(
      armarCuerpo(base({ tipo: 'carrusel', medios: [foto] }), 'instagram', 'programar', AHORA)
        .problemas,
    ).toEqual(['El carrusel lleva de 2 a 20 medios'])
    expect(
      armarCuerpo(base({ texto: 'a'.repeat(2201) }), 'instagram', 'programar', AHORA).problemas,
    ).toEqual(['El texto supera los 2200 caracteres'])
  })

  it('una historia no manda texto aunque haya quedado escrito', () => {
    const r = armarCuerpo(
      base({ tipo: 'historia', texto: 'se ignora' }),
      'instagram',
      'programar',
      AHORA,
    )
    expect(r.problemas).toEqual([])
    expect(r.cuerpo?.texto).toBeNull()
  })

  it('un tipo de otra red es un problema', () => {
    expect(armarCuerpo(base({ tipo: 'video' }), 'instagram', 'programar', AHORA).problemas).toEqual(
      ['El tipo «video» no existe en instagram'],
    )
  })
})

describe('armarCuerpo · borrador y publicar ahora', () => {
  it('un borrador solo pide red y tipo: sin medios ni fecha', () => {
    const r = armarCuerpo(
      base({ medios: [], texto: '', fecha: '', hora: '' }),
      'instagram',
      'borrador',
      AHORA,
    )
    expect(r).toEqual({
      problemas: [],
      cuerpo: { redId: 'red-ig', accion: 'borrador', tipo: 'foto', texto: null, medios: [] },
    })
  })

  it('un borrador con fecha la manda; con la mitad de la fecha avisa', () => {
    expect(armarCuerpo(base(), 'instagram', 'borrador', AHORA).cuerpo?.programadaPara).toBe(
      '2026-11-20T23:00:00.000Z',
    )
    expect(armarCuerpo(base({ hora: '' }), 'instagram', 'borrador', AHORA).problemas).toEqual([
      'Completá la fecha y la hora, o dejá las dos vacías',
    ])
  })

  it('un borrador no valida la fecha pasada (se valida al programarlo)', () => {
    expect(
      armarCuerpo(base({ fecha: '2020-01-01', hora: '10:00' }), 'instagram', 'borrador', AHORA)
        .problemas,
    ).toEqual([])
  })

  it('publicar ahora valida la pieza y no manda fecha', () => {
    const r = armarCuerpo(base(), 'instagram', 'publicar_ahora', AHORA)
    expect(r.problemas).toEqual([])
    expect(r.cuerpo).not.toHaveProperty('programadaPara')
    expect(
      armarCuerpo(base({ medios: [] }), 'instagram', 'publicar_ahora', AHORA).problemas,
    ).toEqual(['La foto lleva exactamente 1 imagen'])
  })
})

describe('armarCuerpo · TikTok', () => {
  const tt = (extra: Partial<ValoresPieza> = {}) =>
    base({ redId: 'red-tt', tipo: 'video', medios: [video], opciones: opcionesTikTok, ...extra })

  it('manda las opciones de TikTok y no las de Instagram', () => {
    expect(armarCuerpo(tt(), 'tiktok', 'programar', AHORA).cuerpo?.opciones).toEqual(opcionesTikTok)
    expect(
      armarCuerpo(base({ opciones: opcionesTikTok }), 'instagram', 'programar', AHORA).cuerpo,
    ).not.toHaveProperty('opciones')
  })

  it('exige privacidad pública en video y el consentimiento', () => {
    expect(
      armarCuerpo(
        tt({ opciones: { ...opcionesTikTok, privacyLevel: 'SELF_ONLY' } }),
        'tiktok',
        'programar',
        AHORA,
      ).problemas,
    ).toEqual(['Los videos de TikTok tienen que ser públicos'])
    expect(
      armarCuerpo(
        tt({ opciones: { ...opcionesTikTok, expressConsentGiven: false } }),
        'tiktok',
        'publicar_ahora',
        AHORA,
      ).problemas,
    ).toEqual(['Falta el consentimiento expreso para publicar en TikTok'])
  })

  it('un borrador de TikTok no exige las opciones', () => {
    expect(
      armarCuerpo(tt({ opciones: {}, medios: [] }), 'tiktok', 'borrador', AHORA).problemas,
    ).toEqual([])
  })
})

describe('armarCuerpos', () => {
  const ig: RedConectada = { id: 'red-ig', red: 'instagram', username: 'a', salud: null }
  const tt: RedConectada = { id: 'red-tt', red: 'tiktok', username: 'a', salud: null }
  const ambas = (extra: Partial<ValoresPieza> = {}) =>
    base({ redTikTokId: 'red-tt', opciones: opcionesTikTok, ...extra })
  const armar = (v: ValoresPieza, redes = [ig, tt]) => armarCuerpos(v, redes, 'programar', AHORA)

  it.each([
    ['reel', [video], 'video'],
    ['foto', [foto], 'fotos'],
    ['carrusel', [foto, foto], 'fotos'],
  ] as const)('%s arma la pieza de cada red con lo mismo', (tipo, medios, enTikTok) => {
    const { envios, problemas } = armar(ambas({ tipo, medios: [...medios] }))
    expect(problemas).toEqual([])
    expect(envios.map((e) => [e.cuerpo.redId, e.cuerpo.tipo])).toEqual([
      ['red-ig', tipo],
      ['red-tt', enTikTok],
    ])
    const [a, b] = envios.map((e) => e.cuerpo)
    expect(b).toMatchObject({
      medios: a!.medios,
      texto: 'Hola',
      programadaPara: a!.programadaPara,
      opciones: opcionesTikTok,
    })
    expect(a).not.toHaveProperty('opciones')
  })

  it('con texto propio cada red lleva el suyo, con su límite', () => {
    const v = ambas({ textoPropio: true, textoTikTok: 'x'.repeat(2300) })
    expect(armar(v).envios.map((e) => e.cuerpo.texto)).toEqual(['Hola', 'x'.repeat(2300)])
    const enReel = armar({ ...v, tipo: 'reel', medios: [video] })
    expect(enReel.envios).toEqual([])
    expect(enReel.problemas).toEqual(['TikTok: El texto supera los 2200 caracteres'])
  })

  it('si una red tiene un problema no se arma ninguna y dice de cuál es', () => {
    const r = armar(ambas({ tipo: 'carrusel', medios: [foto, video] }))
    expect(r.envios).toEqual([])
    expect(r.problemas).toEqual([
      'TikTok: Las fotos de TikTok llevan de 1 a 35 imágenes, sin video',
    ])
  })

  it('un problema de las dos va una vez y sin red; sin redes lo pide', () => {
    expect(armar(ambas({ fecha: '', hora: '' })).problemas).toEqual([
      'Elegí la fecha y la hora para programar',
    ])
    expect(armar(ambas(), []).problemas).toEqual(['Elegí en qué red publicar'])
  })
})

describe('esquemaValores', () => {
  it('acepta el valor inicial vacío y marca fecha y hora mal formadas', () => {
    const ok = esquemaValores.safeParse(base({ fecha: '', hora: '', tipo: '' }))
    expect(ok.success).toBe(true)
    const mal = esquemaValores.safeParse(base({ fecha: '2026-02-31', hora: '25:00' }))
    expect(mal.success).toBe(false)
    expect(mal.error?.issues.map((i) => i.path[0]).sort()).toEqual(['fecha', 'hora'])
  })
})

describe('portada elegida', () => {
  const portada = 'https://mock.zernio.test/medios/portada.jpg'

  it('la manda en un reel o video y la omite en otros tipos', () => {
    const reel = armarCuerpo(
      base({ tipo: 'reel', medios: [video], portada }),
      'instagram',
      'programar',
      AHORA,
    )
    expect(reel.cuerpo?.portadaUrl).toBe(portada)
    const foto1 = armarCuerpo(base({ portada }), 'instagram', 'programar', AHORA)
    expect(foto1.cuerpo).not.toHaveProperty('portadaUrl')
  })

  it('al editar, manda la nueva portada o null si se quitó, y nada si no cambió', () => {
    const pieza: Programada = {
      tipo: 'programada',
      id: 'p',
      red: 'instagram',
      redId: 'red-ig',
      estado: 'programada',
      formato: 'reel',
      texto: 'Hola',
      medios: [video],
      portadaUrl: portada,
      fecha: '2026-11-20T23:00:00.000Z',
      error: null,
      urlPublicada: null,
      itemId: null,
    }
    const inicial = valoresDePieza(pieza)
    expect(inicial.portada).toBe(portada)
    const igual = armarCambios(inicial, inicial, pieza, 'instagram', 'guardar', AHORA)
    expect(igual.sinCambios).toBe(true)
    const quitada = armarCambios(
      { ...inicial, portada: '' },
      inicial,
      pieza,
      'instagram',
      'guardar',
      AHORA,
    )
    expect(quitada.cambios?.portadaUrl).toBeNull()
  })
})
