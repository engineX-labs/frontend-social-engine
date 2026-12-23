import { getRouteApi } from '@tanstack/react-router'
import { motion, type PanInfo } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useCalendario } from '@/api/calendario'
import { esErrorDeAcceso, mensajeDeApi } from '@/api/errores'
import { useBorradoresSinFecha, usePublicacionDisponible } from '@/api/publicacion'
import { EstadoError } from '@/components/estados'
import type { CalendarioSearch } from '@/app/search'
import { conRendimiento } from '@/domain/metrics'
import { claveDia, claveMes, desplazarMes, diasDeGrilla } from '@/lib/fecha'
import { AvisoPrimerSync } from '@/features/registro/AvisoPrimerSync'
import { Agenda } from './Agenda'
import { agruparPorDia, programadasDelCalendario, type ItemCalendario, type Tipo } from './agrupar'
import { BarraMes } from './BarraMes'
import { desplazarSemana, diasDeSemana, mesesDeSemana, tituloDeSemana } from './semana'
import { useMoverProgramada } from './useMoverProgramada'
import { VistaSemana } from './VistaSemana'
import { FilasEsqueleto, VistaSemanaFilas } from './VistaSemanaFilas'
import { Leyenda } from './Leyenda'
import { Grilla, GrillaEsqueleto, type Rendimientos } from './Grilla'
import { PanelMes, PanelMesEsqueleto } from './PanelMes'
import { useSeguimientoDePublicacion } from '@/features/publicar/useSeguimientoDePublicacion'
import { useAncho } from '@/lib/useAncho'
import { useEsEscritorio, useMedia } from '@/lib/useMedia'
import { cn } from '@/lib/utils'

const ruta = getRouteApi('/')
const SIN_OCULTAR: readonly Tipo[] = []
/** Desde este ancho de la columna del calendario la grilla muestra chips; por debajo, puntos y agenda. */
const ANCHO_GRILLA = 720
/** Desde este ancho de todo el calendario «Tu mes» va a la derecha de la grilla; por debajo, abajo. */
const ANCHO_LATERAL = 1060

/** Calendario mensual. Todo el estado (mes, día, ítem abierto, filtros) vive en la URL. */
export function CalendarioView() {
  const search = ruta.useSearch()
  const navigate = ruta.useNavigate()
  // La grilla con chips necesita ancho: depende del espacio que deja la barra de Fidel y «Tu mes»,
  // no solo de la pantalla.
  const seccion = useRef<HTMLElement>(null)
  const columna = useRef<HTMLDivElement>(null)
  const anchoSeccion = useAncho(seccion)
  const anchoColumna = useAncho(columna)
  const lateral =
    useMedia('(min-width: 1080px)') && (anchoSeccion === null || anchoSeccion >= ANCHO_LATERAL)
  const escritorio =
    useEsEscritorio() && (lateral || anchoColumna === null || anchoColumna >= ANCHO_GRILLA)
  // En ≥1440px el detalle de una pieza (o «Nueva publicación») ocupa el lugar de «Tu mes».
  const detalleAbierto = Boolean(search.item || search.nueva)
  const muyAncho = useMedia('(min-width: 1440px)', false)
  const ocultarPanel = lateral && detalleAbierto && muyAncho

  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => {
      const n = new Date()
      setAhora((prev) => (claveDia(prev) === claveDia(n) ? prev : n))
    }, 60_000)
    return () => clearInterval(t)
  }, [])
  const hoy = claveDia(ahora)
  // Vista Semana: siete columnas con la grilla de escritorio; en pantallas angostas, una fila por día.
  const enSemana = search.vista === 'semana'
  const mesElegido = search.mes ?? claveMes(ahora)
  const diaSemana = search.dia ?? (hoy.startsWith(mesElegido) ? hoy : `${mesElegido}-01`)
  // En la semana el mes es el del día elegido; si la semana cruza de mes, se pide también el otro.
  const mes = enSemana ? diaSemana.slice(0, 7) : mesElegido
  const diasSemana = useMemo(() => diasDeSemana(diaSemana), [diaSemana])
  const otroMes = (enSemana && mesesDeSemana(diasSemana).find((m) => m !== mes)) || mes
  const ocultar = search.ocultar ?? SIN_OCULTAR
  const { data, error, isPending, isError, refetch } = useCalendario(mes)
  const { data: dataOtroMes, isError: errorOtroMes } = useCalendario(otroMes)
  // Publicar y programar: con la bandera apagada (o el backend en 404) el calendario es el de siempre,
  // sin pedir `/api/redes` ni `/api/programadas` y sin mirar `programadas` aunque llegue.
  const { disponible: conPublicar } = usePublicacionDisponible()
  const borradoresQ = useBorradoresSinFecha(conPublicar)

  const ir = (cambio: Partial<CalendarioSearch>) =>
    void navigate({
      // Abrir otra pieza nunca arrastra el día al que se había llevado un borrador.
      search: (prev) => ({
        ...prev,
        ...('item' in cambio && !('programarEn' in cambio) ? { programarEn: undefined } : {}),
        ...cambio,
      }),
    })
  // Refresca mientras haya piezas por resolverse y avisa cuando una se publicó o falló.
  useSeguimientoDePublicacion({
    datos: data,
    abrir: (p) =>
      ir({ item: p.id, ...(p.fecha ? { mes: claveMes(p.fecha), dia: claveDia(p.fecha) } : {}) }),
  })

  const vista = useMemo(
    () => (data ? { ...data, programadas: conPublicar ? (data.programadas ?? []) : [] } : null),
    [data, conPublicar],
  )
  const porDia = useMemo(() => (vista ? agruparPorDia(vista, ocultar) : null), [vista, ocultar])
  const porDiaSemana = useMemo(() => {
    if (!enSemana || !vista) return null
    const todo = new Map(agruparPorDia(vista, ocultar))
    if (otroMes !== mes && dataOtroMes) {
      const otra = {
        ...dataOtroMes,
        programadas: conPublicar ? (dataOtroMes.programadas ?? []) : [],
      }
      for (const [dia, lista] of agruparPorDia(otra, ocultar)) todo.set(dia, lista)
    }
    return todo
  }, [enSemana, vista, ocultar, otroMes, mes, dataOtroMes, conPublicar])
  const sinFiltros = useMemo(() => (vista ? agruparPorDia(vista, SIN_OCULTAR) : null), [vista])
  const cantidadProgramadas = vista ? programadasDelCalendario(vista).length : 0
  // Cada publicada se compara con la mediana de su propio mes, también en una semana que cruza.
  const rendimientos = useMemo<Rendimientos>(
    () =>
      new Map(
        [data, otroMes === mes ? undefined : dataOtroMes].flatMap((d) =>
          d?.resumen
            ? conRendimiento(d.publicadas, d.resumen).map(
                (p) => [p.id, { razon: p.razon, clase: p.clase }] as const,
              )
            : [],
        ),
      ),
    [data, dataOtroMes, otroMes, mes],
  )

  // Dirección del último cambio de mes: la grilla nueva entra desde ese lado.
  const [mesPrevio, setMesPrevio] = useState(mes)
  const [direccion, setDireccion] = useState(0)
  if (mesPrevio !== mes) {
    setDireccion(mes > mesPrevio ? 1 : -1)
    setMesPrevio(mes)
  }
  const lunes = diasSemana[0]!
  // Lo mismo con la semana; al entrar desde el mes no hay dirección.
  const semanaVisible = enSemana ? lunes : null
  const [semanaPrevia, setSemanaPrevia] = useState(semanaVisible)
  const [direccionSemana, setDireccionSemana] = useState(0)
  if (semanaPrevia !== semanaVisible) {
    setDireccionSemana(semanaPrevia && semanaVisible ? (semanaVisible > semanaPrevia ? 1 : -1) : 0)
    setSemanaPrevia(semanaVisible)
  }

  const diaExplicito =
    search.dia?.startsWith(mes) && diasDeGrilla(mes).includes(search.dia) ? search.dia : null
  const primerConItems = [...(sinFiltros?.keys() ?? [])].sort()[0]
  const diaAgenda = diaExplicito ?? (hoy.startsWith(mes) ? hoy : (primerConItems ?? `${mes}-01`))
  // En escritorio la agenda aparece al elegir un día; en móvil siempre hay un día elegido.
  const mostrarAgenda = enSemana ? false : escritorio ? diaExplicito !== null : true

  // Con «Tu mes» al costado, la agenda del día elegido va arriba de ese panel; si no, debajo de la grilla.
  const agendaEnPanel = lateral && escritorio
  const programarBorrador = (id: string, dia: string) => {
    if (dia < hoy) return
    ir({ item: id, programarEn: dia, mes: claveMes(dia), dia })
  }
  const { mover, moviendo } = useMoverProgramada()
  const moverProgramada = (id: string, dia: string) => {
    if (dia < hoy) return
    const pieza = [data, dataOtroMes]
      .flatMap((d) => (d ? programadasDelCalendario(d) : []))
      .find((p) => p.id === id)
    if (pieza) mover(pieza, dia)
  }
  const alternar = (tipo: Tipo) => {
    const sig = ocultar.includes(tipo) ? ocultar.filter((t) => t !== tipo) : [...ocultar, tipo]
    ir({ ocultar: sig.length ? sig : undefined })
  }
  const abrir = (it: ItemCalendario) => ir({ item: it.id, dia: claveDia(it.fecha) })
  const elegirDia = (dia: string) =>
    ir({ dia: escritorio && dia === diaExplicito ? undefined : dia })
  const cambiarMes = (m: string) => ir({ mes: m, dia: undefined, item: undefined })
  const irASemana = (dia: string) =>
    ir({ vista: 'semana', dia, mes: dia.slice(0, 7), item: undefined })
  const pasarSemana = (delta: -1 | 1) => irASemana(desplazarSemana(diaSemana, delta))

  // Móvil: deslizar a los lados cambia de mes (los botones siguen siendo la vía con teclado).
  // Si hubo arrastre, el click que suelta el dedo sobre un día no lo elige.
  const arrastrando = useRef(false)
  const alSoltar = (_: unknown, info: PanInfo) => {
    const { offset, velocity } = info
    if (Math.abs(offset.x) < Math.abs(offset.y)) return
    if (offset.x < -60 || velocity.x < -500) cambiarMes(desplazarMes(mes, 1))
    else if (offset.x > 60 || velocity.x > 500) cambiarMes(desplazarMes(mes, -1))
  }

  const hayDatos = data && vista && porDia && sinFiltros
  const agenda =
    hayDatos && mostrarAgenda ? (
      <Agenda
        dia={diaAgenda}
        hoy={hoy}
        items={porDia.get(diaAgenda) ?? []}
        rendimientos={rendimientos}
        conRed={conPublicar}
        enPanel={agendaEnPanel}
        ocultas={(sinFiltros.get(diaAgenda)?.length ?? 0) - (porDia.get(diaAgenda)?.length ?? 0)}
        onItem={(it) => ir({ item: it.id })}
        onProgramar={conPublicar ? () => ir({ nueva: true, dia: diaAgenda }) : undefined}
      />
    ) : null
  const panel = hayDatos ? (
    <PanelMes
      datos={vista}
      mes={mes}
      hoy={hoy}
      lateral={lateral}
      conPublicar={conPublicar}
      borradores={conPublicar && !ocultar.includes('programada') ? (borradoresQ.data ?? []) : null}
      borradoresError={borradoresQ.isError}
      onReintentarBorradores={() => void borradoresQ.refetch()}
      onItem={(id) => ir({ item: id })}
      onSoloIdeas={() => ir({ ocultar: ['publicada', 'programada'] })}
      onVerSemana={() => irASemana(hoy)}
      onNueva={conPublicar ? () => ir({ nueva: true }) : undefined}
      onElegirDia={programarBorrador}
      agenda={agendaEnPanel && diaExplicito !== null ? agenda : undefined}
    />
  ) : isPending ? (
    <PanelMesEsqueleto />
  ) : null

  return (
    <section
      ref={seccion}
      aria-label="Calendario"
      className={cn(
        'flex gap-5',
        lateral ? 'h-[calc(100dvh-var(--alto-cabecera)-4.25rem)] min-h-[34rem]' : 'flex-col gap-4',
      )}
    >
      <div
        ref={columna}
        className={cn(
          '@container flex min-w-0 flex-1 flex-col',
          lateral ? 'gap-3 overflow-y-auto' : 'gap-4',
        )}
      >
        <h1 className="sr-only">Calendario</h1>
        <BarraMes
          mes={mes}
          onMes={cambiarMes}
          onHoy={() => ir({ mes: undefined, dia: hoy, item: undefined })}
          onNueva={conPublicar ? () => ir({ nueva: true }) : undefined}
          vista={enSemana ? 'semana' : 'mes'}
          onVista={(v) =>
            v === 'semana'
              ? irASemana(diaSemana)
              : // Se vuelve al mes del día elegido, que pudo cambiar en una semana que cruza de mes.
                ir({ vista: undefined, ...(search.dia ? { mes } : {}) })
          }
          angosta={!escritorio}
          semana={
            enSemana
              ? { titulo: tituloDeSemana(diasSemana, !escritorio), onPaso: pasarSemana }
              : undefined
          }
        />
        <Leyenda
          ocultar={ocultar}
          cuentas={
            data
              ? {
                  publicada: data.publicadas.length + (data.historias?.length ?? 0),
                  idea: data.ideas.length,
                  programada: cantidadProgramadas,
                }
              : null
          }
          conProgramadas={conPublicar}
          onFiltro={alternar}
        />
        <AvisoPrimerSync />
        {isPending && (
          <div role="status" aria-label="Cargando el mes" className="flex flex-col gap-4">
            {enSemana && !escritorio ? (
              <FilasEsqueleto />
            ) : (
              <GrillaEsqueleto escritorio={escritorio} />
            )}
          </div>
        )}
        {isError && (
          <EstadoError
            mensaje={mensajeDeApi(error, 'No pudimos cargar el calendario.')}
            onReintentar={esErrorDeAcceso(error) ? undefined : () => void refetch()}
          />
        )}
        {hayDatos && (
          <>
            {/* En las filas cada día ya dice si está vacío, y la semana puede traer días de otro mes. */}
            {!(enSemana && !escritorio) &&
              data.publicadas.length +
                (data.historias?.length ?? 0) +
                data.ideas.length +
                cantidadProgramadas ===
                0 && (
                <p className="rounded-xl bg-inset/60 px-4 py-3 text-sm text-muted">
                  {conPublicar
                    ? 'Este mes todavía no tiene publicaciones, piezas programadas ni ideas.'
                    : 'Este mes todavía no tiene publicaciones ni ideas.'}
                </p>
              )}
            {enSemana && porDiaSemana && !escritorio ? (
              <VistaSemanaFilas
                key={lunes}
                dias={diasSemana}
                hoy={hoy}
                porDia={porDiaSemana}
                rendimientos={rendimientos}
                direccion={direccionSemana}
                conFiltros={ocultar.length > 0}
                sinDatos={
                  otroMes !== mes && !dataOtroMes
                    ? { mes: otroMes, error: errorOtroMes }
                    : undefined
                }
                onItem={abrir}
                onProgramar={conPublicar ? (dia) => ir({ nueva: true, dia }) : undefined}
                onPaso={pasarSemana}
              />
            ) : enSemana && porDiaSemana ? (
              <VistaSemana
                dias={diasSemana}
                hoy={hoy}
                porDia={porDiaSemana}
                onItem={abrir}
                onProgramar={conPublicar ? (dia) => ir({ nueva: true, dia }) : undefined}
                onSoltar={conPublicar ? programarBorrador : undefined}
                onMover={conPublicar ? moverProgramada : undefined}
                moviendo={moviendo}
                abierta={search.item}
              />
            ) : (
              <motion.div
                key={mes}
                initial={{ opacity: 0, x: direccion * 28 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                drag={escritorio ? false : 'x'}
                dragDirectionLock
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                dragSnapToOrigin
                onDragStart={() => {
                  arrastrando.current = true
                }}
                onDragEnd={alSoltar}
                onPointerDownCapture={() => {
                  arrastrando.current = false
                }}
                onClickCapture={(e) => {
                  if (!arrastrando.current) return
                  e.stopPropagation()
                  e.preventDefault()
                }}
                className={cn('touch-pan-y', lateral && escritorio && 'flex flex-1 flex-col')}
              >
                <Grilla
                  mes={mes}
                  hoy={hoy}
                  seleccionado={mostrarAgenda ? diaAgenda : null}
                  porDia={porDia}
                  rendimientos={rendimientos}
                  escritorio={escritorio}
                  llena={lateral}
                  onProgramar={conPublicar ? (dia) => ir({ nueva: true, dia }) : undefined}
                  onSoltar={conPublicar ? programarBorrador : undefined}
                  onMover={conPublicar ? moverProgramada : undefined}
                  moviendo={moviendo}
                  abierta={search.item}
                  onDia={elegirDia}
                  onMas={(dia) => ir({ dia })}
                  onItem={abrir}
                />
              </motion.div>
            )}
            {!agendaEnPanel && agenda}
          </>
        )}
        {!lateral && panel}
      </div>
      {lateral && !ocultarPanel && (
        <div className="w-80 shrink-0 overflow-y-auto overscroll-contain pb-2 [scrollbar-gutter:stable]">
          {panel}
        </div>
      )}
    </section>
  )
}
