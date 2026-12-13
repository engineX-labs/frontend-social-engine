# Panel «Tu mes» se sale del ancho en mobile

Estado: **aprobado** (13/12/2026)

## Problema

En el celular, el calendario entra bien en pantalla, pero el panel de abajo (Ritmo del mes, Próximas,
ideas de Fidel, Rendimiento) es **más ancho que la pantalla**: las tarjetas se cortan a la derecha
(la barra de ritmo, la 4.ª y 5.ª semana, los títulos de las ideas, el segundo recuadro de Rendimiento
«Mejor horario») y la página hace scroll horizontal. Por eso, al des-zoomear, el panel se veía más
grande que el calendario: en realidad estaba más ancho.

Capturas del 13/12/2026 (una normal, una des-zoomeada).

## Causa (probable, por lectura de código)

`src/features/calendario/PanelMes.tsx:108-111`: fuera del modo lateral el `<aside>` es
`grid items-start gap-3.5 min-[760px]:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]`. Por debajo de
760 px no define columnas: la columna implícita es `auto` y crece hasta el contenido más ancho (filas
con `truncate`, chips de semana, tiles en fila, botones en fila), así que no se ajusta al ancho de la
pantalla. Los hijos tampoco tienen `min-w-0`.

## Cambio propuesto

Solo front, solo clases de Tailwind. Sin cambios de lógica, contrato ni escritorio.

1. `PanelMes.tsx`: en móvil una sola columna que respete el ancho (`grid-cols-[minmax(0,1fr)]`) y
   `min-w-0` en las tarjetas (`Tarjeta`, Ritmo, Próximas, IdeasDeFidel, Rendimiento) para que el
   texto largo se corte con «…» en vez de ensanchar la columna.
2. Revisar que las filas de botones («Ver todas en el calendario», «Hablar con Fidel», «Pedir otras
   ideas») envuelvan (`flex-wrap`) y que los recuadros de Rendimiento no se desborden.
3. Mirar si `Agenda.tsx` (detalle del día) tiene el mismo problema.
4. Test que fije el contrato (columna única en móvil) si es razonable en jsdom; si no, verificación
   manual.

## Fuera de alcance

- Achicar tipografías o paddings (la hipótesis anterior de «panel demasiado grande» era errónea).
- Textos como «dealcance» (queda anotado aparte).
- Calendario, escritorio y tablet.

## Verificación

- A 360, 390 y 430 px, claro y oscuro: sin scroll horizontal, tarjetas del mismo ancho que la grilla,
  textos largos cortados con «…».
- Escritorio sin cambios.
- `npm run lint`, `npm run format:check`, `npm test`, `npm run build`.
