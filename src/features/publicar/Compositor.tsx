import { zodResolver } from '@hookform/resolvers/zod'
import { Send, CalendarClock, Save } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form'
import { mensajeDePublicar, tipoDeConflicto } from '@/api/errores'
import { ApiError } from '@/api/http'
import {
  nuevoIdDePieza,
  useCrearProgramada,
  useEditarProgramada,
  useRedes,
} from '@/api/publicacion'
import { ConfirmarDialogo } from '@/components/ConfirmarDialogo'
import { Boton } from '@/components/ui/Boton'
import {
  admitePortada,
  ETIQUETA_TIPO,
  limiteDeTexto,
  tipoEn,
  TIPOS_EN_AMBAS,
  TIPOS_POR_RED,
} from '@/domain/publicacion'
import { admiteOpcionesInstagram, admiteReelDePrueba } from '@/domain/opcionesInstagram'
import type { Medio, OpcionesTikTok, Programada, Red, TipoPieza } from '@/domain/types'
import { claveDia } from '@/lib/fecha'
import { NOMBRE_RED } from '@/lib/redes'
import { cn } from '@/lib/utils'
import {
  armarCambios,
  armarCuerpos,
  esquemaValores,
  unirPorRed,
  valoresDePieza,
  type AccionDeEdicion,
  type AccionDeEnvio,
  type AccionGuardada,
  type Envio,
  type ValoresPieza,
} from './envio'
import { OpcionesTikTokForm } from './OpcionesTikTokForm'
import {
  alCambiarTipo,
  contarActivas,
  INSTAGRAM_INICIAL,
  sinArchivosQuitados,
  type ValoresInstagram,
} from './opcionesInstagram'
import { OpcionesInstagramForm } from './OpcionesInstagramForm'
import { opcionesTikTokIniciales } from './opcionesTiktok'
import { conReintentoSiProcesando } from './reintento'
import { SelectorRed } from './SelectorRed'
import { seguirPieza } from './avisos'
import { SubidaMedios } from './SubidaMedios'

const CAMPO =
  'min-h-11 w-full rounded-md border border-line bg-raised px-3 py-2 text-base outline-none transition-[border-color] duration-(--dur-fast) ease-brand placeholder:text-muted focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) disabled:opacity-60 aria-[invalid=true]:border-danger'

/** Reconoce los problemas de «Más opciones», los de acá y los que devuelve el backend. */
const PROBLEMA_DE_OPCIONES =
  /colaborador|etiquet|primer comentario|reel de prueba|de prueba|usuario de Instagram|opciones/i

interface Props {
  /**
   * Día (YYYY-MM-DD) con el que arranca la fecha, p. ej. el elegido en el calendario. Al editar,
   * solo vale para una pieza que todavía no tiene fecha (un borrador llevado a un día).
   */
  diaInicial?: string
  /** Edita esta pieza (un borrador o una programada) en lugar de crear una nueva. */
  pieza?: Programada
  /** Crea una pieza nueva con los datos de esta (red, tipo, texto y archivos), sin fecha. */
  copiaDe?: Programada
  /** Se llama con lo que se guardó en este envío: una pieza por red. `variasRedes`: se marcaron las dos. */
  onGuardada: (piezas: Programada[], accion: AccionGuardada, variasRedes?: boolean) => void
  /** `true` cuando el formulario tiene cambios sin guardar (para pedir confirmación al cerrar). */
  onSucio?: (sucio: boolean) => void
}

const opcionesIniciales = (tipo: TipoPieza | ''): OpcionesTikTok =>
  tipo === 'video' || tipo === 'fotos' ? opcionesTikTokIniciales(tipo) : {}

/** Una opción de un grupo, con forma de botón. */
function Pastilla({
  grupo,
  marcada,
  disabled,
  onElegir,
  children,
}: {
  grupo: string
  marcada: boolean
  disabled: boolean
  onElegir: () => void
  children: ReactNode
}) {
  return (
    <label
      className={cn(
        'inline-flex min-h-11 cursor-pointer items-center rounded-md border px-4 text-sm font-semibold transition-colors duration-(--dur-fast) ease-brand has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--focus-ring)',
        marcada ? 'border-accent bg-accent-soft' : 'border-line bg-raised hover:border-line-strong',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <input
        type="radio"
        name={grupo}
        checked={marcada}
        disabled={disabled}
        onChange={onElegir}
        className="sr-only"
      />
      {children}
    </label>
  )
}

function CajaDeTexto({
  id,
  etiqueta,
  largo,
  limite,
  disabled,
  registro,
}: {
  id: string
  etiqueta: string
  largo: number
  limite: number
  disabled: boolean
  registro: UseFormRegisterReturn
}) {
  const queda = limite - largo
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-bold">
        {etiqueta}
      </label>
      <textarea
        id={id}
        rows={5}
        disabled={disabled}
        aria-describedby={`${id}-cuenta`}
        aria-invalid={queda < 0}
        className={cn(CAMPO, 'resize-y leading-6')}
        placeholder="Escribí el texto que acompaña la publicación"
        {...registro}
      />
      <span
        id={`${id}-cuenta`}
        className={cn(
          'cifra justify-self-end font-mono text-xs',
          queda < 0 ? 'text-danger' : 'text-muted',
        )}
      >
        {queda < 0 ? `${-queda} de más (máximo ${limite})` : `${largo} de ${limite}`}
      </span>
    </div>
  )
}

function valoresIniciales(diaInicial: string | undefined, hoy: string): ValoresPieza {
  return {
    redId: '',
    redTikTokId: '',
    tipo: '',
    texto: '',
    textoPropio: false,
    textoTikTok: '',
    fecha: diaInicial && diaInicial >= hoy ? diaInicial : '',
    hora: '',
    medios: [],
    portada: '',
    opciones: {},
    instagram: INSTAGRAM_INICIAL,
  }
}

/**
 * Crea una pieza por red marcada —la guarda como borrador, la programa o la publica ahora— o, con `pieza`, edita un
 * borrador o una programada (reprogramar es cambiar la fecha y guardar).
 */
export function Compositor({ diaInicial, pieza, copiaDe, onGuardada, onSucio }: Props) {
  const id = useId()
  // El día de hoy se fija al abrir el formulario: no cambia mientras se escribe.
  const [hoy] = useState(() => claveDia(new Date()))
  const redes = useRedes()
  const crear = useCrearProgramada()
  const editar = useEditarProgramada()
  const edicion = pieza !== undefined
  // Los valores de partida se fijan al abrir: contra ellos se calcula lo que cambió.
  const [inicial] = useState<ValoresPieza>(() =>
    pieza
      ? {
          ...valoresDePieza(pieza),
          ...(diaInicial && !pieza.fecha && diaInicial >= hoy ? { fecha: diaInicial } : {}),
        }
      : copiaDe
        ? { ...valoresDePieza(copiaDe), fecha: '', hora: '' }
        : valoresIniciales(diaInicial, hoy),
  )
  const {
    register,
    control,
    setValue,
    getValues,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ValoresPieza>({
    resolver: zodResolver(esquemaValores),
    defaultValues: inicial,
  })
  const [subiendoMedios, setSubiendoMedios] = useState(false)
  const [subiendoPortada, setSubiendoPortada] = useState(false)
  const subiendo = subiendoMedios || subiendoPortada
  const [problemas, setProblemas] = useState<string[]>([])
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null)
  const [porConfirmar, setPorConfirmar] = useState<{ ejecutar: () => void } | null>(null)
  const avisoRef = useRef<HTMLDivElement>(null)
  /** Un id por red y por envío: un reintento o un doble clic repite el mismo y nunca duplica. */
  const idsEnvio = useRef<Record<string, string>>({})
  const [creando, setCreando] = useState(false)
  /** Redes (por id) que ya salieron bien cuando la otra falló: no se vuelven a enviar. */
  const [listas, setListas] = useState<string[]>([])
  const enviando = useRef(false)
  const [masOpciones, setMasOpciones] = useState(false)
  /** Se eligió otra cuenta, que no llega a los seguidores, con el reel de prueba prendido. */
  const [pruebaPerdida, setPruebaPerdida] = useState(false)

  const redId = useWatch({ control, name: 'redId' })
  const tipo = useWatch({ control, name: 'tipo' })
  const medios = useWatch({ control, name: 'medios' })
  const portada = useWatch({ control, name: 'portada' })
  const mediosDePortada = useMemo<Medio[]>(
    () => (portada ? [{ url: portada, tipo: 'imagen' }] : []),
    [portada],
  )
  const opciones = useWatch({ control, name: 'opciones' })
  const instagram = useWatch({ control, name: 'instagram' })
  const texto = useWatch({ control, name: 'texto' })
  const redTikTokId = useWatch({ control, name: 'redTikTokId' })
  const textoPropio = useWatch({ control, name: 'textoPropio' })
  const textoTikTok = useWatch({ control, name: 'textoTikTok' })
  const red = redes.data?.find((r) => r.id === redId)
  // Con las dos, `red` es la de Instagram y esta, la de TikTok.
  const segunda = redTikTokId ? redes.data?.find((r) => r.id === redTikTokId) : undefined
  const ambas = red !== undefined && segunda !== undefined
  const marcadas = [red, segunda].filter((r) => r !== undefined)
  const porEnviar = marcadas.filter((r) => !listas.includes(r.id))
  const redInstagram = porEnviar.find((r) => r.red === 'instagram')
  const redTikTok = porEnviar.find((r) => r.red === 'tiktok')
  const tipoTikTok = marcadas.some((r) => r.red === 'tiktok')
    ? tipoEn('tiktok', tipo, medios.length)
    : ''
  const tiposDeLaRed = ambas ? TIPOS_EN_AMBAS : red ? TIPOS_POR_RED[red.red] : []
  const pendiente = creando || editar.isPending
  const bloqueado = pendiente || subiendo
  // Una pieza que ya no es borrador ni programada (cambió mientras se editaba) no se puede guardar.
  const editable = !pieza || pieza.estado === 'borrador' || pieza.estado === 'programada'

  useEffect(() => onSucio?.(isDirty), [isDirty, onSucio])
  // Una sola red conectada: no hay nada que elegir.
  useEffect(() => {
    if (redes.data?.length === 1 && !getValues('redId')) setValue('redId', redes.data[0]!.id)
  }, [redes.data, getValues, setValue])

  const cambiarInstagram = (v: ValoresInstagram) => setValue('instagram', v, { shouldDirty: true })

  // Una pieza guardada (o copiada) como reel de prueba en una cuenta que ya no llega a los seguidores.
  const pruebaSinCupo =
    red?.red === 'instagram' && instagram.reelDePrueba !== '' && !admiteReelDePrueba(red.seguidores)
  useEffect(() => {
    if (!pruebaSinCupo) return
    setValue('instagram', { ...getValues('instagram'), reelDePrueba: '' })
  }, [pruebaSinCupo, getValues, setValue])

  const sacamosPrueba =
    tipo === 'reel' &&
    red !== undefined &&
    !admiteReelDePrueba(red.seguidores) &&
    (pruebaPerdida || inicial.instagram.reelDePrueba !== '')

  /** Muestra lo que falta; si es de «Más opciones», abre el apartado para que se vea. */
  const mostrarProblemas = (lista: string[], valores: ValoresPieza) => {
    setProblemas(lista)
    if (
      redInstagram &&
      contarActivas(valores.instagram) > 0 &&
      lista.some((p) => PROBLEMA_DE_OPCIONES.test(p))
    )
      setMasOpciones(true)
  }

  const mostrarAviso = () =>
    requestAnimationFrame(() => {
      avisoRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      avisoRef.current?.focus()
    })

  const alternarRed = (idRed: string) => {
    const tocada = redes.data?.find((r) => r.id === idRed)
    if (!tocada) return
    // Una cuenta por red: marcar otra de la misma red reemplaza a la anterior.
    const nuevas = marcadas.some((r) => r.id === idRed)
      ? marcadas.filter((r) => r.id !== idRed)
      : [...marcadas.filter((r) => r.red !== tocada.red), tocada]
    const ig = nuevas.find((r) => r.red === 'instagram')
    const tt = nuevas.find((r) => r.red === 'tiktok')
    const v = getValues()
    const con = { shouldDirty: true }
    // Si queda solo TikTok, sigue con su texto.
    if (v.textoPropio && !ig) setValue('texto', v.textoTikTok, con)
    if (!(ig && tt)) {
      setValue('textoPropio', false, con)
      setValue('textoTikTok', '', con)
    }
    setValue('redId', (ig ?? tt)?.id ?? '', con)
    setValue('redTikTokId', ig && tt ? tt.id : '', con)
    // Sin ninguna marcada no se toca lo cargado: se traduce cuando se marque otra.
    if (!nuevas.length) return

    const enTikTok = tt ? tipoEn('tiktok', v.tipo, v.medios.length) : ''
    // Una historia no existe en TikTok: se quita y no se adivina otro tipo.
    const nuevoTipo =
      tt && !enTikTok ? '' : tipoEn(ig ? 'instagram' : 'tiktok', v.tipo, v.medios.length)
    setValue('tipo', nuevoTipo, con)
    if (!admitePortada(nuevoTipo)) setValue('portada', '', con)
    // Desmarcar TikTok y volver a marcarlo no borra sus opciones.
    const antes = marcadas.length ? tipoTikTok : v.tipo
    if (enTikTok !== antes) setValue('opciones', opcionesIniciales(enTikTok), con)
    if (!ig || !nuevoTipo) cambiarInstagram(INSTAGRAM_INICIAL)
    else {
      if (v.instagram.reelDePrueba && !admiteReelDePrueba(ig.seguidores)) setPruebaPerdida(true)
      if (nuevoTipo !== v.tipo) cambiarInstagram(alCambiarTipo(v.instagram, nuevoTipo))
    }
  }

  const elegirTipo = (nuevo: TipoPieza) => {
    setValue('tipo', nuevo, { shouldDirty: true })
    if (!admitePortada(nuevo)) setValue('portada', '', { shouldDirty: true })
    if (nuevo !== tipo) cambiarInstagram(alCambiarTipo(getValues('instagram'), nuevo))
    // Las opciones de TikTok dependen de si es video o fotos: si cambia, se vuelven a pedir.
    const enTikTok = redTikTok ? tipoEn('tiktok', nuevo, medios.length) : ''
    if (enTikTok !== tipoTikTok)
      setValue('opciones', opcionesIniciales(enTikTok), { shouldDirty: true })
  }

  const personalizarTexto = (propio: boolean) => {
    // Arranca con lo ya escrito. Al volver al mismo texto, el de TikTok se guarda solo si era distinto:
    // si no, una copia vieja taparía lo que se escriba después.
    const { texto: comun, textoTikTok: deTikTok } = getValues()
    if (propio && !deTikTok) setValue('textoTikTok', comun, { shouldDirty: true })
    if (!propio && deTikTok === comun) setValue('textoTikTok', '', { shouldDirty: true })
    setValue('textoPropio', propio, { shouldDirty: true })
  }

  async function crearUna({ red: destino, cuerpo }: Envio): Promise<Programada> {
    const idDeEnvio = (idsEnvio.current[destino.id] ??= nuevoIdDePieza())
    try {
      return await crear.mutateAsync({ ...cuerpo, id: idDeEnvio })
    } catch (e) {
      if (tipoDeConflicto(e) !== 'id_en_uso') throw e
      // Otro comercio ya usa ese id (casi imposible con un uuid): se genera otro y se repite una vez.
      const otro = (idsEnvio.current[destino.id] = nuevoIdDePieza())
      return crear.mutateAsync({ ...cuerpo, id: otro })
    }
  }

  /** Un pedido por red, a la vez. Lo que sale bien no se deshace: si algo falla, queda solo eso por enviar. */
  async function mandar(envios: Envio[], accion: AccionDeEnvio) {
    if (enviando.current) return
    enviando.current = true
    setCreando(true)
    setErrorEnvio(null)
    try {
      const resultados = await Promise.allSettled(envios.map(crearUna))
      const creadas: Programada[] = []
      const fallas: { red: Red; problemas: string[]; error: string[] }[] = []
      resultados.forEach((r, i) => {
        const destino = envios[i]!.red
        if (r.status === 'fulfilled') {
          delete idsEnvio.current[destino.id]
          seguirPieza(r.value, accion)
          creadas.push(r.value)
          return
        }
        const e: unknown = r.reason
        if (e instanceof ApiError && e.status === 422)
          fallas.push({
            red: destino.red,
            problemas: e.problemas.length ? e.problemas : [e.message],
            error: [],
          })
        else
          fallas.push({
            red: destino.red,
            problemas: [],
            error: [
              mensajeDePublicar(
                e,
                'No pudimos guardar la publicación. Probá de nuevo: no se va a duplicar.',
              ),
            ],
          })
      })
      if (!fallas.length) return onGuardada(creadas, accion, ambas)
      setListas((xs) => [...xs, ...creadas.map((p) => p.redId)])
      // Con las dos marcadas, cada mensaje dice de qué red es (salvo que sea el mismo en las dos).
      const unir = (cual: 'problemas' | 'error') =>
        ambas && fallas.length === 1
          ? fallas[0]![cual].map((m) => `${NOMBRE_RED[fallas[0]!.red]}: ${m}`)
          : unirPorRed(fallas.map((f) => ({ red: f.red, mensajes: f[cual] })))
      mostrarProblemas(unir('problemas'), getValues())
      setErrorEnvio(unir('error').join(' ') || null)
      mostrarAviso()
    } finally {
      enviando.current = false
      setCreando(false)
    }
  }

  async function mandarEdicion(
    cambios: NonNullable<ReturnType<typeof armarCambios>['cambios']>,
    accion: AccionDeEdicion,
  ) {
    if (enviando.current || !pieza) return
    enviando.current = true
    setErrorEnvio(null)
    try {
      const nueva = await conReintentoSiProcesando(() =>
        editar.mutateAsync({ id: pieza.id, cambios }),
      )
      seguirPieza(nueva, accion)
      onGuardada([nueva], accion)
    } catch (e) {
      if (e instanceof ApiError && e.status === 422)
        mostrarProblemas(e.problemas.length ? e.problemas : [e.message], getValues())
      else if (tipoDeConflicto(e) === 'estado')
        // La pieza cambió mientras se editaba. Las mutaciones ya la volvieron a pedir; lo escrito se queda.
        setErrorEnvio(
          `${(e as ApiError).message}. Volvimos a leer la publicación; lo que escribiste sigue acá.`,
        )
      else
        setErrorEnvio(
          mensajeDePublicar(e, 'No pudimos guardar los cambios. Probá de nuevo en unos segundos.'),
        )
      mostrarAviso()
    } finally {
      enviando.current = false
    }
  }

  const enviarEdicion = (accion: AccionDeEdicion) =>
    handleSubmit(
      (valores) => {
        if (!pieza) return
        const r = armarCambios(valores, inicial, pieza, red?.red, accion, Date.now(), red)
        mostrarProblemas(r.problemas, valores)
        setErrorEnvio(null)
        if (!r.cambios) return mostrarAviso()
        if (r.sinCambios) {
          setErrorEnvio('No cambiaste nada.')
          return mostrarAviso()
        }
        const cambios = r.cambios
        if (accion === 'publicar_ahora')
          return setPorConfirmar({ ejecutar: () => void mandarEdicion(cambios, accion) })
        void mandarEdicion(cambios, accion)
      },
      () => setProblemas([]),
    )()

  const enviar = (accion: AccionDeEnvio) =>
    handleSubmit(
      (valores) => {
        const { envios, problemas: faltan } = armarCuerpos(valores, porEnviar, accion, Date.now())
        mostrarProblemas(faltan, valores)
        setErrorEnvio(null)
        if (!envios.length) return mostrarAviso()
        if (accion === 'publicar_ahora')
          return setPorConfirmar({ ejecutar: () => void mandar(envios, accion) })
        void mandar(envios, accion)
      },
      // Formato mal escrito en fecha u hora: el mensaje ya está en el campo.
      () => setProblemas([]),
    )()

  return (
    <form
      aria-label={edicion ? 'Editar publicación' : 'Nueva publicación'}
      onSubmit={(e) => e.preventDefault()}
      noValidate
      className="grid gap-6"
    >
      {copiaDe && !pieza && (
        <p className="m-0 rounded-lg border border-line bg-raised p-3 text-sm text-muted">
          Partimos de una publicación anterior: revisá todo antes de enviar. Elegí la fecha de nuevo
          {copiaDe.red === 'tiktok' && ' y las opciones de TikTok'}.
        </p>
      )}
      <SelectorRed
        valores={marcadas.map((r) => r.id)}
        onAlternar={alternarRed}
        disabled={bloqueado || edicion || listas.length > 0}
        listas={listas}
      />

      {red && (
        <div role="radiogroup" aria-labelledby={`${id}-tipo`} className="grid gap-2">
          <span id={`${id}-tipo`} className="text-sm font-bold">
            ¿Qué vas a publicar?
          </span>
          <div className="flex flex-wrap gap-2">
            {tiposDeLaRed.map((t) => (
              <Pastilla
                key={t}
                grupo={`${id}-tipo`}
                marcada={tipo === t}
                disabled={bloqueado}
                onElegir={() => elegirTipo(t)}
              >
                {ETIQUETA_TIPO[t]}
              </Pastilla>
            ))}
          </div>
        </div>
      )}

      {red && tipo && (
        <>
          <div className="grid gap-2">
            <span className="text-sm font-bold">Archivos</span>
            <SubidaMedios
              tipo={tipo}
              soloImagenes={ambas}
              valor={medios}
              onChange={(m) => {
                setValue('medios', m, { shouldDirty: true })
                const antes = getValues('instagram')
                const despues = sinArchivosQuitados(antes, m)
                if (despues !== antes) cambiarInstagram(despues)
              }}
              onOcupado={setSubiendoMedios}
              disabled={pendiente}
            />
            {(tipo === 'fotos' || (ambas && tipo === 'carrusel')) &&
              medios.some((m) => m.tipo === 'video') && (
                <p role="status" className="m-0 text-[13px] text-danger">
                  TikTok no mezcla fotos y videos. Quitá los videos
                  {ambas ? ' o desmarcá TikTok' : ''} para poder publicar.
                </p>
              )}
          </div>

          {admitePortada(tipo) ? (
            <div className="grid gap-2">
              <span className="text-sm font-bold">Portada (opcional)</span>
              <p className="m-0 text-[13px] text-muted">
                Una imagen para el calendario y para la red. Si no elegís una, la red usa un
                fotograma del video.
              </p>
              <SubidaMedios
                tipo="foto"
                etiqueta="Elegir portada"
                valor={mediosDePortada}
                onChange={(m) => setValue('portada', m[0]?.url ?? '', { shouldDirty: true })}
                onOcupado={setSubiendoPortada}
                disabled={pendiente}
              />
            </div>
          ) : (
            <p className="m-0 text-[13px] text-muted">
              La portada es la primera imagen: ordená los archivos para elegirla.
            </p>
          )}

          {edicion && red.red === 'tiktok' && (tipo === 'video' || tipo === 'fotos') && (
            <p className="m-0 text-xs text-muted">
              Las opciones de TikTok que ya guardaste se conservan. Tocá las de abajo solo si querés
              cambiarlas.
            </p>
          )}
          {redTikTok && (tipoTikTok === 'video' || tipoTikTok === 'fotos') && (
            <div
              role="group"
              aria-label="Opciones de TikTok"
              className={cn(ambas && 'grid gap-3 rounded-lg border border-line p-4')}
            >
              {ambas && <span className="text-sm font-bold">Opciones de TikTok</span>}
              <OpcionesTikTokForm
                tipo={tipoTikTok}
                redId={redTikTok.id}
                valor={opciones}
                onChange={(v) => setValue('opciones', v, { shouldDirty: true })}
              />
            </div>
          )}

          {tipo === 'historia' ? (
            <p className="m-0 rounded-lg border border-line bg-raised p-3 text-sm text-muted">
              Las historias no llevan texto.
            </p>
          ) : (
            <>
              {/* Si una red ya salió, queda solo el texto de la que falta. */}
              {!(textoPropio && !redInstagram) && (
                <CajaDeTexto
                  id={`${id}-texto`}
                  etiqueta={
                    ambas && (textoPropio || listas.length > 0)
                      ? `Texto para ${redInstagram ? 'Instagram' : 'TikTok'}`
                      : tipo === 'fotos'
                        ? 'Descripción'
                        : 'Texto'
                  }
                  largo={texto.length}
                  limite={limiteDeTexto(tipo)}
                  disabled={pendiente}
                  registro={register('texto')}
                />
              )}
              {ambas && listas.length === 0 && (
                <div
                  role="radiogroup"
                  aria-label="Texto de cada red"
                  className="flex flex-wrap gap-2"
                >
                  {[
                    { propio: false, nombre: 'Mismo texto en las dos' },
                    { propio: true, nombre: 'Personalizar cada una' },
                  ].map(({ propio, nombre }) => (
                    <Pastilla
                      key={nombre}
                      grupo={`${id}-texto-propio`}
                      marcada={textoPropio === propio}
                      disabled={pendiente}
                      onElegir={() => personalizarTexto(propio)}
                    >
                      {nombre}
                    </Pastilla>
                  ))}
                </div>
              )}
              {ambas && textoPropio && redTikTok && tipoTikTok && (
                <CajaDeTexto
                  id={`${id}-texto-tiktok`}
                  etiqueta="Texto para TikTok"
                  largo={textoTikTok.length}
                  limite={limiteDeTexto(tipoTikTok)}
                  disabled={pendiente}
                  registro={register('textoTikTok')}
                />
              )}
            </>
          )}

          <fieldset className="grid gap-2 border-0 p-0">
            <legend className="mb-2 text-sm font-bold">Cuándo</legend>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <label htmlFor={`${id}-fecha`} className="text-xs font-semibold text-muted">
                  Fecha
                </label>
                <input
                  id={`${id}-fecha`}
                  type="date"
                  min={hoy}
                  disabled={pendiente}
                  aria-invalid={Boolean(errors.fecha)}
                  aria-describedby={errors.fecha ? `${id}-error-fecha` : undefined}
                  className={CAMPO}
                  {...register('fecha')}
                />
                {errors.fecha && (
                  <span id={`${id}-error-fecha`} className="text-xs text-danger">
                    {errors.fecha.message}
                  </span>
                )}
              </div>
              <div className="grid gap-1.5">
                <label htmlFor={`${id}-hora`} className="text-xs font-semibold text-muted">
                  Hora
                </label>
                <input
                  id={`${id}-hora`}
                  type="time"
                  disabled={pendiente}
                  aria-invalid={Boolean(errors.hora)}
                  aria-describedby={errors.hora ? `${id}-error-hora` : undefined}
                  className={CAMPO}
                  {...register('hora')}
                />
                {errors.hora && (
                  <span id={`${id}-error-hora`} className="text-xs text-danger">
                    {errors.hora.message}
                  </span>
                )}
              </div>
            </div>
            <p className="m-0 text-xs text-muted">
              Hora de Buenos Aires. Para programar tiene que ser dentro de 5 minutos o más, y hasta
              180 días. «Publicar ahora» ignora la fecha.
            </p>
          </fieldset>

          {redInstagram && admiteOpcionesInstagram(tipo) && (
            <div className="grid gap-2">
              {sacamosPrueba && (
                <p
                  role="status"
                  className="m-0 rounded-lg border border-line bg-raised p-3 text-sm text-muted"
                >
                  {redInstagram.seguidores == null
                    ? 'Sacamos el reel de prueba: Instagram pide 200 seguidores y todavía no tenemos el dato de esta cuenta.'
                    : 'Sacamos el reel de prueba: Instagram pide 200 seguidores.'}
                </p>
              )}
              <OpcionesInstagramForm
                tipo={tipo}
                medios={medios}
                seguidores={redInstagram.seguidores}
                valor={instagram}
                onChange={cambiarInstagram}
                abierto={masOpciones}
                onAbierto={setMasOpciones}
                disabled={pendiente}
                claseCampo={CAMPO}
              />
            </div>
          )}
        </>
      )}

      <div
        ref={avisoRef}
        tabIndex={-1}
        aria-live="polite"
        className="grid gap-2 outline-none empty:hidden"
      >
        {listas.length > 0 && porEnviar.length > 0 && (
          <p className="m-0 rounded-lg border border-line bg-raised p-3 text-sm">
            {marcadas
              .filter((r) => listas.includes(r.id))
              .map((r) => NOMBRE_RED[r.red])
              .join(' y ')}{' '}
            ya está lista y no se vuelve a enviar. Falta{' '}
            {porEnviar.map((r) => NOMBRE_RED[r.red]).join(' y ')}: al reintentar se manda solo esa.
            Si preferís dejarlo así, cerrá el panel: lo que ya está listo no se pierde.
          </p>
        )}
        {problemas.length > 0 && (
          <div role="alert" className="rounded-lg border border-danger/50 bg-raised p-3 text-sm">
            <p className="m-0 font-bold">Revisá esto antes de seguir:</p>
            <ul className="m-0 mt-1.5 list-disc pl-5">
              {problemas.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}
        {errorEnvio && (
          <p role="alert" className="m-0 rounded-lg border border-danger/50 bg-raised p-3 text-sm">
            {errorEnvio}
          </p>
        )}
      </div>

      <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-col gap-2 border-t border-hairline bg-surface px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] min-[430px]:flex-row min-[430px]:flex-wrap">
        {!edicion ? (
          <>
            <Boton
              variante="primario"
              disabled={bloqueado}
              onClick={() => void enviar('programar')}
              className="min-[430px]:flex-1"
            >
              <CalendarClock className="size-4" aria-hidden="true" />
              {pendiente ? 'Guardando…' : 'Programar'}
            </Boton>
            <Boton disabled={bloqueado} onClick={() => void enviar('borrador')}>
              <Save className="size-4" aria-hidden="true" />
              Guardar borrador
            </Boton>
            <Boton disabled={bloqueado} onClick={() => void enviar('publicar_ahora')}>
              <Send className="size-4" aria-hidden="true" />
              Publicar ahora
            </Boton>
          </>
        ) : !editable ? (
          <p className="m-0 w-full text-sm text-muted" role="status">
            Esta publicación ya no se puede editar: está «{pieza.estado}». Lo que escribiste queda
            acá.
          </p>
        ) : (
          <>
            <Boton
              variante="primario"
              disabled={bloqueado}
              onClick={() => void enviarEdicion('guardar')}
              className="min-[430px]:flex-1"
            >
              <Save className="size-4" aria-hidden="true" />
              {pendiente ? 'Guardando…' : 'Guardar cambios'}
            </Boton>
            {pieza.estado === 'borrador' && (
              <>
                <Boton disabled={bloqueado} onClick={() => void enviarEdicion('programar')}>
                  <CalendarClock className="size-4" aria-hidden="true" />
                  Programar
                </Boton>
                <Boton disabled={bloqueado} onClick={() => void enviarEdicion('publicar_ahora')}>
                  <Send className="size-4" aria-hidden="true" />
                  Publicar ahora
                </Boton>
              </>
            )}
          </>
        )}
        {subiendo && (
          <p className="m-0 w-full text-xs text-muted" role="status">
            Esperá a que terminen de subirse los archivos: los videos pesados pueden tardar unos
            minutos.
          </p>
        )}
      </div>

      {porConfirmar && red && (
        <ConfirmarDialogo
          titulo="¿Publicar ahora?"
          confirmar="Publicar ahora"
          deshabilitado={pendiente}
          onCancelar={() => setPorConfirmar(null)}
          onConfirmar={() => {
            const { ejecutar } = porConfirmar
            setPorConfirmar(null)
            ejecutar()
          }}
        >
          Se publica en {porEnviar.map((r) => `${NOMBRE_RED[r.red]} (@${r.username})`).join(' y ')}{' '}
          en este momento y no se puede deshacer.
          {redTikTok && tipoTikTok === 'video' && ' El video de TikTok queda público.'}
        </ConfirmarDialogo>
      )}
    </form>
  )
}
