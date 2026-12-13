# Onboarding pensado para el celular — diseño

13/12/2026. **Implementado** en `feature/onboarding-movil` (plan: `plans/onboarding-movil-plan.md`). Afecta solo al frontend: pantallas de la entrada, sin cambios de flujo ni de backend.

## Para qué

Que el onboarding (nombre → preguntas → espera → conectar redes) se sienta como una app instalada en iPhone y Android, y no como una web de escritorio achicada. Además, que Instagram y TikTok se vean y se usen igual.

## Problemas que resuelve (relevados en tamaño iPhone 12)

1. El contenido está centrado en vertical: como cada pantalla mide distinto, título y botones cambian de lugar.
2. El botón principal cambia de lugar entre pantallas («Continuar» a la izquierda, «Siguiente» a la derecha, «Ir al calendario» abajo a la izquierda).
3. «Salir» queda suelto bajo el contenido; no se sabe en qué paso estás.
4. Instagram tiene un botón extra (Facebook) que TikTok no tiene.
5. Botones de 36 px en las tarjetas de redes: por debajo de 44 px (iOS) y 48 px (Android).
6. El campo del nombre usa 14 px: iPhone hace zoom al tocarlo.
7. No respeta la muesca ni la barra de gestos con la app instalada.
8. El texto visible dice «comercio» (la regla del proyecto es no usarlo).

## Enfoques considerados

- **Elegido: un marco común para todas las pantallas** (`PantallaEntrada`) con barra superior, contenido arriba y barra de acciones fija abajo. Cada pantalla solo pone su contenido y sus botones. Así la consistencia queda garantizada por el marco.
- Retocar cada pantalla por separado: más rápido, pero la consistencia vuelve a depender de cada una.
- Biblioteca de componentes nueva (hojas, pasos): agrega dependencias y no hace falta.

Opción de Facebook (decidido por Nahuel): las dos tarjetas iguales y una línea chica debajo de la lista.

## Diseño

### Marco (`PantallaEntrada`)

```
┌──────────────────────────────┐  ← respeta la muesca
│ ✕ social engine    Paso 2/3  Salir │
├──────────────────────────────┤
│ Título                        │  ← contenido arriba, no centrado
│ Texto de apoyo                │
│ …contenido…                   │
│                               │
├──────────────────────────────┤
│ [ Atrás ]  [    Siguiente   ] │  ← fija abajo, 48 px, a lo ancho
└──────────────────────────────┘  ← respeta la barra de gestos
```

- Alto completo (`min-h-dvh`), columna de hasta 520 px centrada en horizontal. En pantallas grandes igual, con más aire arriba.
- Barra superior: marca a la izquierda, «Paso N de 3» y «Salir» a la derecha. Pasos: 1 Tu marca (nombre), 2 Contanos (preguntas), 3 Tus redes (espera y conexión).
- Barra de acciones: queda pegada abajo y, si el contenido es largo, sigue visible al hacer scroll. Botón principal de 48 px y a lo ancho; el secundario a su izquierda.
- `env(safe-area-inset-*)` arriba y abajo.
- Entre pantallas, el fundido corto que ya existe (`animate-aparecer`), que respeta «reducir movimiento».

### Densidad (referencia: apps de Mercado Libre, pedido de Nahuel)

Aprovechar todo el ancho y el alto del dispositivo: sin scroll de más y sin huecos en blanco entre partes.

- En el celular, márgenes laterales de 16 px y separaciones de 12–16 px. Nada de los 24 px o más de escritorio.
- Barra superior compacta (52 px).
- Meta: cada pantalla entra entera, sin scroll, en un Android chico (360×740) y en un iPhone 12 (390×844). Excepción: una pregunta con muchas opciones. Ahí solo scrollea el contenido y la barra de acciones sigue fija.
- Las redes van como **una lista agrupada**: una sola tarjeta con separadores, al estilo de los listados de Mercado Libre y los ajustes de iOS, en vez de tarjetas sueltas con espacio entre ellas.
- El espacio libre solo puede quedar debajo del contenido, nunca entre el título y lo que sigue. Donde sobra lugar va algo útil, como la vista previa en «Cuenta pendiente».
- En escritorio, la misma columna centrada de hasta 520 px.

### Pantallas

- **Tu marca:** «Te damos la bienvenida» / «¿Cómo se llama tu marca o proyecto?». Campo de 16 px, «Continuar» abajo. Error: «No pudimos guardar el nombre. Probá de nuevo».
- **Preguntas:** sin cambios de contenido; «Atrás» y «Siguiente/Terminar» pasan a la barra de abajo.
- **Cuenta pendiente:** ícono de reloj en un círculo suave, título y texto actuales, un indicador «Revisando automáticamente» (punto que late, quieto con «reducir movimiento») y «Revisar ahora» como botón secundario abajo. Debajo, una vista previa de lo que sigue: las tarjetas de Instagram y TikTok apagadas, con «Disponible cuando habilitemos tu cuenta».
- **Conectá tus redes:**
  - Subtítulo: «Conectá al menos una. La otra la podés sumar después».
  - Una fila idéntica para cada red, dentro de la lista agrupada: ícono en un cuadrado con fondo suave, nombre, estado («Sin conectar», «@usuario», «Hay que reconectarla», «Verificando…») y a la derecha un botón de 44 px («Conectar», «Reconectar») o el tilde «Conectada».
  - Debajo de la lista, la línea «¿Tu Instagram está vinculado a una página de Facebook?».
  - El resultado de la vuelta, como aviso con ícono arriba de la lista.
  - «Ir al calendario» en la barra de abajo, cuando hay al menos una red conectada.
- **Elegir cuenta (cuando el acceso alcanza varias):** reemplaza la lista. Título «Elegí la cuenta», opciones como tarjetas con radio (el mismo estilo que las preguntas) y «Conectar esta cuenta» abajo.

## Fuera de alcance

- Cambiar preguntas, el orden de los pasos o la lógica de conexión.
- Conectar desde el teléfono con QR.
- Backend.
- Dependencias nuevas.

## A cargo de quien lo construye

Clases exactas, nombres de componentes nuevos y el ajuste de los tests que dependen de la ubicación de los botones. Los nombres accesibles de los botones («Conectar Instagram», «Siguiente», etc.) se mantienen.

## Verificación

- Tests, lint, formato y build.
- Recorrido en el navegador en tamaño iPhone y Android, en claro y oscuro.
- Lista de entrega de la skill de UI: botones de 44/48 px, zonas seguras, estados de presión y contraste.
