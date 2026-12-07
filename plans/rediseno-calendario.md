# Plan: rediseño del calendario (barra, leyenda, panel «Tu mes»)

**Estado:** aprobado el 06/12/2026 (decisión 0011 en `social-engine/decisiones/`; tareas «Frontend · Rediseño del calendario 1 a 5» en el tablero).
**Referencia visual:** `prototipos/calendario-v2.html` (se abre directo en el navegador, datos de ejemplo). Manda el prototipo en lo visual y este plan en el comportamiento.
**Rama:** `feature/rediseno-calendario`, rebasada sobre `origin/develop` antes de empezar (hoy sale de `feature/marca-del-comercio`, que ya está en `develop`). Un PR por fase contra `develop`.

## Problema

Arriba de la grilla se apilan 9 controles del mismo peso (CTA, ‹, Hoy, ›, 3 filtros que parecen botones), la franja de métricas (`Resumen`), la tarjeta de Fidel (`TarjetaFidel`) y los borradores sin fecha (`SinFecha`). El calendario queda bajo el pliegue: en 1920×1080 la última semana no entra. Para un CM la pantalla no responde rápido lo que busca: qué falló, qué sale pronto, qué días están vacíos.

## Objetivo

1. El mes entero visible sin scroll en escritorio.
2. Una sola barra con jerarquía: dónde estoy (navegación) / qué hago (vista y CTA).
3. Todo lo que no es grilla pasa a un panel «Tu mes» a la derecha, ordenado por urgencia.
4. Sin cambios de backend: se usa solo lo que ya trae `GET /api/calendario`, `GET /api/programadas` y `resumen`.

## Diseño (resumen del prototipo)

**Barra** (`BarraMes`, reescrita):
- Izquierda: `‹ ›` + «Diciembre 2026» (año en gris) + «Hoy» (deshabilitado si ya estás en hoy).
- Derecha: selector «Mes | Semana» + «Nueva publicación» (primario, siempre en la misma esquina).

**Leyenda = filtros** (componente nuevo `Leyenda`, reemplaza el riel de filtros de `BarraMes`):
- Pastillas livianas con la muestra del color de cada tipo y su conteo: «Publicadas», «Programadas», «Ideas de Fidel». Apagada: opacidad baja y muestra hueca. Mismo `aria-pressed` y mismo parámetro `ocultar` de hoy.
- A la derecha, «Hora de Buenos Aires».

**Grilla** (`Grilla`):
- Ocupa el alto disponible (filas `1fr`, mínimo ~96 px). La cantidad de chips por celda se calcula con el alto real de la fila (`ResizeObserver`), con «+N más» siempre visible.
- Lo que falló o «no se publicó» va primero en la celda.
- Día futuro vacío: al pasar el mouse, «Sin publicar» + botón «+» → «Nueva publicación» con ese día (mismo destino que hoy «Programar acá»).
- Días pasados con fondo un poco más hundido; hoy con número en acento y la celda apenas teñida.
- Al cambiar los chips, actualizar las muestras de `Leyenda` para que sigan coincidiendo (hoy copian el borde de cada chip actual).
- Chips: publicada (portada + rendimiento ↑/↓), programada (borde acento, reloj junto a la hora; el texto de estado solo cuando falla), idea (borde punteado con el degradé de Fidel). El ícono de red se oculta por debajo de 1480 px (sigue en `aria-label` y en el detalle).

**Panel «Tu mes»** (componente nuevo `PanelMes`, ≥1080 px a la derecha, 300–340 px):
1. **Necesita atención** (solo si hay): piezas `fallida`/«No se publicó» del mes con «Revisar» → abre el detalle.
2. **Ritmo del mes**: total planificado (publicadas + programadas), barra apilada publicadas/programadas/ideas, y una fila por semana del mes con su cantidad. Sin meta: solo cantidades (decisión 1).
3. **Próximas**: las 3 programadas siguientes desde hoy (red, día y hora, estado). «Ver semana» cambia a la vista Semana.
4. **Fidel te sugiere N ideas**: las 2 primeras ideas con «Ver» (abre el detalle) + «Ver todas en el calendario» (deja solo ideas en la leyenda) + «Hablar con Fidel» (lo de `TarjetaFidel` hoy). Reemplaza a `TarjetaFidel`.
5. **Borradores sin fecha**: lista (reemplaza a `SinFecha`), cada uno abre su detalle. Arrastrar a un día: ver Fase 4.
6. **Rendimiento** (plegado por defecto, estado en `localStorage`): mejor publicación del mes, mediana de alcance, mejor horario. Reemplaza a `Resumen`.

Al abrir una pieza (`?item=`) o «Nueva publicación» (`?nueva`), en ≥1440 px el panel de detalle **ocupa el lugar del panel «Tu mes»** (no se suman dos columnas). En <1440 px el detalle sigue siendo modal como hoy.

**Vista Semana** (`?vista=semana`): 7 columnas de la semana del día elegido (o de hoy) con tarjetas de portada grande y «+ Programar» en los días desde hoy.

**Entre 760 y 1080 px:** el panel pasa abajo de la grilla, en tarjetas de dos columnas. **Móvil (<760 px):** grilla de puntos + agenda del día (como hoy), «Nueva publicación» a lo ancho, leyenda con scroll horizontal, «Tu mes» al final. Fidel sigue con su botón flotante.

## Fases

### Fase 1 · Barra y leyenda
- Reescribir `BarraMes` (navegación a la izquierda, vista + CTA a la derecha) y extraer `Leyenda`.
- El selector «Mes | Semana» se dibuja pero queda oculto hasta la Fase 5.
- Tests: navegación de meses, «Hoy», filtros (los de `CalendarioView.test.tsx` se adaptan a los nuevos nombres accesibles si cambian; no se borran casos).
- **Hecho cuando:** la barra entra en una fila desde 1080 px y la leyenda filtra igual que antes.

### Fase 2 · Panel «Tu mes» y layout de tres columnas
- `PanelMes` con los bloques 1 a 6 (sin arrastre). Sale `Resumen`, `TarjetaFidel` y `SinFecha` de arriba de la grilla (se reutiliza su lógica).
- `Layout`/`CalendarioView`: columna derecha. Coordinación con `DetallePanel` en ≥1440 px: el detalle reemplaza a «Tu mes» en vez de reservar `pr-[464px]`.
- Responsive 760–1080 y móvil.
- Tests de cada bloque: aparece/no aparece según datos, «Revisar» abre `?item=`, «Ver todas» deja solo ideas, rendimiento plegado.
- **Hecho cuando:** en 1920×1080 y 1440×900 se ve el mes entero sin scroll con el panel al lado.

### Fase 3 · Grilla a todo el alto
- Filas `1fr`, chips según alto (`ResizeObserver`), fallos primero, hueco «Sin publicar» + «+» en días futuros, días pasados hundidos, chips compactos.
- Tests: «+N más» cuenta bien con distintos altos (simulado), el «+» abre `?nueva&dia=`, un fallo nunca queda escondido detrás de «+N más».

### Fase 4 · Arrastrar borradores a un día
- Arrastrar un borrador del panel a un día desde hoy abre el **compositor** de ese borrador con la fecha puesta (no programa solo: la hora y la confirmación las elige el usuario). (decisión 2).
- Alternativa con teclado y en táctil: botón «Elegir día» en el borrador (mismo resultado).
- Tests: soltar en un día pasado no hace nada; soltar en un día futuro abre el compositor con `dia`.

### Fase 5 · Vista Semana
- Parámetro `vista` en `CalendarioSearch` (`mes` por defecto). Columnas con tarjetas grandes y «+ Programar». Se muestra el selector de la Fase 1.
- Tests: cambiar de vista, la semana sigue al día elegido, ‹ › mueven por semana en esta vista.

## Fuera de alcance
- Meta de ritmo (configurable o calculada).
- «Usar idea» que convierta una idea en programada: hoy no existe la acción (el compositor solo copia de una programada con `copiar`). Queda para otra tarea.
- Cambios de backend o de contrato.
- Rediseño del detalle, del compositor o de Fidel.

## Riesgos
- **`DetallePanel` y `PanelLateral`** asumen que en ≥1440 px conviven con la grilla reservando 464 px: cambiar eso toca foco, Escape y animaciones. Se prueba a mano en 1440 y 1920.
- **Alto de la grilla:** depende de la cabecera, la barra y `AvisoPrimerSync`. Si el aviso está visible, la grilla se achica (aceptable) o se mueve al panel (a decidir en la Fase 2 con capturas).
- **Tests existentes** buscan textos de `Resumen`, `TarjetaFidel` y `SinFecha`: se mueven al panel, así que se ajustan los selectores, no el comportamiento.

## Decisiones (tomadas al aprobar, 06/12)
1. **Meta de ritmo:** no hay meta en el MVP; se muestran las cantidades por semana sin marcar semanas flojas.
2. **Soltar un borrador en un día:** abre el compositor con esa fecha puesta.
3. **Orden:** 1 → 2 → 3 → 4 → 5.

## Preguntas que se resolvieron
1. **Meta de ritmo.** El backend no la tiene. Propuesta: en el MVP no hay meta; se muestran las cantidades por semana sin marcar en rojo. Alternativa: calcularla con el historial (promedio semanal de las últimas publicaciones), que hoy el front no tiene. ¿Va la propuesta?
2. **Soltar un borrador en un día.** Propuesta: abre el compositor con la fecha puesta (más seguro). Alternativa: lo deja como borrador con fecha a las 20 h sin preguntar. ¿Cuál?
3. **Orden de las fases.** ¿Te sirve 1 → 2 → 3 → 4 → 5, o preferís adelantar la Vista Semana?

## Verificación por fase
- `VITE_API_URL= VITE_PUBLICACION_HABILITADA= npm test`, `npm run lint`, `npm run format:check`, `npm run build`.
- Capturas en 1920×1080, 1440×900, 1024×768 y 390×844, en claro y oscuro, adjuntas en el PR.
- Revisión de teclado: Tab por barra, leyenda, celdas y panel; Escape cierra el detalle.

## Desviaciones durante la construcción (06/12/2026)
- **«Tu mes» debajo de la grilla bajo ~1060 px de ancho de sección.** Con la barra de Fidel abierta a 1440 px la sección no llega, así que el panel pasa abajo (modo apilado); con Fidel plegada o desde ~1600 px va a la derecha.
- **La agenda del día vive dentro de «Tu mes»** cuando el panel está a la derecha; con el panel abajo, debajo de la grilla como siempre.
- **«Ver idea» en lugar de «Usar idea»** (alcance: «Usar idea» quedó fuera del plan).
- **Vista Semana**: solo con grilla de escritorio (si no, se ignora `vista`); una semana que cruza de mes pide los dos meses; también acepta soltar borradores sin fecha.
- **«Próximas»** mira solo las programadas del mes que se ve; el texto vacío lo aclara («…desde hoy en diciembre»).
- Pendiente conocido (nits de la revisión): el `<input type="date">` de «Elegir día» navega en el primer `onChange` válido; el orden `dd`/`dt` en «Rendimiento»; el segundo mes de una semana que cruza no tiene estado de carga/error propio; con el detalle abierto a ≥1440 px la agenda del día desaparece junto con el panel.
