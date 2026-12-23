# Plan: vista Semana en el celular y mover programadas en desktop

Estado: aprobado

## Objetivo

1. «En mobile no se puede ver la semanal.» Que desde el celular se pase de Mes a Semana y se vea la semana con **una fila por día y las publicaciones una al lado de la otra**; los datos aparecen al tocar la publicación. Con el **puntito de rendimiento** en la portada y deslizando con el dedo.
2. «En desktop no cambies nada salvo que se puedan arrastrar las publicaciones programadas»: soltarlas en otro día las reprograma.

## Diagnóstico

La vista Semana está apagada a propósito en pantallas angostas (`plans/rediseno-calendario.md`). En `CalendarioView`, `enSemana`, `onVista` y `onVerSemana` dependen de `escritorio`: no se dibuja el selector y `?vista=semana` muestra el mes. Mostrar solo el botón no alcanza, porque `VistaSemana` son 7 columnas (unos 45px cada una en 390px).

## Features a implementar

- **`VistaSemanaFilas`** (fase 1): la semana en el celular, con una fila horizontal de portadas por día.
- **`useMoverProgramada`** (fase 2): reprogramar una pieza soltándola en otro día, en desktop.

Una fase por PR, las dos contra `develop`: `feature/vista-semana-movil` y `feature/arrastrar-programadas`, desde `origin/develop` (la base actual del worktree es vieja). La segunda se apoya en la primera, porque tocan los mismos archivos: se mergea después.

## Features que va a utilizar

- `diasDeSemana`, `desplazarSemana`, `mesesDeSemana` (`src/features/calendario/semana.ts`).
- `agruparPorDia` (`src/features/calendario/agrupar.ts`), combinado para dos meses en `porDiaSemana` de `CalendarioView`.
- `conRendimiento` (`src/domain/metrics.ts`): clase `sube`, `normal` o `baja` de cada publicada.
- `Portada`, `PortadaPieza`, `IconoRed` (`src/components/`).
- Panel de detalle actual, que se abre con `item` en la URL (`src/features/detalle/`).
- `useEditarProgramada` (`src/api/publicacion.ts`), que llama a `PATCH /api/programadas/{id}` con `programadaPara`. El backend ya reprograma así: no hay que tocarlo.
- `situacionDe`, `validarFecha` (`src/domain/publicacion.ts`), `aUtcDesdeBA` (`src/lib/fecha.ts`), `conReintentoSiProcesando` y `mensajeDePublicar`.

## Features que va a modificar

Fase 1:
- **`CalendarioView`**: `enSemana` deja de depender de `escritorio`; `onVista` y `onVerSemana` se pasan siempre; en angosto se dibuja `VistaSemanaFilas`. `rendimientos` suma el otro mes si la semana cruza de mes.
- **`BarraMes`**: selector «Mes | Semana» también en angosto, a la izquierda de «Nueva», con alto táctil de 44px. En escritorio queda igual.
- **`tituloDeSemana`**: variante corta para angosto («21–27 dic 2026»).

Fase 2:
- **`ChipProgramada`** (vista Mes) y **`TarjetaSemana`** (dentro de `VistaSemana.tsx`): se pueden arrastrar si la pieza está `programada`.
- **`Grilla`** y **`VistaSemana`**: los días aceptan también una programada. Soltar un borrador sin fecha sigue igual.
- **`panelMes.ts`**: tipo de arrastre nuevo junto a `TIPO_ARRASTRE`, para distinguir programada de borrador.

## Fase 1 · Celular

- Fila por día: a la izquierda, día y número (hoy resaltado); a la derecha, las portadas por hora, la primera a la izquierda. Se desliza de derecha a izquierda para ver las siguientes.
- Portada: hora e ícono de la red. Borde de acento = programada, punteado = idea de Fidel, como hoy. Los fallos y «Publicando…» conservan el borde y el ícono de su estado.
- Puntito de rendimiento solo en publicadas, con los colores de `Puntos` del mes: verde sube, gris normal, rojo baja. El nombre accesible lo dice con palabras.
- Tocar una portada abre el panel de detalle actual. Una historia no tiene detalle: se comporta como hoy.
- «+» al final de cada fila desde hoy, solo con publicar prendido. Un día pasado vacío dice «Sin publicaciones».
- Deslizar: sobre una fila con más portadas de las que entran, mueve esa fila; en el resto cambia de semana, de a una. En vertical es scroll. ‹ › siguen funcionando.
- «Tu mes» sigue abajo.

## Fase 2 · Desktop

- Se arrastra una pieza `programada` a cualquier día desde hoy, en Mes y en Semana. Mientras se arrastra, el día marca «Soltá para mover acá».
- **Conserva la hora**: si era a las 11:00, queda a las 11:00 del día nuevo (hora de Buenos Aires).
- Se guarda al soltar, sin ventana de confirmación, y un aviso dice el día y la hora nuevos con **«Deshacer»**, que vuelve a la fecha anterior.
- Soltarla en el mismo día no hace nada. Si la fecha nueva no cumple `validarFecha` (menos de 5 minutos o más de 180 días), no se mueve y se explica por qué.
- Si el backend la rechaza (ya se está publicando, hay que reconectar la red), queda donde estaba y se muestra el motivo.
- No se arrastran: publicadas, ideas, historias, fallidas, «Publicando…» ni «Confirmando…».
- Con teclado, la vía sigue siendo «Reprogramar» en el detalle.

## Fuera de alcance

- Cambiar de semana o de mes arrastrando con el mouse (estaba en la demo; se descarta) y cualquier otro cambio en desktop.
- Mover programadas con el dedo en el celular: ahí se usa «Reprogramar».
- Arrastrar hacia una semana o un mes que no está a la vista.
- Recordar la última vista elegida. Backend.

## Alternativas descartadas

- **Lista vertical con tarjetas:** más datos a la vista, pero la semana no entra en una pantalla.
- **7 columnas con scroll horizontal:** se ven 2 o 3 días por vez.
- **Confirmar cada movimiento con una ventana:** frena el arrastre; «Deshacer» cubre el error.

## Archivos afectados

- Fase 1: `CalendarioView.tsx`, `BarraMes.tsx`, `semana.ts`, `VistaSemanaFilas.tsx` (nuevo), `semana.test.ts`, `CalendarioProgramadas.test.tsx`, `AGENTS.md`.
- Fase 2: `CalendarioView.tsx`, `Grilla.tsx`, `ChipProgramada.tsx`, `VistaSemana.tsx`, `panelMes.ts`, `useMoverProgramada.ts` (nuevo) y sus tests, `AGENTS.md`.

## Riesgos y supuestos

- **La fase 2 cambia publicaciones reales:** soltar en otro día modifica cuándo sale el post. Por eso «Deshacer» y solo piezas `programada`.
- «Deshacer» puede fallar si la fecha anterior quedó a menos de 5 minutos: se avisa y la pieza queda en la fecha nueva.
- Supuesto: «programadas» no incluye borradores con fecha.
- «Angosto» es lo que ya decide `escritorio`: tablets y ventanas chicas también ven las filas.
- Dos gestos horizontales conviven en el celular; hay que sentirlo en un teléfono real.

## Verificación

- Fase 1: el test «en pantalla angosta se ignora y queda el mes» se reemplaza por «en pantalla angosta muestra la semana en filas», porque cambia el comportamiento pedido. Tests nuevos: selector ida y vuelta, ‹ ›, cruce de mes, filtros, «+» desde hoy, tocar abre el detalle, puntito solo en publicadas y título corto.
- Fase 2: conserva la hora al mover, «Deshacer», mismo día sin pedido, día pasado no acepta, fecha inválida, rechazo del backend, y solo se arrastran las `programada`. Los tests de borradores siguen pasando sin tocarlos.
- En las dos: `npm test`, `npm run lint`, `npm run format:check`, `npm run build`.
- Capturas a 360, 390 y 768px, claro y oscuro, y comparación de desktop. Gestos en navegador con toque emulado y mouse; falta un celular real, que prueba el usuario.

## Preguntas abiertas

Ninguna que bloquee. A confirmar con la aprobación: conservar la hora y guardar al soltar con «Deshacer».
