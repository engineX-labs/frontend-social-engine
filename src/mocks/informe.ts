import type { Informe, InformeListo, PublicacionDelInforme } from '@/domain/informe'
import { portadaDemo } from './portadas'

/** El lunes de la semana pasada (hora local), YYYY-MM-DD: el informe que llega este lunes. */
export function lunesPasado(hoy = new Date()): string {
  const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

function textoDeSemana(semana: string): string {
  const [a, m, d] = semana.split('-').map(Number) as [number, number, number]
  const inicio = new Date(a, m - 1, d)
  const fin = new Date(a, m - 1, d + 6)
  return fin.getMonth() === inicio.getMonth()
    ? `del ${inicio.getDate()} al ${fin.getDate()} de ${MESES[fin.getMonth()]}`
    : `del ${inicio.getDate()} de ${MESES[inicio.getMonth()]} al ${fin.getDate()} de ${MESES[fin.getMonth()]}`
}

function pub(
  n: number,
  semana: string,
  extra: Partial<PublicacionDelInforme> & Pick<PublicacionDelInforme, 'formato' | 'base'>,
): PublicacionDelInforme {
  const [a, m, d] = semana.split('-').map(Number) as [number, number, number]
  const dia = new Date(a, m - 1, d + n)
  const fecha = `${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}/${dia.getFullYear()}`
  const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
  return {
    id: `informe-${n}`,
    red: 'instagram',
    fecha,
    diaSemana: dias[dia.getDay()] as string,
    hora: 19,
    baseTexto: extra.red === 'tiktok' ? 'vistas' : 'alcance',
    copy: 'Ejemplo de publicación',
    enlace: `/?item=informe-${n}&mes=${semana.slice(0, 7)}`,
    portadaUrl: portadaDemo(n, extra.formato === 'Reel' ? 'Reel' : 'Foto'),
    ...extra,
  }
}

/** Un informe de ejemplo, con cifras ficticias, para la semana pedida. */
export function informeDemo(semana = lunesPasado()): InformeListo {
  return {
    semana,
    semanaTexto: textoDeSemana(semana),
    estado: 'listo',
    saludo:
      'Esta semana publicaste 4 veces y 2 publicaciones rindieron por encima de lo habitual. Los reels siguen siendo lo que más alcance te da.',
    resumen: {
      cantidad: 4,
      vecesLoHabitual: 1.2,
      rindieron: 2,
      normales: 1,
      noRindieron: 1,
    },
    loHabitual: {
      periodoTexto: 'las últimas 8 semanas',
      cantidad: 18,
      porRed: [
        { red: 'instagram', baseTexto: 'alcance', mediana: 820, cantidad: 12 },
        { red: 'tiktok', baseTexto: 'vistas', mediana: 1500, cantidad: 6 },
      ],
      pocasPublicaciones: false,
      usaHistorialPorFaltaDeDatos: false,
    },
    mejores: [
      pub(4, semana, {
        formato: 'Reel',
        base: 2140,
        vecesLoHabitual: 2.6,
        rendimiento: 'rindio',
        superaA: 16,
        deOtras: 17,
        tema: 'promos',
        porQue: 'El reel del 2x1 del viernes llegó a 2.140 cuentas, 2,6 veces lo habitual.',
      }),
      pub(1, semana, {
        formato: 'Video',
        red: 'tiktok',
        base: 1950,
        vecesLoHabitual: 1.3,
        rendimiento: 'rindio',
        superaA: 4,
        deOtras: 5,
        porQue:
          'El video de TikTok con los productos nuevos tuvo 1.950 vistas, 1,3 veces lo habitual en TikTok.',
      }),
      pub(2, semana, {
        formato: 'Foto',
        base: 910,
        vecesLoHabitual: 1.1,
        rendimiento: 'normal',
        superaA: 9,
        deOtras: 17,
        porQue: 'La foto del local quedó en lo habitual.',
      }),
    ],
    peor: pub(6, semana, {
      formato: 'Foto',
      base: 410,
      vecesLoHabitual: 0.5,
      rendimiento: 'no_rindio',
      superaA: 1,
      deOtras: 17,
      porQue:
        'La foto del domingo llegó a 410 cuentas. Probá publicar a la tarde, cuando te ven más.',
    }),
    recomendacion: {
      tipo: 'formato',
      texto: 'Los reels rinden 2,1 veces lo habitual: esta semana sumá uno más con una promo.',
    },
  }
}

/** Para los tests: el próximo GET devuelve esto (o un 404 con `null`). */
let siguiente: Informe | null | undefined
export function fijarInforme(informe: Informe | null | undefined) {
  siguiente = informe
}
export function informeDelMock(semana?: string): Informe | null {
  return siguiente === undefined ? informeDemo(semana) : siguiente
}
