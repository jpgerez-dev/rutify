@AGENTS.md

# Rutify

Web app para que **un** personal trainer gestione a sus alumnos y les arme rutinas de gimnasio que se exportan a PDF con imágenes de cada ejercicio. El único usuario es el entrenador; los alumnos NO tienen cuenta (son registros en la base). Uso comercial.

- Interfaz 100% en español (Argentina, voseo: "Ingresá", "Guardá").
- **Mobile-first**: el entrenador la usa sobre todo desde el celular. Áreas táctiles ≥ 44px; probar siempre en 390×844.

## Stack

- Next.js 16 (App Router, `src/`, Turbopack) + React 19 + TypeScript estricto (`noUncheckedIndexedAccess`).
- Tailwind CSS v4 + shadcn/ui (preset radix-nova, componentes en `src/components/ui`; se pueden editar).
- Supabase: Auth (email + contraseña, registro deshabilitado), Postgres con RLS, Storage.
- Zod v4 + react-hook-form (`@hookform/resolvers/zod`).
- PDF: `@react-pdf/renderer`, **generado en el navegador** (ver "Decisiones").
- Drag & drop: `@dnd-kit`.
- Toasts: `sonner`. Tema claro/oscuro: `next-themes`.

## Comandos

```bash
npm run dev          # servidor de desarrollo (http://localhost:3000)
npm run build        # build de producción
npm run typecheck    # next typegen + tsc
npm run lint         # eslint
npm run check        # typecheck + lint

npm run db:link      # vincular el proyecto Supabase (una vez): npx supabase link --project-ref <ref>
npm run db:push      # aplicar migraciones pendientes al proyecto vinculado
npm run db:types     # regenerar src/types/database.ts desde el proyecto vinculado
npm run db:advisors  # chequeos de seguridad/performance de Supabase
npx supabase migration new <nombre>   # crear una migración nueva (nunca inventar el nombre a mano)

npm run seed:ejercicios                        # biblioteca (free-exercise-db + base) para ENTRENADOR_EMAIL
npm run seed:ejercicios -- --email <email>     # para otro usuario (p. ej. el temporal de las pruebas)
npm run seed:ejercicios -- --sin-imagenes      # solo filas (las imágenes ya están en Storage)
```

No hay Docker: se desarrolla contra un **proyecto Supabase cloud de desarrollo**. La CLI v3 apunta a local por defecto, por eso los scripts usan `--remote`. El plan gratis **pausa el proyecto tras ~7 días sin uso**: si la CLI o el seed dan `fetch failed` o el dominio `*.supabase.co` no resuelve, `npx supabase projects list` muestra `INACTIVE` y hay que restaurarlo desde el dashboard.

## Estructura

```
src/
  proxy.ts                 # (ex middleware) refresca la sesión y redirige a /login
  app/(auth)/login         # pública
  app/(app)/...            # privada: layout con requerirUsuario() + navegación
  modulos/<dominio>/       # alumnos, ejercicios, rutinas, configuracion, auth, pdf
    esquemas.ts            # Zod (compartido form ↔ action)
    acciones.ts            # 'use server' → ResultadoAccion
    consultas.ts           # lecturas server-only
    componentes/
  components/ui            # shadcn
  components/layout        # navegación, encabezados, estados vacíos
  lib/supabase/            # client.ts (navegador), server.ts, proxy.ts
  lib/auth.ts              # requerirUsuario() redirige; obtenerUsuario() da null (DAL, usa getClaims)
  app/api/                 # Route Handlers (solo lecturas que el cliente pide aparte)
  lib/acciones.ts          # ResultadoAccion, exito/fallo, mensajeErrorBD
  types/database.ts        # GENERADO con npm run db:types
supabase/migrations        # SQL versionado
scripts/                   # seed de ejercicios (free-exercise-db)
```

## Convenciones

- **Código, tablas, columnas, archivos y funciones en español**, consistentes (`alumnos`, `rutina_dias`, `crearAlumno`, `esquemaAlumno`). Las librerías y las palabras reservadas quedan como son.
- **Componentes de servidor por defecto**; `"use client"` solo donde hay interacción.
- **Mutaciones con Server Actions** en `modulos/<dominio>/acciones.ts`. Cada acción:
  1. valida con el mismo esquema Zod del formulario (`safeParse` → `falloValidacion`),
  2. usa `crearClienteServidor()` (RLS hace la autorización; nunca la secret key en la app),
  3. devuelve `ResultadoAccion` (`exito(datos)` / `fallo(mensaje)`), nunca tira errores al cliente,
  4. llama a `revalidatePath` de lo que cambió.
- **Formularios**: react-hook-form + zodResolver, `useTransition` para el estado "pendiente", botón deshabilitado con spinner mientras guarda, errores por campo (`FieldError`) y error general en un toast o alerta. Todos los formularios manejan carga y error.
- Formularios largos: `handleSubmit(onValid, onInvalid)` con toast y scroll al primer `[data-invalid="true"]`. react-hook-form solo enfoca campos con `ref`: un `Controller` sin ref (chips, selectores) deja el error fuera de pantalla en el celular y el botón "no hace nada".
- Una Server Action llamada desde el cliente puede tirar aunque la acción nunca tire: sin conexión, o por un deploy con la página abierta (el id de la acción cambia). En flujos que suben archivos antes (ejercicio): `try/catch` con `unstable_rethrow(error)` primero (deja pasar los `redirect`) y `unstable_isUnrecognizedActionError(error)` para pedir que recargue. Errores de Storage → `mensajeErrorSubida()` (`lib/storage.ts`), con un código corto al final.
- Lecturas en Server Components llamando a `requerirUsuario()` primero (si no hay sesión, redirige).
- Route Handlers (`app/api/*`): `obtenerUsuario()` y 401 si es null; el proxy ya responde 401 JSON (no redirect) a `/api/*` sin sesión.
- UI optimista: `useOptimistic` + `useTransition`; si la acción falla, el estado vuelve solo y se avisa con un toast. Un `setState` que tiene que verse antes del primer `await` va afuera de la transición.
- react-hook-form: `formState.isDirty` (y el resto de `formState`) solo se calcula si se lee durante el render; para saber si algo cambió dentro del submit, comparar con los valores originales.
- Cualquier `revalidatePath` en una acción re-renderiza la página actual en la misma respuesta: al borrar lo que muestra la página, navegar con `router.replace` dentro de la misma transición.
- Listas largas: `useRenderIncremental` (`lib/render-incremental.ts`) renderiza de a 40.
- Errores de Postgres → `mensajeErrorBD()`; nunca mostrar mensajes crudos de la base.
- Textos de UI en español rioplatense, cortos y claros.

## Base de datos

- Toda tabla tiene `entrenador_id uuid not null default auth.uid()` y una política RLS `for all to authenticated` con `(select auth.uid()) = entrenador_id` en `using` y `with check`. No hace falta mandar `entrenador_id` desde la app.
- Las FK entre tablas propias son **compuestas** `(x_id, entrenador_id)` para que nunca se crucen datos de distintos entrenadores.
- Las tablas nuevas NO se exponen solas a la Data API: cada migración debe hacer `grant ... to authenticated` (y `service_role` si un script la usa) y `revoke ... from anon`.
- Funciones SQL: `security invoker` y `set search_path = ''`. Nunca `security definer` para "arreglar" un permiso.
- `configuracion`: una fila por entrenador (PK `entrenador_id`). Se crea la primera vez que guarda: `upsert(..., { onConflict: "entrenador_id" })` sin mandar el id (lo pone el default). Es lo que arma el encabezado y el cierre del PDF.
- `rutinas.alumno_id` null = plantilla (`es_plantilla` es una columna generada).
- Fechas sin hora ("YYYY-MM-DD") con los helpers de `lib/fechas.ts` (UTC, sin corrimientos). "Hoy" siempre con `hoyISO()` (Argentina). El estado de una rutina (próxima, semana N de M, terminada) y el orden del historial del alumno salen de `modulos/rutinas/estado.ts`: la "actual" es la última que ya empezó.
- `orden` en `rutina_dias` y `rutina_ejercicios` es único y `deferrable`: reordenar con `reordenar_dias` / `reordenar_ejercicios` (RPC).
- Duplicar o crear desde plantilla: RPC `duplicar_rutina(p_rutina_id, p_alumno_id?, p_nombre?, p_fecha_inicio?)`. La copia guarda `origen_id` (FK compuesta, `on delete set null (origen_id)`). La fecha la manda la app (`hoyISO()`): la base está en UTC y `current_date` da "mañana" a la noche en Argentina.
- Después de cada migración: `npm run db:push && npm run db:types && npm run db:advisors`.

## Storage

- Buckets públicos de lectura: `ejercicios` y `marca`. En la base se guarda el **path**, no la URL.
- Paths: `dataset/<id_externo>/{0,1}.jpg` (seed), `<uid>/<ejercicio_id>/{inicio,fin}-<timestamp>.jpg` (propios), `<uid>/logo-<timestamp>.{jpg,png}` (bucket `marca`). Las fotos propias y el logo cambian de nombre en cada subida para que el CDN nunca sirva una versión vieja; la acción borra el anterior. Se suben desde el navegador y la acción solo acepta paths nuevos de la carpeta propia.
- Escritura solo dentro de la carpeta `<uid>/` (políticas en `storage.objects`).
- Imágenes siempre en **JPEG/PNG redimensionado (~600px)**: react-pdf no soporta WebP y el PDF tiene que ser liviano para WhatsApp. Las fotos propias y el logo se redimensionan en el navegador antes de subir (`lib/imagenes-navegador.ts`); el logo queda en PNG solo si tiene transparencia.
- `prepararImagen` decodifica con `<img>` + `decode()`, que respeta la orientación EXIF. `createImageBitmap` queda de plan B y sin opciones: `imageOrientation: "from-image"` recién existe desde Safari 16. HEIC: Safari (iOS 17+) lo abre solo; si el navegador no puede (Chrome en Android o en la compu), se convierte con `heic2any`, un `import()` de ~1,3 MB que solo se baja en ese caso. Se reconoce por tipo, extensión o firma (`ftyp`), porque a veces llega sin `type`. Los inputs aceptan `image/*,.heic,.heif` y se vacían recién después de leer el archivo.

## Decisiones

- `cacheComponents` desactivado: todo depende de la sesión y Cache Components exige runtime Node (complica Cloudflare Workers).
- Nada exclusivo de Vercel (su plan gratis no permite uso comercial): `images.unoptimized`, sin ISR ni Edge Config. Deploy en Netlify (ver "Deploy"). Se descartó Cloudflare porque `proxy.ts` (Node) es experimental en `@opennextjs/cloudflare` y el plan gratis corta a 10 ms de CPU por request.
- PDF en el cliente: portable a cualquier hosting y permite compartir con la Web Share API (WhatsApp). `modulos/pdf/`: `datos.ts` arma los datos en el servidor (sin URLs), `generar.tsx` se carga con `import()` recién al tocar el botón (react-pdf pesa), baja las imágenes de Storage y las achica a 360 px (JPEG 0,78) en un canvas antes de pasarlas al documento. Compartir va en dos toques (generar → "Compartir"): iOS exige que `navigator.share` salga directo de un gesto.
- react-pdf (`documento.tsx`): fuente Helvetica (estándar, no se embebe). Un `lineHeight` sin unidad se convierte a puntos con el `fontSize` del mismo estilo y se hereda así; en `<Page>` hace que no se dibujen los elementos `fixed` (el pie), por eso va en una `View` contenedora. `minPresenceAhead` no sirve en el primer hijo: para que un título no quede solo al pie de la página se agrupa con su primer elemento en un `View wrap={false}`.
- PDF por hojas: cada día es un `<Page>` propio (arranca en hoja nueva; el día 1 va debajo del encabezado de la rutina) y las progresiones van en otro al final. Si un día ocupa más de una hoja, las siguientes repiten el título con "(cont.)": un `View fixed` con `render` (`crearSeguimiento` en `documento.tsx`). Al calcular los cortes, `render` recibe solo `pageNumber` (`subPageNumber` es undefined). En la pasada final se llama hoja por hoja y en el orden del árbol, y el bloque que abre la sección anota en qué hoja quedó, porque el día 1 puede pasar entero a la segunda. Un `wrap={false}` más alto que la hoja no pasa a la siguiente: se sale por abajo y se pierde lo que queda afuera. Por eso un bloque con mucho texto libre se deja cortar (`RENGLONES_POR_BLOQUE`). El texto de cierre va pegado al último elemento. Todo esto vale para el motor de paginación clásico de react-pdf 4.9; si algún día se activa `experimentalPagination`, hay que volver a probarlo. Para revisar cambios: renderizar `DocumentoRutina` en Node (`renderToBuffer`) y mirar las hojas.
- Biblioteca de ejercicios (~890) filtrada en el cliente, la misma en la biblioteca y en el constructor (`modulos/ejercicios/filtros.ts`). PostgREST corta en 1000 filas: las lecturas de tablas grandes se paginan con `.range()`.
- Búsqueda (`modulos/ejercicios/busqueda.ts`): índice armado una vez por lista (`indexarEjercicios`) con nombre en español, en inglés, `alias` y `alias_base`; músculos y equipamiento cuentan menos. Sin tildes ni mayúsculas, en cualquier orden, ignorando "de/con/en…". Cada palabra coincide exacta, en singular/plural, como prefijo (mientras se tipea), por un sinónimo (`SINONIMOS`: gemelos/pantorrillas, polea/cable…), con un error de tipeo (Damerau-Levenshtein; 1 hasta 6 letras, 2 desde 7) o como parte de una palabra. Orden: nivel 1 (el nombre empieza con la búsqueda), 2 (todas las palabras en un mismo nombre), 3 (el resto: sinónimos, errores, músculos); dentro de cada nivel primero los favoritos, después el puntaje. Para que un nombre "corto" gane (buscar "sentadilla" → "Sentadilla con barra"), se le da ese alias exacto en `alias-es.json`.
- Otros nombres: `alias` los carga el entrenador en el formulario ("Otros nombres", separados por coma, hasta 20); `alias_base` los pone el seed desde `scripts/datos/alias-es.json` (nombres de gimnasio argentinos) y los vuelve a sincronizar en cada corrida, sin tocar `alias`. Las traducciones corregidas van en `scripts/datos/nombres-es-correcciones.json` (`{ antes, despues }`): el seed solo cambia las filas que todavía tienen el nombre viejo.
- Ejercicios: cada entrenador tiene su copia de la biblioteca (filas con `id_externo`); las imágenes del dataset se comparten. Los nombres se tradujeron a mano (`scripts/datos/nombres-es.json`); las instrucciones del dataset quedan en inglés y el entrenador las escribe en español al editar (`instrucciones_es`). Los del dataset no se eliminan, se archivan (si no, volverían con el seed). Claves de músculos/equipo/categoría en inglés en la base, etiquetas en `src/lib/etiquetas.ts`. Para crear un ejercicio solo el nombre es obligatorio: fotos, músculos y detalles se completan después. El alta reusa el id generado en el navegador, así que un reintento después de una respuesta perdida no duplica (`crearEjercicio` toma el 23505 del mismo ejercicio como éxito).
- Constructor de rutinas con guardado por operación (sin botón "Guardar" global). Cada cambio es una `Operacion` (`componentes/constructor/contexto.ts`) que se aplica al instante con `useOptimistic` y después llama a su acción. Los ejercicios recién agregados tienen un id provisorio (no se editan ni arrastran hasta que responde el servidor). Reordenar: @dnd-kit con handle (`touch-none`) y teclado.
- El selector de ejercicios del constructor pide la biblioteca a `/api/ejercicios` (una vez, se renueva pasado un minuto) en vez de mandarla en el RSC de la página: si no, viajaría en cada refresco tras cada operación.
- Deslizar el dedo a los costados pasa a la sección vecina de la barra inferior (`components/layout/deslizar-secciones.ts`), solo en las páginas principales (las de detalle no). No arranca sobre campos de texto, `[data-sin-gestos]`, contenedores con scroll horizontal ni a menos de 24 px del borde (el "atrás" del sistema), ni con un diálogo, drawer o menú abierto. Un formulario con cambios sin guardar se marca con `data-cambios-sin-guardar` para bloquearlo. La animación usa `html[data-gesto]` en `globals.css` y respeta `prefers-reduced-motion`.

## Deploy

- **Netlify**, plan gratis, conectado al repo de GitHub: cada merge a `main` se publica solo. Los PR generan un *Deploy Preview* (gratis) para probar en el celular antes de mergear; usa la misma base, o sea datos reales.
- `netlify.toml`: build y Node 22. El adaptador de Next (OpenNext) no se fija: Netlify lo actualiza en cada build. `proxy.ts` corre como Edge Function (sin `fs` ni addons nativos).
- Variables en la UI de Netlify: solo `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (se incrustan en el build: si cambian, hay que redeployar). La secret key **nunca** va a Netlify.
- Una sola base de Supabase (`Rutify`, sa-east-1) para desarrollo y producción: las migraciones se aplican directo sobre datos reales. Las pruebas E2E usan usuarios temporales (RLS los aísla) y se borran al final.
- Supabase Auth: registro deshabilitado (verificar con `GET <url>/auth/v1/settings` → `disable_signup: true`) y "Site URL" = la URL de Netlify.
- Plan gratis de Netlify: 300 créditos/mes; cada deploy de producción gasta 15 (~20 por mes). Las funciones corren en Ohio (elegir São Paulo requiere plan Pro): si se siente lento, es lo primero a mirar.
- El plan gratis agrega el cartel "Powered by Netlify" (iframe fijo abajo a la derecha, ~197×64 px) que tapa Ejercicios y Ajustes en la barra inferior del celular. No se oculta (son las condiciones del plan): por eso existe el gesto de deslizar.

## Variables de entorno

Ver `.env.example`. `NEXT_PUBLIC_*` llega al navegador; `SUPABASE_SECRET_KEY` solo para scripts locales, jamás en la app ni con prefijo `NEXT_PUBLIC_`.

## Estado

| Etapa | Tema | Estado |
|---|---|---|
| 1 | Setup, Supabase, login y layout | ✅ Hecha (mergeada en `main`) |
| 2 | ABM de alumnos | ✅ Hecha (mergeada en `main`) |
| 3 | Biblioteca de ejercicios + seed de free-exercise-db | ✅ Hecha (mergeada en `main`) |
| 4 | Constructor de rutinas | ✅ Hecha (mergeada en `main`) |
| 5 | Duplicar rutina y plantillas | ✅ Hecha (mergeada en `main`) |
| 6 | Ficha del alumno con historial de rutinas | ✅ Hecha (mergeada en `main`) |
| 7 | PDF | ✅ Hecha (mergeada en `main`) |
| 8 | Configuración del entrenador | ✅ Hecha (mergeada en `main`) |
| 9 | Deploy en Netlify | ✅ Hecha (mergeada en `main`) |
| 10 | Deslizar entre secciones | ✅ Hecha (mergeada en `main`) |
| — | Feedback de diciembre: alta de ejercicios, PDF por día, búsqueda con alias, ejercicios base | ✅ Hecho en la rama `fix/feedback-diciembre` (migración y seed ya aplicados; falta el PR) |

## Flujo de trabajo

- Se avanza por etapas, **una rama por etapa** (`etapa-N-<tema>`) creada desde `main` actualizado.
- **Claude solo commitea en la rama de la etapa.** No hace push, no abre PRs, no mergea ni usa `gh`: el usuario hace el push, abre el PR y lo mergea desde GitHub.
- Commits **sin `Co-Authored-By` ni ninguna atribución** (configurado en `.claude/settings.json`).
- Al terminar cada etapa: `npm run check && npm run build`, prueba en el navegador en viewport mobile, commit y lista de qué probar a mano.
- Para pruebas E2E usar `npm run build && npx next start -p 3100`.
- Pruebas con Playwright: si la ventana del navegador queda tapada, Chrome frena el render y las acciones dan timeout → `page.bringToFront()`. Usar un usuario temporal creado con la Admin API (secret key) y borrarlo al final (sus datos se borran en cascada).
- Playwright y la carga de las páginas de `(app)`:
  - El contenido llega oculto detrás de `loading.tsx` y se revela recién un momento después del `load`. Playwright encuentra los elementos pero no puede enfocarlos, y lo que tipea va al `body`.
  - Antes de tocar algo, esperar a que se vea y a que React lo haya hidratado: el nodo tiene una clave `__reactFiber…`.
  - `networkidle` no sirve después del login (es una navegación del lado del cliente).
  - Las fotos se eligen como el usuario: tocar el botón y usar el evento `filechooser`.
  - Lo que el usuario tipea antes de hidratar no se pierde: React 19 lo reaplica solo.
- Supabase-js: en un insert de varias filas, las columnas que faltan en alguna fila llegan como NULL (no toman el default). Mandar todas las columnas en todas las filas.
- Fuente de ejercicios: free-exercise-db (github.com/yuhonas/free-exercise-db, Unlicense). Imágenes copiadas a Storage, nunca hotlink.
- Ejercicios base (`scripts/datos/ejercicios-base.json`): máquinas que el dataset no trae (péndulo, hack inversa, prensa horizontal…), con `id_externo` "rutify-…", sin fotos ni instrucciones. Se cargan con el mismo seed y se tratan como los del dataset (`es_propio = false`: se archivan, no se borran). El `id_externo` no se cambia nunca: es lo que hace que el seed no los duplique. Si el entrenador ya creó uno propio con el mismo nombre (o uno de sus otros nombres), el seed no lo agrega y lo avisa. Antes de sumar uno, buscar en el dataset si ya existe con otro nombre: muchas veces falta un alias, no el ejercicio.
