# Onboarding móvil — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que las pantallas de la entrada (nombre, preguntas, espera y redes) usen un marco común pensado para el celular: barra superior con el paso, contenido arriba, acciones fijas abajo, densidad estilo Mercado Libre e Instagram y TikTok idénticos.

**Architecture:**
- `PantallaEntrada` pasa a ser el marco: columna de alto completo, barra superior con zonas seguras y prop `paso`.
- Cada pantalla pone su raíz en `flex flex-1 flex-col` y sus botones en `<BarraDeAcciones>`. Es un bloque `sticky bottom-0 mt-auto` que queda abajo si el contenido es corto y sigue visible al hacer scroll si es largo.
- Los botones quedan dentro de su `<form>`: no hace falta `form="id"` ni portales.
- Las redes se dibujan con una fila visual común (`FilaVisual`) dentro de una lista agrupada (`ListaAgrupada`). La usan tanto el asistente como la vista previa de «Cuenta pendiente».

**Tech Stack:** React 19, Tailwind v4 (tokens de `src/index.css`), lucide-react, `cva` (`boton-clases.ts`), Vitest + Testing Library + MSW.

**Spec:** `plans/onboarding-movil.md`

## Global Constraints

- Sin dependencias nuevas. Solo clases con tokens (`bg-surface`, `bg-raised`, `bg-inset`, `border-line`, `text-muted`, `text-danger`, `text-success`, `bg-accent`), sin colores sueltos.
- Texto visible en voseo y neutro: nunca «comercio» ni «negocio».
- Se mantienen los nombres accesibles que usan los tests: «Conectar Instagram», «Conectar TikTok», «Reconectar Instagram», «Siguiente», «Atrás», «Terminar», «Ir al calendario», «Conectar esta cuenta», «Salir», el grupo «¿Qué cuenta querés conectar?» y el texto «Verificando tu conexión…».
- Botones táctiles de al menos 44 px (`min-h-11`). El botón principal de la barra mide 48 px (`min-h-12`).
- Zonas seguras: `env(safe-area-inset-top)` en la barra superior, `env(safe-area-inset-bottom)` en la de acciones y los laterales con `max(1rem, env(safe-area-inset-left|right))`.
- Densidad en el celular: márgenes laterales de 16 px (`px-4`), separaciones de 12 a 16 px (`gap-3`/`gap-4`) y barra superior de 52 px (`h-13`).
- Animaciones con `motion-reduce:animate-none`.
- Sin cambios de lógica, de preguntas ni de backend. Archivos de 300 líneas como máximo y funciones de 50.
- Rama `feature/onboarding-movil`, que sale de `fix/botones-tras-volver-con-atras` (PR #27, todavía sin mergear) para no pisar ese arreglo. El PR va a `develop` y solo se abre cuando Nahuel lo pida.
- «Verificando…» queda como un aviso general arriba de la lista, como hoy, y no por fila: no sabemos de qué red es el intento hasta que responde `callback`. Por fila solo se marca el botón tocado (`aria-busy`).
- Tests: `VITE_API_URL= VITE_PUBLICACION_HABILITADA= npx vitest run <archivos>`. Antes del PR: `npm run lint`, `npm run format:check` y `npm run build`.

## Review Focus

1. **Teclado abierto en iOS** al tocar el campo del nombre. El campo tiene que seguir visible y la barra de acciones no debe taparlo. Se verifica en la Tarea 6.
2. **Usuario o cuenta con nombre largo** (`@una.cuenta.con.nombre.larguisimo`). Se corta con «…», sin scroll horizontal ni botones empujados fuera de la pantalla. Se verifica en la Tarea 6.
3. **Reconectar desde el calendario** (vuelta del OAuth con la cuenta ya `completed`). No tiene que decir «Paso 3 de 3». Test en la Tarea 2.
4. **«Reducir movimiento» activado.** El punto de «Revisando automáticamente» queda quieto. Se fija por clase en la Tarea 4 y se verifica en la Tarea 6.
5. **iPhone apaisado o con muesca.** Ni el contenido ni la barra quedan debajo de la muesca. Se verifica en la Tarea 6.

---

### Tarea 1: Marco, barra de acciones y botón grande

**Files:**
- Modify: `src/components/ui/boton-clases.ts` (nuevo tamaño `lg`)
- Modify: `src/features/registro/PantallaEntrada.tsx`
- Create: `src/features/registro/BarraDeAcciones.tsx`
- Create: `src/features/registro/PantallaEntrada.test.tsx`
- Also: incluir en el primer commit `plans/onboarding-movil.md` y este plan.

**Interfaces:**
- Produces:
  - `PantallaEntrada({ paso?: 1 | 2 | 3, children: ReactNode })`.
  - `BarraDeAcciones({ children: ReactNode })`.
  - `botonClases({ tamano: 'lg' })` = `min-h-12 px-5 text-[15px]`.

- [ ] **Paso 1: tests que fallan.** Crear `PantallaEntrada.test.tsx`, que monta con el doble de Clerk que ya usan los tests (`src/test/clerk.tsx`):
  - `it('muestra el paso cuando lo recibe')`: `<PantallaEntrada paso={2}><p>x</p></PantallaEntrada>` → `screen.getByText('Paso 2 de 3')` es visible.
  - `it('sin paso no muestra ninguno')`: `screen.queryByText(/Paso \d de 3/)` es `null`.
  - `it('ofrece «Salir» arriba, antes del contenido')`: el botón «Salir» está dentro del `banner` (`within(screen.getByRole('banner')).getByRole('button', { name: 'Salir' })`) y el contenido está dentro de `main`.
- [ ] **Paso 2:** correr el test. Esperado: FALLA (no hay «Paso 2 de 3» ni `banner`).
- [ ] **Paso 3: implementar el marco.**
  - Raíz `div.flex.min-h-dvh.flex-col.bg-surface.text-ink`.
  - `header` `sticky top-0 z-10` con `bg-surface/95 backdrop-blur` y `pt-[env(safe-area-inset-top)]`. Adentro, una fila `h-13` de hasta 520 px centrada con `Marca`, un espaciador, `Paso {paso} de 3` (`text-xs font-semibold text-muted`, solo si hay `paso`) y «Salir» (`fantasma`, tamaño `md`, `-mr-2`).
  - `main` de hasta 520 px centrado, `flex flex-1 flex-col animate-aparecer`, laterales `px-[max(1rem,env(safe-area-inset-left))]` (y derecho igual), `pt-4 sm:pt-10`.
  - Agregar el tamaño `lg` a `botonClases`.
  - `BarraDeAcciones` es un `div` `sticky bottom-0 z-10 mt-auto flex gap-2 border-t border-line bg-surface/95 backdrop-blur pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]`. En el celular ocupa todo el ancho y anula el padding lateral del `main` (`-mx-4 px-4`). Desde `sm:` va sin borde, sin margen negativo y con `pb-10`.
- [ ] **Paso 4:** correr `PantallaEntrada.test.tsx` y `src/app/Entrada.test.tsx`. Esperado: PASA todo («Salir» sigue cerrando la sesión).
- [ ] **Paso 5: commit.** `feat: marco móvil para las pantallas de la entrada`

### Tarea 2: El paso en cada pantalla y «Tu marca»

**Files:**
- Modify: `src/app/Entrada.tsx`, `src/features/contexto/PasoCuestionario.tsx`, `src/features/registro/Bienvenida.tsx`
- Test: `src/app/Entrada.test.tsx`

**Interfaces:**
- Consumes: `PantallaEntrada({ paso })` y `BarraDeAcciones` de la Tarea 1.

- [ ] **Paso 1: tests que fallan** en `Entrada.test.tsx`:
  - `it.each([['sin_comercio', 'Paso 1 de 3'], ['pending_approval', 'Paso 3 de 3'], ['ready_for_oauth', 'Paso 3 de 3']])`: con `fijarRegistro(estado)` y `pasos={[]}`, `findByText(texto)` es visible.
  - `it('las preguntas son el paso 2')`: con los `PASOS_DE_ENTRADA` por defecto y un comercio con contexto `pendiente`, después de crear el nombre aparece «Paso 2 de 3».
  - `it('volver de una reconexión con la cuenta completa no muestra pasos')`: con `fijarRegistro('completed')`, `marcarParaReconectar('instagram')`, un intento de `conectar(...)` y la vuelta en la URL (como los tests de vuelta que ya hay en este archivo), `queryByText(/Paso \d de 3/)` es `null`.
  - `it('la bienvenida no dice «comercio» y el campo no hace zoom en iPhone')`: `screen.queryByText(/comercio/i)` es `null` y el campo «Nombre de la marca o proyecto» tiene la clase `text-base` y `enterkeyhint="go"`.
  - Cambiar la expectativa existente de `'No pudimos crear tu comercio. Probá de nuevo.'` a `'No pudimos guardar el nombre. Probá de nuevo.'`.
- [ ] **Paso 2:** correr `Entrada.test.tsx`. Esperado: FALLAN los tests nuevos y el texto cambiado.
- [ ] **Paso 3: implementar.**
  - **Pasos en `Entrada`:** `Bienvenida` va con `paso={1}`, `CuentaPendiente` y el asistente de `SegunEstado` con `paso={3}`, la vuelta del OAuth con `paso={comercio.estado === 'completed' ? undefined : 3}` y la pantalla de error sin paso. En `PasoCuestionario`, `paso={2}` en sus dos `PantallaEntrada`.
  - **`Bienvenida`:**
    - `section` con `flex flex-1 flex-col gap-4` y `form` con `flex flex-1 flex-col gap-4`.
    - Texto de apoyo: «¿Cómo se llama tu marca o proyecto? Después conectás tus redes.».
    - Campo con `text-base` y `enterKeyHint="go"`.
    - Error: «No pudimos guardar el nombre. Probá de nuevo.».
    - El botón va en `<BarraDeAcciones>`, `primario`, `lg` y `flex-1`. Dice «Continuar» y, mientras guarda, «Guardando…».
- [ ] **Paso 4:** correr `Entrada.test.tsx`. Esperado: PASA.
- [ ] **Paso 5: commit.** `feat: paso de la entrada y bienvenida pensada para el celular`

### Tarea 3: Preguntas con la barra de abajo

**Files:**
- Modify: `src/features/contexto/Cuestionario.tsx` (solo la función `Pasos`)
- Test: `src/features/contexto/Cuestionario.test.tsx`

- [ ] **Paso 1: test que falla.** `it('«Atrás» y «Siguiente» van juntos al final, después de la pregunta')`: el `parentElement` de «Siguiente» contiene a «Atrás» y no hay ningún otro hijo entre ellos (hoy hay un espaciador `span.flex-1`). Además, el `textbox` o el `radiogroup` de la pregunta aparece antes en el documento (`compareDocumentPosition`).
- [ ] **Paso 2:** correr. Esperado: FALLA por el espaciador.
- [ ] **Paso 3: implementar.**
  - El `form` pasa a `flex flex-1 flex-col gap-4`.
  - Los botones van en `<BarraDeAcciones>`:
    - «Atrás»: `secundario`, `lg`, deshabilitado en la primera pregunta, como hoy.
    - «Siguiente» o «Terminar»: `primario`, `lg`, `flex-1`.
  - Se saca el `span.flex-1`.
- [ ] **Paso 4:** correr `Cuestionario.test.tsx`. Esperado: PASA todo (los 289 renglones de tests existentes, sin tocarlos).
- [ ] **Paso 5: commit.** `feat: botones del cuestionario fijos abajo`

### Tarea 4: Filas de redes idénticas, lista agrupada y «Cuenta pendiente»

**Files:**
- Modify: `src/features/registro/FilaDeRed.tsx`, `src/features/registro/CuentaPendiente.tsx`
- Test: `src/features/registro/CuentaPendiente.test.tsx`

**Interfaces:**
- Produces, todo desde `FilaDeRed.tsx`:
  - `PLATAFORMAS: readonly Red[]` = `['instagram', 'tiktok']`. Se mueve desde `ConectarRedes.tsx`.
  - `ListaAgrupada({ children, etiqueta?: string })`: un `ul` con `aria-label={etiqueta}` y las clases `m-0 list-none divide-y divide-line overflow-hidden rounded-lg border border-line bg-raised p-0`.
  - `FilaVisual({ plataforma: Red, estado: ReactNode, accesorio?: ReactNode, apagada?: boolean })`:
    - fila `flex min-h-16 items-center gap-3 px-4 py-3`;
    - ícono en `size-10 rounded-md bg-inset`;
    - nombre en negrita y `estado` en `text-sm text-muted truncate`;
    - `accesorio` a la derecha;
    - `apagada` agrega `opacity-60`.
  - `FilaDeRed({ plataforma, red, ocupado, conectando: boolean, onConectar })`. Se suma `conectando`.

- [ ] **Paso 1: tests que fallan** en `CuentaPendiente.test.tsx`:
  - Renombrar el segundo test a «Revisar ahora» y hacer clic en `{ name: 'Revisar ahora' }`.
  - `it('muestra que revisa sola y lo que sigue')`:
    - `getByText('Revisando automáticamente')` es visible.
    - `getByRole('list', { name: 'Lo que sigue' })` tiene 2 `listitem`, con «Instagram» y «TikTok».
    - `getAllByText('Disponible cuando habilitemos tu cuenta')` tiene largo 2.
  - El primer test sigue igual: ningún botón `/Conectar/`.
- [ ] **Paso 2:** correr. Esperado: FALLA.
- [ ] **Paso 3: implementar.**
  - **Exports nuevos:** `FilaVisual`, `ListaAgrupada` y `PLATAFORMAS`.
  - **`FilaDeRed` sobre `FilaVisual`:**
    - Estado:
      - sin red: «Sin conectar»;
      - conectada: `@usuario`;
      - para reconectar: `<span className="text-danger">Hay que reconectarla</span>`.
    - Accesorio:
      - conectada: tilde y «Conectada» (`text-success`);
      - para reconectar: `Boton` `secundario` `md` con `aria-label="Reconectar {nombre}"`, que dice «Reconectar»;
      - sin red: `Boton` `primario` `md` con `aria-label="Conectar {nombre}"`, que dice «Conectar».
    - Con `conectando`, el botón lleva `aria-busy="true"` y un `Loader2` que gira (`motion-reduce:animate-none`) en lugar del texto. El ancho se mantiene con `min-w-24`.
  - **`CuentaPendiente`:**
    - `section` con `flex flex-1 flex-col gap-4`.
    - Fila de cabecera: ícono `Clock` en un círculo `size-11 rounded-full bg-raised text-accent` y, al lado, el título actual con el texto «Gracias, {nombre}. Cuando habilitemos tu cuenta vas a poder conectar Instagram y TikTok desde acá.».
    - Una línea con un punto `size-2 rounded-full bg-accent animate-pulse motion-reduce:animate-none` y «Revisando automáticamente».
    - Un `h2` «Lo que sigue» (`text-sm font-bold`) y `<ListaAgrupada etiqueta="Lo que sigue">` con una `FilaVisual apagada` por plataforma, cuyo estado es «Disponible cuando habilitemos tu cuenta».
    - En `<BarraDeAcciones>`, un `Boton` `secundario` `lg` `flex-1` que dice «Revisar ahora» y, mientras revisa, «Revisando…».
- [ ] **Paso 4:** correr `CuentaPendiente.test.tsx` y `ConectarRedes.test.tsx`. Esperado: PASA. `ConectarRedes` todavía usa `FilaDeRed` con `conectando={false}` hasta la Tarea 5.
- [ ] **Paso 5: commit.** `feat: filas de redes iguales y cuenta pendiente con lo que sigue`

### Tarea 5: «Conectá tus redes» y «Elegí la cuenta»

**Files:**
- Modify: `src/features/registro/ConectarRedes.tsx`, `src/features/registro/SelectorDeCuenta.tsx`, `src/features/registro/ResultadoDeLaVuelta.tsx`
- Test: `src/features/registro/ConectarRedes.test.tsx`, `src/features/registro/ConectarRedes.vuelta.test.tsx`

**Interfaces:**
- Consumes: `ListaAgrupada`, `FilaDeRed({ conectando })` y `PLATAFORMAS` de la Tarea 4, y `BarraDeAcciones` de la Tarea 1.
- `useAsistente` no cambia. La red que se está abriendo sale de `asistente.conectar.variables?.plataforma` cuando `asistente.conectar.isPending` o hay `asistente.conectar.data?.authUrl`.

- [ ] **Paso 1: tests que fallan.**
  - En `ConectarRedes.test.tsx`, ampliar el test del acceso por Facebook. El botón `/vinculado a una página de Facebook/` existe y no está dentro de ningún `listitem` (`closest('li')` es `null`). La lista `{ name: 'Tus redes' }` tiene exactamente 2 `listitem`.
  - `it('las dos redes se ven igual: nombre, «Sin conectar» y un botón «Conectar»')`: `getAllByText('Sin conectar')` tiene largo 2 y los botones «Conectar Instagram» y «Conectar TikTok» dicen «Conectar» como texto visible (`toHaveTextContent(/^Conectar$/)`).
  - `it('mientras abre la red marca el botón tocado')`: con `server.use` que demora `POST */api/onboarding/connect` (`await delay('infinite')`), tocar «Conectar Instagram» deja ese botón con `aria-busy="true"` y «Conectar TikTok» deshabilitado.
  - En `ConectarRedes.vuelta.test.tsx`, ampliar «deja elegir una y la conecta». Mientras se elige, el título es `heading` «Elegí la cuenta» y no hay botón «Conectar Instagram». Después de conectar, el título vuelve a ser «Conectá tus redes».
- [ ] **Paso 2:** correr los dos archivos. Esperado: FALLAN los tests nuevos o ampliados.
- [ ] **Paso 3: implementar.**
  - **`ConectarRedes`:**
    - `section` con `flex flex-1 flex-col gap-4`.
    - Cuando el resultado es `awaiting_selection`, el título es «Elegí la cuenta» con el texto «Tu acceso alcanza varias cuentas. Elegí cuál conectar.», y la lista de redes y «Ir al calendario» no se muestran.
    - En los demás casos, el título es «Conectá tus redes» con «Conectá al menos una. La otra la podés sumar después.».
    - `ListaDeRedes` usa `<ListaAgrupada etiqueta="Tus redes">` con una `FilaDeRed` por plataforma.
    - Debajo de la lista va un único `Boton` `fantasma` `md` `self-start -ml-3` con el texto «¿Tu Instagram está vinculado a una página de Facebook?». Aparece solo si Instagram no está en `redes`, se deshabilita con `ocupado` y llama a `onConectar({ plataforma: 'instagram', loginMethod: 'facebook_login' })`.
    - «Ir al calendario» va en `<BarraDeAcciones>` como `primario` `lg` `flex-1`, con la misma condición de hoy.
  - **`SelectorDeCuenta`:**
    - `form` con `flex flex-1 flex-col gap-4`.
    - `legend` «¿Qué cuenta querés conectar?» con `sr-only`, porque el título ya lo dice.
    - Opciones con el estilo `OPCION` de `features/contexto/estilos.ts`: `min-h-12`, borde `border-line` y `has-checked:border-accent`.
    - Botón en `<BarraDeAcciones>`, `primario` `lg` `flex-1`, con el mismo texto de hoy.
  - **`ResultadoDeLaVuelta`:** antepone un ícono (`CircleCheck` cuando sale bien, `Info` en los demás casos, `aria-hidden`) y usa `flex items-start gap-2`. Los textos no cambian.
- [ ] **Paso 4:** correr `ConectarRedes.test.tsx`, `ConectarRedes.vuelta.test.tsx` y `Entrada.test.tsx`. Esperado: PASA todo.
- [ ] **Paso 5: commit.** `feat: conectar redes con filas iguales y elección de cuenta propia`

### Tarea 6: Verificación en el celular y documentación

**Files:**
- Modify: `AGENTS.md` (párrafo «Alta nueva y onboarding»: el marco `PantallaEntrada({ paso })`, `BarraDeAcciones` y `FilaVisual`/`ListaAgrupada`)
- Modify: `plans/onboarding-movil.md` (marcar como implementado)

- [ ] **Paso 1: suite completa y chequeos.** Correr `VITE_API_URL= VITE_PUBLICACION_HABILITADA= npm test`, `npm run lint`, `npm run format:check` y `npm run build`. Esperado: todo en verde y sin warnings de lint.
- [ ] **Paso 2: recorrido en el navegador.** Usar el demo de la sesión (`VITE_MOCK_ESTADO=sin_comercio`) en 360×740 y 390×844, en oscuro y en claro. En cada pantalla (Tu marca, una pregunta de opciones, la pregunta de texto, Cuenta pendiente, Conectá tus redes y Elegí la cuenta) evaluar:
  ```js
  ({
    sobra: document.scrollingElement.scrollHeight - innerHeight,
    chicos: [...document.querySelectorAll('button, input, label')]
      .filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44)
      .map((e) => e.textContent.trim()),
    anchoDeMas: document.scrollingElement.scrollWidth - innerWidth,
  })
  ```
  - Esperado: `sobra <= 0` en todas las pantallas, salvo preguntas con muchas opciones; ahí la barra tiene que seguir visible abajo.
  - Esperado: `chicos` vacío y `anchoDeMas` igual a 0.
  - Además, una sacada de pantalla por paso.
- [ ] **Paso 3: Review Focus 1, 2, 4 y 5.**
  - **1:** foco en el campo del nombre en 390×844; el campo tiene que verse.
  - **2:** con un usuario largo en el mock, la fila se corta con «…» y `anchoDeMas` da 0.
  - **4:** emular `prefers-reduced-motion: reduce` y comprobar que el punto queda quieto (`getComputedStyle(punto).animationName === 'none'`).
  - **5:** en 844×390 apaisado, el contenido no queda debajo de la muesca (revisar en la sacada).
- [ ] **Paso 4: commit.** `docs: onboarding móvil en AGENTS.md`
