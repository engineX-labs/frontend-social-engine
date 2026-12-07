# Plan: feed unificado de publicaciones (Instagram y TikTok)

**Estado:** aprobado el 07/12/2026 (borrador del 06/12, actualizado contra `develop` ese día: backend `9b18ed6`, PR #26; front `ee329d1`, PR #20).
**Responsable:** Agustin (toca backend y front).
**Ramas:** `feature/feed-unificado` en `backend-social-engine` y en `frontend-social-engine`, las dos desde `develop`. Un PR por fase.

## Qué se quiere

Una pantalla nueva con el estilo del perfil de Instagram: cabecera con la foto, el nombre y los números de la cuenta, y debajo una grilla con **todas las publicaciones de todas las redes conectadas**, mezcladas y ordenadas por fecha (la más nueva primero).

Decisiones tomadas con el usuario el 06/12:

1. **Cabecera al estilo Instagram:** foto, nombre, cantidad de publicaciones y seguidores de cada red. Si se complica, se baja a «grilla + filtro por red (Todas · Instagram · TikTok)».
2. **Grilla:** todo mezclado por fecha. Cada cuadro muestra **de qué red es** y **si es reel/video, carrusel o foto**.
3. **Al tocar un cuadro** se abre un panel propio, reusando el `DetallePanel` del calendario todo lo posible.
4. **Las historias no se muestran**, igual que en la grilla de Instagram.
5. **Solo lo que ya está en nuestra base** (tabla `publicaciones`, la llena el sync). La pantalla no consulta Zernio.
6. **La cantidad de publicaciones de la cabecera sale de nuestra base** (decidido el 07/12), sin historias. No se guarda el `media_count` de la red.

## Punto de partida (verificado el 06/12 contra `origin/develop`)

**Ya resuelto en `develop`, no hay que hacerlo:**

- **Red real de cada publicación** (backend PR #22, front PR #16): `Publicada.red` es `"instagram" | "tiktok"`. El panel de detalle ya muestra el ícono y el nombre de la red (`DetallePanel`, `data-testid="red-de-la-publicacion"`).
- **Formato «Video» de TikTok** (backend y front PR #19/#26): `formato_de()` devuelve «Reel» para Instagram y «Video» para TikTok. El tipo del front es `'Reel' | 'Carrusel' | 'Foto' | 'Video' | 'Historia'`.
- **Historias aparte** (PR #26/#19): el calendario las manda en un campo propio (`Historia`). El feed las ignora con `formato_de() is None`, como ya hace el calendario.
- **Portadas** (PR #20): la URL firmada es estable durante el día y el navegador la cachea. El helper `_portadas_propias()` (`app/api/calendario.py`) se reusa tal cual.
- **Marca** (PR #23/#17): foto y nombre en `/api/yo` (`marca`), y `LogoComercio` en el front.
- **Seguidores**: Fidel ya los lee con `Datos.snapshots_cuenta()` (`app/chat/consultas.py`, `seguidores`). La cabecera usa el mismo dato.
- **Componentes del front que se reusan:** `IconoRed`, `Portada` (portada con respaldo), `EtiquetaTipo`, `NOMBRE_RED` (`lib/redes`), `Esqueleto`, `estados` y `useAncho`. La vista Semana del rediseño (`VistaSemana.tsx`) ya pinta portadas grandes con el ícono de la red encima, así que la grilla sigue ese patrón.

**Lo que sigue faltando:**

- `a_publicada()` **descarta** las publicaciones sin alcance o sin interacciones. En el feed tienen que aparecer igual, sin números.
- `GET /api/items/{id}` da 404 para esas mismas publicaciones, así que el panel no puede abrirlas.
- No hay ruta que liste publicaciones sin filtrar por mes, ni que dé seguidores o conteo por red.
- `DetallePanel` lee `?item=` con `getRouteApi('/')` y solo funciona en el calendario. `Layout` también decide el modo del panel mirando `pathname === '/'`.
- `DetallePublicada` siempre pinta alcance, interacciones y la comparación con la mediana. No contempla que falten.
- No hay enlace al post en la red: `Publicada` no trae `url`. `Historia` sí la trae.

## Contrato nuevo (backend)

### `GET /api/feed?cursor=&limite=30`

Publicaciones del comercio, sin historias, de la más nueva a la más vieja. La paginación usa un cursor (fecha + id de la última recibida), así no se repiten ni se pierden posts si entra uno nuevo mientras se navega.

```json
{
  "publicaciones": [
    {
      "id": "uuid",
      "red": "instagram" | "tiktok",
      "formato": "Reel" | "Video" | "Carrusel" | "Foto",   // el mismo `Formato` del calendario, sin «Historia»
      "fecha": "2026-12-01T18:00:00Z",
      "copy": "texto del post",
      "portadaUrl": "https://… (firmada) | null",
      "urlPublicacion": "https://instagram.com/p/… | null",
      "alcance": 1234 | null,
      "interacciones": 56 | null
    }
  ],
  "siguiente": "cursor opaco | null"
}
```

- `formato` sale de `formato_de()`, sin lógica nueva: quedan fuera las historias y los medios desconocidos.
- `alcance` e `interacciones` en `null` si todavía no hay snapshot: nunca se inventan.

### `GET /api/feed/cabecera`

```json
{
  "redes": [
    { "red": "instagram", "username": "rustico_olivas", "perfilUrl": "…", "publicaciones": 54, "seguidores": 571 | null },
    { "red": "tiktok", "username": "…", "perfilUrl": "…", "publicaciones": 12, "seguidores": 320 | null }
  ]
}
```

- `publicaciones` cuenta lo que está en nuestra base, sin historias. Puede ser menos que lo que dice la red si el sync no trajo posts viejos: en la UI se lee «54 publicaciones», sin decir que es el total de la red.
- `seguidores`: el último dato de `snapshots_cuenta()`, el mismo que usa Fidel; `null` si no hay.
- La foto y el nombre siguen saliendo de `/api/yo` (`marca`), no se duplican.

### Cambios a lo que ya existe

- `Publicada`:
  - `alcance` e `interacciones` pasan a aceptar `null`;
  - se suma `urlPublicacion` (opcional).
  El calendario sigue sin mandar publicadas sin métricas: su regla de `a_publicada()` no cambia, solo la del feed y la de `/api/items`.
- `GET /api/items/{id}`: devuelve también las publicaciones sin métricas (con `null`). Las historias siguen dando 404.

Todo pasa por `Datos` (capa con `comercio_id` obligatorio), y el test de acceso cruzado cubre las dos rutas nuevas.

## Fases

### Fase 1 · Backend: rutas del feed (PR en `backend-social-engine`)

1. `Datos.publicaciones_feed(cursor, limite, red)` (orden `publicada_en desc, id desc`) y `Datos.conteo_por_red()`. Los seguidores salen de `snapshots_cuenta()`.
2. `app/api/feed.py` con `GET /api/feed` y `GET /api/feed/cabecera`, más los esquemas.
3. `Publicada` con métricas opcionales y `urlPublicacion`, y `/api/items/{id}` como se describe arriba.
4. Sección «Feed» en `project-docs/CONTRATO-API.md`.
5. Tests:
   - orden, cursor y que no haya repetidos entre páginas;
   - historias excluidas;
   - TikTok sale como `tiktok` y como «Video» (reusa `formato_de`);
   - un post sin snapshot sale con `null` en el feed y en `/api/items`, y sigue sin aparecer en el calendario;
   - acceso cruzado entre comercios;
   - conteo y seguidores de la cabecera.

**Hecho cuando:** `pytest` en verde y el contrato documentado.

### Fase 2 · Front: pantalla `/feed` (PR en `frontend-social-engine`)

1. **Capas:**
   - `domain/feed.ts`: tipos;
   - `api/feed.ts`: `useInfiniteQuery` con el cursor y `useCabeceraFeed`;
   - `mocks/feed.ts` y su handler MSW: datos de ejemplo mezclados, con IG reel/carrusel/foto, TikTok video, posts sin métricas y sin portada.
2. **Ruta `/feed`** en `router.tsx` y acceso desde la cabecera de `Layout.tsx` («Publicaciones», al lado de la marca). La condición de `Layout` que mira `pathname === '/'` para el panel tiene que contemplar `/feed`.
3. **Cabecera:** foto (de `marca`, con iniciales si no hay), nombre y, por cada red, su ícono, @usuario (enlace al perfil), publicaciones y seguidores. Esqueleto mientras carga.
4. **Grilla:**
   - 3 columnas en todas las anchuras, como Instagram, con un espacio chico entre cuadros;
   - cuadros 4:5, la proporción actual de la grilla de Instagram;
   - portada con el componente `Portada` existente, que ya tiene respaldo sin imagen;
   - arriba a la derecha, el ícono del formato: reel de Instagram, video de TikTok o carrusel. Las fotos no llevan ícono, como en Instagram;
   - arriba a la izquierda, el `IconoRed`, igual que en la vista Semana, sobre un fondo semitransparente para que se lea sobre cualquier foto.
   - Al pasar el mouse (solo escritorio), alcance e interacciones si existen.
   - Más posts al llegar al final, con un `IntersectionObserver` y un botón «Cargar más» de respaldo.
   - Estados vacío («Todavía no hay publicaciones sincronizadas») y error con «Reintentar».
5. **Filtro de red** (chips «Todas · Instagram · TikTok») sobre la grilla. Se guarda en la URL (`?red=`) y se filtra en el servidor, con un parámetro `red` opcional en `/api/feed`. Es barato y sirve aunque la cabecera salga completa.
6. **Accesibilidad:** cada cuadro es un `<button>` con `aria-label` («Reel de Instagram del 1 de diciembre») y foco visible.
7. Tests (Vitest + Testing Library + MSW):
   - orden mezclado;
   - íconos de red y formato correctos;
   - paginación;
   - filtro;
   - estados vacío y error;
   - abrir el panel.

**Hecho cuando:** `npm test`, `npm run lint`, `npm run format:check` y `npm run build` en verde, y la pantalla probada a mano en el mock (escritorio y móvil) y contra el backend local con datos reales.

### Fase 3 · Front: panel de detalle desde el feed (puede ir en el mismo PR de la Fase 2 si queda chico)

1. Hacer que `DetallePanel` no dependa de la ruta `/`: que lea la búsqueda con `useSearch({ strict: false })` y navegue relativo a la ruta actual. `/feed` valida su propia búsqueda (`item`, `red`). El calendario sigue igual. Los paneles de programada e idea no se abren desde el feed.
2. `?item=<id>` en `/feed` abre el panel. En móvil se ve como hoja desde abajo y en escritorio como panel lateral, el mismo comportamiento que hoy.
3. `DetallePublicada`:
   - la red ya se muestra, no hay nada que hacer;
   - con métricas en `null` muestra «Sin métricas todavía» y esconde la comparación con la mediana;
   - suma «Ver en Instagram/TikTok» con `urlPublicacion`.
   Un «Video» de TikTok no se compara con la mediana de los Reels (regla R6, ya vigente).
4. Tests: abrir y cerrar desde el feed y Escape. Los tests del panel del calendario siguen pasando sin tocarlos.

## Fuera de alcance

- Traer de Zernio posts que no estén en nuestra base (historial viejo).
- Historias destacadas («Horarios», «Envíos»… de la captura): Zernio no las expone en lo que sincronizamos.
- Pestañas de la cabecera de Instagram (guardados, etiquetados).
- Reproducir videos dentro de la app: el panel muestra la portada y el enlace a la red.

## Riesgos y preguntas abiertas

- **Seguidores:** dependen de que el sync guarde `cuentas_snapshots`. Si en datos reales vienen vacíos, la cabecera muestra solo publicaciones y no se considera un bloqueo.
- **Rendimiento:** con cientos de posts, la paginación de 30 y `loading="lazy"` en las imágenes alcanzan. No hace falta virtualizar.
- **Base de las ramas:** el rediseño del calendario ya está terminado y mergeado (confirmado el 07/12). Las dos ramas salen de `origin/develop` actualizado al momento de construir.
- **Tablero:** al aprobar, agregar en `social-engine/TABLERO.md` (Sin empezar) las tarjetas «Backend · Feed unificado: rutas /api/feed» y «Frontend · Feed unificado: pantalla /feed y panel» con `#agustin #p1`, y registrar la decisión en `decisiones/`.
