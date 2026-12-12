# Aprovechar el ancho de pantalla en el calendario

Estado: **aprobado** (12/12/2026), tope de 1800 px

## Problema

En un monitor de 1920 px el calendario deja unos 230 px vacíos a cada lado. Ese espacio solo se usa
cuando se abre el panel de detalle o «Nueva publicación» (que se apoya en la franja de la derecha);
el resto del tiempo es espacio perdido.

## Causa

`src/app/Layout.tsx:135` envuelve toda pantalla en `<div className="mx-auto max-w-[1400px]">`. Es un tope
genérico: sirve a `/feed` y `/perfil` (que además tienen su propio tope más angosto), pero al calendario
le sobra pantalla. Cuando hay panel, `main` suma `min-[1440px]:pr-[464px]!` (`Layout.tsx:132`) y el
contenido se centra en lo que queda.

## Cambio

Solo front, sin cambios de contrato ni de backend.

1. `Layout.tsx`: el tope pasa a depender de la ruta. En `/` (calendario) sube a `max-w-[1800px]`;
   el resto de las rutas conserva 1400 px (`/feed` y `/perfil` ya se acotan solas más adentro).
   - Con el panel abierto no cambia la lógica: se sigue reservando el `pr-[464px]` en ≥1440 px.
2. Revisar en `CalendarioView.tsx` que los umbrales por ancho (`ANCHO_LATERAL = 1060`, `ANCHO_GRILLA = 720`)
   sigan dando el mismo resultado: miden el ancho real de la sección, así que no deberían moverse, pero
   se verifica.
3. Verificar a 1280, 1440, 1920 y 2560 px, con el panel cerrado y abierto, en claro y oscuro: sin
   scroll horizontal, la columna «Tu mes» no se estira de forma rara y la grilla no se ve vacía.

## Fuera de alcance

- Mostrar más chips por día en lugar de «+N más». Hoy la cantidad la decide el **alto** de la fila
  (`chipsQueEntran(altoFila, …)` en `Grilla.tsx`), no el ancho, así que ensanchar no la cambia. Si el
  «+7 más» sigue molestando, va en otro plan (por ejemplo, celdas más altas o un resumen por día).
- Rediseñar la columna «Tu mes» con más contenido.
- Cambiar el ancho de `/feed` y `/perfil`.

## Tests

- `Layout.test.tsx`: en `/` el contenedor lleva el tope ancho y en `/feed` el de siempre. jsdom no
  calcula layout, así que el test cubre la clase, no el píxel.
- Se corre `npm test`, `npm run lint`, `npm run format:check` y `npm run build`.

## Preguntas abiertas

- ¿1800 px de tope te parece bien, o preferís sin tope en el calendario? Sin tope, a 2560 px las celdas
  quedarían muy anchas y los chips flotando en el medio.
