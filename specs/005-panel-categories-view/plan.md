# Plan 005 — Gestión de categorías y selector en productos

## Objetivo técnico

Implementar en `panel-web` (Angular 21, SPA standalone, TypeScript estricto) dos capacidades relacionadas con las categorías del catálogo del vendedor:

- Una vista autenticada **Categorías** en `/categories` para listar, crear, renombrar y eliminar las categorías de la cuenta, con estados de carga, vacío, error y confirmación, y con cada categoría representada como grupo colapsable abierto por defecto y operable por teclado.
- Un **selector de categoría con autocomplete** en el alta y la edición de producto que permita elegir una categoría existente, escribir una nueva, limpiar la selección y enviar `categoryId`, `categoryName` o ninguno según corresponda.

El panel consume exclusivamente `fes-panel-api` (`/panel/categories` y `/panel/catalog/products`) con la cookie de sesión `fes_session`; no persiste categorías, no implementa reglas de dominio y no llama a `fes-catalog-api`. Se conserva el comportamiento existente de alta y edición de productos con y sin sesión, salvo la incorporación del selector.

**Skills/reglas aplicadas:** `AGENTS.md`, `/admin-ui-arquitecture` (shell, navegación, `views/`, `core/` por categoría, `PageLayout`, acciones responsivas, foco con inset rings, componentes de vista bajo `views/<view>/components/`), `/angular-developer` (standalone, signals, `HttpClient` como Observables, formularios reactivos v21, combobox accesible, `CanDeactivateFn` no aplica aquí, Vitest) y `/ui-ux-pro-max` (contraste, objetivos táctiles ≥ 44 px, estados no dependientes solo del color, teclado, responsive desde 320 px, CSS legible).

**Dependencias:** no se agregan librerías. Se reutilizan `@angular/forms`, `@angular/common`, `rxjs`, `lucide-angular`, `PageLayout`, `ConfirmDialog`, `FloatingMenu`, `ToastService`/`ToastOutlet`, la sesión y los patrones de recuperación 401 y acceso HTTP ya existentes.

**Cubre:** RF-1 … RF-65 de la spec 005 (ver matriz de trazabilidad al final).

## Historias cubiertas

- H1 → listar y ver las categorías del vendedor con estados de carga, vacío, error y reintento (RF-6 … RF-13, RF-64, RF-65).
- H2 → crear una categoría con validación de nombre y confirmación (RF-14 … RF-25).
- H3 → renombrar una categoría, cancelar y resolver conflictos de nombre (RF-26 … RF-34).
- H4 → eliminar una categoría con confirmación que advierta sobre los productos (RF-35 … RF-44).
- H5 → elegir una categoría existente desde el selector de producto (RF-45 … RF-47, RF-50, RF-53, RF-54).
- H6 → escribir una categoría nueva desde el selector del producto (RF-48, RF-51, RF-57).
- H7 → producto sin categoría (RF-49, RF-52).
- H8 → estados de carga, vacío, error y confirmación en la gestión de categorías (RF-10 … RF-13, RF-21, RF-24, RF-29, RF-30, RF-41, RF-42).
- Acceso, navegación, frontera y sesión → RF-1 … RF-5, RF-55, RF-56, RF-58 … RF-63.

## Estado actual del proyecto (as-built relevante)

- **Shell y navegación:** `src/app/app.ts` / `app.html` muestran la navegación en el aside de escritorio y en el menú móvil; «Mi tienda» aparece dentro de `@if (session.authenticated())`. `app.routes.ts` usa `loadComponent()` para las vistas y `title` en español.
- **Sesión:** `core/services/session/session.ts` expone `authenticated()`, `profile()`, `notice()`, `enterWithGoogle()` (con `return_to`) y `logout()`. `app.config.ts` hidrata la sesión antes de renderizar.
- **Layout:** `core/layouts/page-layout` (`PageLayout`, selector `app-page-layout`) provee `[pageTitle]`, `[pageActions]`, `[appPageHeaderContent]`, `[appPageHeaderFooter]`, contenido y `[pageFooter]` con `[footer]="true"`. Reglas: acciones primarias en `[pageActions]` en `sm+`; en listados móviles, `FloatingMenu` (`sm:hidden`) con spacer inferior; en formularios móviles, `[pageFooter]` al 50%.
- **Catálogo:** `core/services/catalog/catalog.ts` (`Catalog`) es la fuente de verdad del listado; `panel-catalog.ts` (`PanelCatalog`) construye `${environment.apiBaseUrl}/panel/catalog` con `withCredentials: true` y `FormData` para crear/actualizar; `catalog-recovery.ts` (`CatalogRecovery`) recuerda una `PendingCatalogOperation` en `sessionStorage` y la reintenta tras 401. `Catalog.fail()` detecta `status === 401`, recuerda la operación y llama `session.enterWithGoogle()`.
- **Modelos de producto:** `core/models/catalog-product.ts` define `CatalogProduct`, `EditableProduct` y `ServerProduct`; todavía no incluyen categoría.
- **Vista de producto:** `views/catalog-form/catalog-form.ts` / `.html` usa `ReactiveFormsModule`, `Select`, `ImageSelector`, `PageLayout`, `saving`, `saveError` y navega a `/catalog?guardado=producto` tras guardar. `CatalogFormView` ya calcula `localProduct()` y `authenticated()`.
- **Estilos:** Tailwind v4, tema Admin UI oscuro, tokens `accent`, `border`, `muted`, `destructive`, `foreground`, `ring`, foco `focus-visible:inset-ring-2`; CSS legible (una declaración por línea).
- **Pruebas:** Vitest con `TestBed`, `provideHttpClientTesting`/`HttpTestingController`, `provideRouter` y `vi.fn`; `npm run verify` ejecuta lint, cobertura con umbral y build.

### Contrato cross-repo relevante

- `fes-panel-api` (spec 005 propia) expone `GET/POST/PUT/DELETE /panel/categories` como frontera autenticada que fija el `ownerAccountId` de la sesión y reenvía cuerpo y `Content-Type` a `fes-catalog-api`; no persiste ni valida reglas de dominio.
- `fes-catalog-api` (spec 007 propia) es la fuente de verdad: categorías `{ id, name }`; unicidad por cuenta ignorando mayúsculas; `POST` con nombre existente devuelve la categoría existente sin duplicar; `PUT` rechaza nombre duplicado; `DELETE` deja los productos sin categoría; los productos exponen `category: { id, name } | null` y aceptan `categoryId`/`categoryName` en alta/edición (con prioridad a `categoryId`).
- Este plan **no** modifica `panel-api` ni `catalog-api`; el mapeo del contrato queda aislado en los servicios HTTP del panel.

## Decisiones de arquitectura

### 1. Modelos, constantes y utilidades de categoría

- **Decisión:** crear `core/models/category.ts` con:
  ```ts
  export interface Category {
    id: string;
    name: string;
  }
  ```
  Extender `core/models/catalog-product.ts`:
  - `CatalogProduct` añade `category: Category | null`.
  - `EditableProduct` añade `categoryId?: string` y `categoryName?: string`.
  - `ServerProduct` acepta `category?: Category | null` en la respuesta.
  Crear `core/constants/category-limits.ts` con `CATEGORY_NAME_MAX_LENGTH = 30` y `core/models/pending-category-operation.ts` con las intenciones pendientes de categorías. Crear `core/utils/category-name.ts` con funciones puras: `normalizeCategoryName(name)` (`trim`), `isBlankCategoryName(name)` (vacío tras `trim`), `isCategoryNameTooLong(name)` (longitud tras `trim` > 30), `matchesCategoryName(name, term)` (contiene ignorando mayúsculas y espacios exteriores), `categoryNamesEqual(a, b)` (comparación ignorando mayúsculas y espacios exteriores) y `sortCategoriesByName(categories)` (orden alfabético ascendente ignorando mayúsculas con `localeCompare` sensible a idioma/base).
- **Motivo:** el modelo y las reglas de presentación deben ser únicos y testeables; la vista, el estado y el selector comparten exactamente las mismas reglas de normalización, coincidencia y orden (RF-9, RF-17, RF-22, RF-32, RF-46).
- **Cubre:** RF-9, RF-15, RF-16, RF-17, RF-22, RF-32, RF-46, RF-53.

### 2. Frontera HTTP `PanelCategories` y extensión de `PanelCatalog`

- **Decisión:** crear `core/services/categories/panel-categories.ts` (`PanelCategories`) como único punto que conoce `${environment.apiBaseUrl}/panel/categories`:
  - `list(): Observable<Category[]>` → `GET /panel/categories` con `withCredentials: true`.
  - `create(name: string): Observable<Category>` → `POST /panel/categories` con cuerpo JSON `{ name }` y `withCredentials: true`.
  - `rename(id: string, name: string): Observable<Category>` → `PUT /panel/categories/{id}` con cuerpo JSON `{ name }` y `withCredentials: true`.
  - `remove(id: string): Observable<void>` → `DELETE /panel/categories/{id}` con `withCredentials: true`.
  Extender `PanelCatalog`:
  - `ServerProduct` → `CatalogProduct` mapea `category: product.category ?? null`.
  - `toFormData` agrega `categoryId` solo si `product.categoryId` tiene valor y `categoryName` solo si `product.categoryName` tiene valor; nunca envía ambos si el estado de la vista es coherente.
  - Las respuestas de producto conservan `category` para reflejar la categoría resultante.
- **Motivo:** respeta la frontera única `fes-panel-api` (RF-58, RF-59), concentra URLs/cuerpos en servicios HTTP y mantiene el formato exacto del contrato aislado. El panel no persiste ni valida dominio (RF-62); la validación de UX del nombre se hace en la vista/estado antes de enviar, pero la fuente de verdad sigue siendo `catalog-api`.
- **Cubre:** RF-6, RF-18, RF-27, RF-39, RF-50, RF-51, RF-52, RF-53, RF-58, RF-59, RF-62.

### 3. Estado de categorías `CategoriesStore`

- **Decisión:** crear `core/services/categories/categories-store.ts` (`CategoriesStore`, `providedIn: 'root'`) como fuente de verdad en memoria de la lista de categorías, compartida por la vista de Categorías y el selector del formulario de producto:
  - Signals de lectura: `categories`, `sortedCategories = computed(() => sortCategoriesByName(categories()))`, `loading`, `loadError`, `creating`, `updatingId`, `deletingId`.
  - Acciones: `load()`, `retry()`, `create(name): Observable<Category>`, `rename(id, name): Observable<Category>`, `remove(id): Observable<void>`, `upsert(category)`.
  - `load()` limpia `loadError`, activa `loading` y llama `PanelCategories.list()`; éxito reemplaza la lista; error deja `loadError` con mensaje en español («No pudimos cargar tus categorías. Intentá de nuevo.») y `loading = false`.
  - `create` normaliza el nombre, activa `creating` (impide envíos duplicados, RF-19), llama `POST`; en éxito hace `upsert` por `id` y elimina cualquier entrada con el mismo nombre ignorando mayúsculas para no duplicar (RF-20, RF-22, RF-23); en error conserva el estado y propaga el error para que la vista muestre el mensaje y conserve el nombre (RF-24, RF-25).
  - `rename` activa `updatingId` (RF-34), llama `PUT`; éxito reemplaza por `id` y el `computed` reordena (RF-28); error propaga para conservar nombre y mostrar mensaje (RF-30, RF-31). El conflicto de nombre se valida en la vista antes de enviar (RF-32) y cualquier rechazo del backend se muestra igualmente en español.
  - `remove` activa `deletingId` (RF-44), llama `DELETE`; éxito quita por `id` (RF-40); error conserva la categoría y propaga (RF-42, RF-43).
  - `upsert` agrega o reemplaza por `id`, usado también tras guardar un producto con categoría nueva (RF-57).
- **Motivo:** una sola lista ordenada y compartida evita duplicar estado y garantiza que la vista y las sugerencias usen el mismo orden A-Z ignorando mayúsculas (RF-9). Los indicadores de operación en curso bloquean reenvíos desde la UI y desde el estado.
- **Cubre:** RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-18 … RF-25, RF-27 … RF-34, RF-39 … RF-44, RF-57.

### 4. Recuperación ante 401 para categorías y productos

- **Decisión:** crear `core/services/categories/category-recovery.ts` (`CategoryRecovery`) con el patrón de `CatalogRecovery`: recuerda en `sessionStorage` (`core/constants/category-storage-keys.ts`, clave `fes.categories.pending-operation`) una `PendingCategoryOperation { kind: 'create' | 'update' | 'delete'; categoryId?: string; name?: string }`, la reintenta una sola vez cuando `Session.authenticated()` vuelve a ser verdadera y la limpia tanto en éxito como en error. `CategoriesStore` detecta `HttpErrorResponse.status === 401` en `create`/`rename`/`remove`, recuerda la intención, llama `Session.enterWithGoogle()` y propaga el error; un `effect` con `session.authenticated()` ejecuta `resumeIfPending` y recarga la lista tras el reintento.
- El guardado de producto ya pasa por `Catalog.fail()` → `CatalogRecovery.remember({ kind: 'save', payload: EditableProduct })` → `Session.enterWithGoogle()`; el payload de `EditableProduct` ahora incluye `categoryId`/`categoryName`, por lo que el reintento conserva la categoría (RF-60). No se crea un interceptor circular ni autenticación nueva.
- **Motivo:** cumple RF-60 sin duplicar lógica de login ni romper la recuperación existente del catálogo; el reintento es único y no genera bucles.
- **Cubre:** RF-60, RF-61.

### 5. Ruta, navegación y compuerta de sesión

- **Decisión:** registrar en `app.routes.ts` la ruta perezosa:
  ```ts
  {
    path: 'categories',
    loadComponent: () =>
      import('./views/categories/categories').then((module) => module.CategoriesView),
    title: 'Categorías | Friendly E-Shop',
  }
  ```
  Agregar en `app.html` (menú móvil y aside de escritorio) un enlace «Categorías» con icono Lucide (por ejemplo `Tags`), `routerLink="/categories"`, `routerLinkActive`, dentro de `@if (session.authenticated())`, con el mismo tratamiento de colapso del aside (`aria-label`/`title` cuando está colapsado). En `CategoriesView`, si `!authenticated()` no se llama a la API ni se renderiza la gestión; se muestra un mensaje en español indicando que se requiere iniciar sesión para gestionar categorías y el botón «Entrar con Google» (`session.enterWithGoogle()`), reutilizando el patrón de `ShopView`.
- **Motivo:** RF-1 … RF-5; la navegación es chrome global (`App`), no se duplica el shell en la vista y no se añade autenticación nueva.
- **Cubre:** RF-1, RF-2, RF-3, RF-4, RF-5, RF-63.

### 6. Vista `CategoriesView`: estructura, estados y grupos colapsables

- **Decisión:** crear `views/categories/categories.ts` / `.html` / `.spec.ts` con host `flex min-h-0 flex-1 flex-col` y `PageLayout`:
  - `[pageTitle]`: kicker «Catálogo» y título «Categorías».
  - `[pageActions]` (`sm+`) y `FloatingMenu` (`sm:hidden` con spacer `h-16 sm:hidden`): acción primaria «Nueva categoría» que enfoca/abre el formulario de creación (mismo patrón responsive del catálogo); no se duplican acciones por breakpoint.
  - Con sesión, `ngOnInit` llama `store.load()`; estados: carga (`role="status"` + `aria-busy`), error con «Reintentar» (`store.retry()`, RF-10 … RF-12), vacío con texto en español y oferta de crear la primera categoría (RF-13).
  - Cada categoría se renderiza como grupo colapsable (`<section>`/`<article>`) abierto por defecto: el estado `collapsedIds = signal<ReadonlySet<string>>(new Set())` considera expandida toda categoría ausente del set; cada grupo tiene un `<button type="button">` con el nombre, icono `ChevronDown`/`ChevronUp`, `aria-expanded`, `aria-controls` y `id` del panel; el panel tiene `id` y se oculta/colapsa cuando está cerrado (`hidden`/`inert` coherentes). Al activar el botón se alterna el id en `collapsedIds` (RF-64, RF-65). Es teclado-accesible por ser un control nativo y tiene foco visible.
  - Dentro de cada grupo se muestran las acciones de editar y eliminar como controles solo-icono con `aria-label` y `title` («Editar categoría», «Eliminar categoría») y el formulario de edición cuando está activo (RF-26, RF-35, NFR).
- **Motivo:** RF-64/RF-65 son requisitos explícitos; el patrón de grupos con `aria-expanded`/`aria-controls` es accesible, responsive desde 320 px y conserva el lenguaje visual del panel.
- **Cubre:** RF-2, RF-7, RF-8, RF-10, RF-11, RF-12, RF-13, RF-26, RF-35, RF-64, RF-65 y NFR de accesibilidad/idioma.

### 7. Crear categoría en la vista

- **Decisión:** formulario de creación con control reactivo `name` (o control equivalente con validación síncrona) y validador propio que:
  - recorta espacios exteriores antes de evaluar y enviar (RF-17),
  - rechaza vacío o solo espacios con mensaje en español (RF-15, RF-16),
  - rechaza más de 30 caracteres tras el recorte con mensaje en español (RF-17).
  Al confirmar: si es inválido, marca tocado y no envía; si es válido, llama `CategoriesStore.create(nombreRecortado)` con el botón deshabilitado mientras `creating()` (RF-18, RF-19). Éxito: el listado ordenado muestra la categoría resultante (nueva o existente si el backend reutilizó una), se muestra confirmación en español con `role="status"`/toast, se limpia el campo y se expande/abre la categoría resultante (RF-20 … RF-23). Error: se muestra mensaje en español con `role="alert"` y se conserva el nombre ingresado (RF-24, RF-25). El estado vacío ofrece crear la primera categoría enfocando el formulario (RF-13).
- **Motivo:** centraliza la validación de RF-15 … RF-17 en una utilidad y deja la creación en el dominio del backend; el `upsert` del store evita duplicados en la lista.
- **Cubre:** RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25.

### 8. Editar categoría en la vista

- **Decisión:** cada grupo ofrece edición inline: al elegir «Editar categoría» se abre el formulario del grupo (si estaba colapsado, se expande) con el nombre actual precargado y botones «Guardar»/«Cancelar».
  - Validación idéntica a la creación (trim, no vacío/solo espacios, máximo 30 tras trim) y mensajes en español.
  - Al guardar, si el nombre normalizado coincide ignorando mayúsculas con otra categoría del vendedor (`categoryNamesEqual`, excluyendo el mismo `id`), no se envía la solicitud y se muestra un error en español (RF-32).
  - Si es válido, llama `CategoriesStore.rename(id, nombreRecortado)`; botón deshabilitado mientras `updatingId() === id` (RF-27, RF-34). Éxito: actualiza el nombre en el listado (que se reordena por `sortedCategories`), cierra la edición y muestra confirmación en español (RF-28, RF-29). Error: muestra mensaje en español y conserva el nombre ingresado en el formulario de edición (RF-30, RF-31). Cancelar descarta el cambio y no envía solicitud (RF-33).
- **Motivo:** cumple RF-26 … RF-34 con un flujo simple y accesible; la comprobación local de duplicado evita una petición innecesaria y el backend sigue siendo la autoridad.
- **Cubre:** RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34.

### 9. Eliminar categoría en la vista

- **Decisión:** el control solo-icono «Eliminar categoría» abre `ConfirmDialog` reutilizable con título en español («Eliminar categoría»), mensaje que advierte explícitamente que los productos de esa categoría pueden quedar sin categoría (RF-36, RF-37), `confirmLabel="Eliminar"`, `destructive=true` y `cancelLabel="Cancelar"`. Cancelar/Escape cierra sin enviar `DELETE` (RF-38). Confirmar llama `CategoriesStore.remove(id)` con el botón/acción bloqueada mientras `deletingId() === id` para no repetir la operación (RF-39, RF-44). Éxito: quita la categoría del listado y muestra confirmación en español (RF-40, RF-41). Error: muestra mensaje en español y la categoría permanece en el listado (RF-42, RF-43).
- **Motivo:** reutiliza el diálogo accesible existente y cumple la advertencia obligatoria de RF-37 sin reasignar productos (fuera de alcance).
- **Cubre:** RF-35, RF-36, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42, RF-43, RF-44.

### 10. Selector de categoría en el formulario de producto

- **Decisión:** crear `views/catalog-form/components/category-selector/` (`CategorySelector`, standalone, presentacional) bajo `views/` por estar atado al dominio del formulario de producto. Recibe inputs: `categories` (ya ordenadas por el store), `query`, `selectedCategory: Category | null`, `loading`, `error`, `disabled`; emite outputs: `queryChange`, `categorySelected`, `selectionCleared`, `retry`. No inyecta `HttpClient` ni conoce URLs.
  - **Sugerencias:** `computed` que filtra `categories` por `matchesCategoryName(name, query)` (contiene, ignorando mayúsculas y espacios exteriores) y mantiene el orden A-Z ignorando mayúsculas (RF-9, RF-46). Si la consulta está vacía se muestran todas las categorías ordenadas; las sugerencias se filtran en vivo al escribir.
  - **Accesibilidad:** input con `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`; listbox con `role="listbox"` y opciones `role="option"`/`aria-selected`; flechas Arriba/Abajo recorren sugerencias, Enter confirma la activa, Escape cierra la lista sin perder el texto; navegación por click/tap; foco visible; controles ≥ 44 px (NFR).
  - **Selección:** elegir una sugerencia marca esa categoría existente como seleccionada (`selectedCategory = Category`) y muestra su nombre en el input (RF-47). Al escribir manualmente se actualiza la consulta; si el texto deja de coincidir con la categoría seleccionada se limpia `selectedCategory`, de modo que el texto escrito se interpreta como categoría nueva (RF-48).
  - **Limpiar:** control solo-icono visible cuando hay texto o selección, con `aria-label`/`title` en español («Limpiar categoría») que limpia consulta y selección (RF-49, RF-52).
  - **Estados:** carga de categorías con texto `role="status"`; error de carga en español con botón «Reintentar» que llama `retry()` (RF-55, RF-56).
- **Motivo:** el selector es presentacional y reutiliza la lista/orden del store; separar presentación de HTTP/estado cumple `AGENTS.md` y `/admin-ui-arquitectura`. El patrón combobox cumple el NFR de teclado y anuncio.
- **Cubre:** RF-9, RF-45, RF-46, RF-47, RF-48, RF-49, RF-55, RF-56, RF-63 y NFR de accesibilidad.

### 11. Integración del selector en `CatalogFormView` y guardado del producto

- **Decisión:** en `views/catalog-form/catalog-form.ts` / `.html`:
  - **Visibilidad:** mostrar `CategorySelector` solo cuando `authenticated()` es verdadero y el producto no es local sin dueño (`!localProduct()`); en alta con sesión se muestra; en edición de producto del servidor con dueño se muestra; sin sesión o en producto local sin dueño no se renderiza y se conserva exactamente el formulario actual (RF-45, RF-63).
  - **Carga:** cuando el selector es visible, `ngOnInit` (y al cargar un producto) llama `CategoriesStore.load()`/`retry()`; el selector refleja `loading`, `loadError` y `sortedCategories`. Sin sesión no se llama a `/panel/categories` (RF-55, RF-56, RF-58).
  - **Estado local del selector:** `categoryQuery` (signal/control) y `selectedCategory` (signal `Category | null`). Al editar un producto con `category`: se precargan `selectedCategory = product.category` y `categoryQuery = product.category.name` (RF-53). Si no se modifica, `selectedCategory` sigue siendo la misma y el guardado envía `categoryId` (RF-54). Editar el texto limpia `selectedCategory`; seleccionar una sugerencia la asigna; limpiar deja ambos vacíos.
  - **Guardar:** al construir `EditableProduct`:
    - si hay `selectedCategory` → `categoryId: selectedCategory.id`;
    - si no hay selección y `query.trim()` no está vacío → `categoryName: query.trim()`;
    - si ambos están vacíos → no se agregan ni `categoryId` ni `categoryName`.
    (RF-50, RF-51, RF-52). Los productos locales sin dueño y sin sesión siguen el flujo existente sin campos de categoría (RF-61, RF-63).
  - **Resultado:** en `Catalog.save().subscribe({ next: (saved) => ... })`, antes de la navegación existente (`/catalog?guardado=producto`), si `saved.category` existe se llama `CategoriesStore.upsert(saved.category)` y se actualiza `selectedCategory`/`categoryQuery` a esa categoría; así la categoría resultante queda reflejada como existente en el selector y en la lista (RF-57). Se conserva la navegación y el comportamiento de guardado existente (RF-61).
- **Motivo:** concentra las reglas de envío en la vista y el mapeo HTTP en `PanelCatalog`; respeta RF-50 … RF-54, RF-57, RF-61 y RF-63 sin alterar el flujo local/sin sesión.
- **Cubre:** RF-45, RF-50, RF-51, RF-52, RF-53, RF-54, RF-57, RF-61, RF-63.

### 12. Presentación, responsive y accesibilidad

- **Decisión:** conservar el lenguaje Admin UI y `PageLayout`; en `CategoriesView` usar tarjetas/grupos con borde `border-border`, fondo `bg-card/80`, foco visible `focus-visible:inset-ring-2 focus-visible:inset-ring-ring`, objetivos táctiles ≥ 44 px (`min-h-11`/`size-11`), textos de estado con `role="status"`/`role="alert"` y mensajes explícitos además del color. En `sm+` las acciones primarias van en `[pageActions]`; en móvil, «Nueva categoría» con `FloatingMenu` y espacio inferior; los formularios de creación/edición se apilan en una columna desde 320 px sin scroll horizontal. El selector usa listbox desplegable con `max-h` y scroll interno, sin desbordar en 320 px. Todo CSS nuevo sigue la regla de una declaración por línea, reglas separadas y media queries en líneas propias.
- **Motivo:** NFR de idioma, accesibilidad, teclado y responsive, y reglas de `/admin-ui-arquitecture` y `/ui-ux-pro-max`.
- **Cubre:** NFR de la spec 005.

### 13. Pruebas y verificación

- **Decisión:** cubrir con Vitest:
  - `core/utils/category-name.spec.ts`: trim, vacío/solo espacios, > 30, coincidencia contiene ignorando mayúsculas/espacios, igualdad de nombres y orden A-Z ignorando mayúsculas.
  - `core/services/categories/panel-categories.spec.ts`: `GET/POST/PUT/DELETE`, paths bajo `${environment.apiBaseUrl}/panel/categories`, `withCredentials`, cuerpo `{ name }`.
  - `core/services/categories/category-recovery.spec.ts`: recordar, reintentar una vez y limpiar ante éxito/error; no reintentar sin sesión.
  - `core/services/categories/categories-store.spec.ts`: carga, error, reintento, orden, creación con reutilización sin duplicado, edición, eliminación, bloqueo de operaciones en curso, manejo de 401 con login y reintento, `upsert`.
  - `core/services/catalog/panel-catalog.spec.ts` / `catalog.spec.ts`: mapeo de `category`, `FormData` con `categoryId` solo si existe, `categoryName` solo si existe, ninguno si vacío; reintento 401 de producto conserva la categoría.
  - `views/categories/categories.spec.ts`: sesión requerida, estados carga/error/reintento/vacío, creación válida/inválida/duplicada/error conservando nombre, edición/cancelar/conflicto/error, eliminación con advertencia/cancelar/confirmar/error, prevención de dobles envíos, grupos colapsables abiertos por defecto y toggle accesible.
  - `views/catalog-form/components/category-selector.spec.ts`: filtrado contiene ignorando mayúsculas/espacios, orden, teclado (flechas/Enter/Escape), selección, limpieza, estados de carga/error/reintento, ARIA de combobox/listbox.
  - `views/catalog-form/catalog-form.spec.ts`: selector visible solo con sesión y no local; carga de categorías; precarga en edición; envío de `categoryId`/`categoryName`/ninguno; producto no modificado conserva categoría; error de carga y reintento; categoría nueva reflejada tras guardar; sin sesión/local conserva formulario actual.
  - `app.spec.ts`: enlace «Categorías» visible con sesión en menú móvil y aside, oculto sin sesión, y ruta `/categories` registrada con título.
- **Verificación:** `npm run verify` (lint + cobertura con umbral ≥ 80 % y objetivo ≥ 90 % en código nuevo + build) y demo manual en móvil (320–375 px) y escritorio con teclado.
- **Cubre:** RF-1 … RF-65 (ver matriz).

## Estructura objetivo

```
src/app/
  core/
    constants/
      category-limits.ts                 # NUEVO: CATEGORY_NAME_MAX_LENGTH = 30
      category-storage-keys.ts           # NUEVO: fes.categories.pending-operation
    models/
      category.ts                        # NUEVO: Category { id, name }
      catalog-product.ts                 # + category; EditableProduct + categoryId/categoryName
      pending-category-operation.ts      # NUEVO: intención pendiente de categoría
    utils/
      category-name.ts / .spec.ts        # NUEVO: normalización, validación, coincidencia y orden
    services/
      categories/
        panel-categories.ts / .spec.ts   # NUEVO: HTTP /panel/categories
        categories-store.ts / .spec.ts   # NUEVO: estado en signals, CRUD y orden
        category-recovery.ts / .spec.ts  # NUEVO: recuperación 401 de categorías
      catalog/
        panel-catalog.ts / .spec.ts      # + category y categoryId/categoryName en FormData
        catalog.ts / .spec.ts            # + category en mapeo/edición
  views/
    categories/
      categories.ts / .html / .spec.ts   # NUEVO: vista /categories con grupos colapsables
    catalog-form/
      catalog-form.ts / .html / .spec.ts # + selector, visibilidad, carga y payload
      components/
        category-selector/
          category-selector.ts / .html / .spec.ts  # NUEVO: combobox accesible
  app.routes.ts                          # + ruta categories lazy
  app.html / app.ts / app.spec.ts        # + enlace Categorías solo con sesión
```

- **CSS:** estilos nuevos en componentes o clases Tailwind; si se usa `styleUrl`, una declaración por línea y media queries en líneas propias.

## Contrato con `fes-panel-api` (frontera del panel)

| Operación | Método y path | Cuerpo | Respuesta esperada | RF |
|-----------|---------------|--------|--------------------|----|
| Listar categorías | `GET {apiBaseUrl}/panel/categories` | — | `200` → `[{ id: string, name: string }]` | RF-6, RF-7, RF-58 |
| Crear categoría | `POST {apiBaseUrl}/panel/categories` | JSON `{ "name": string }` | `201/200` → `{ id, name }` (nueva o existente reutilizada) | RF-18, RF-20 … RF-23, RF-58 |
| Renombrar categoría | `PUT {apiBaseUrl}/panel/categories/{id}` | JSON `{ "name": string }` | `200` → `{ id, name }`; `4xx` si nombre duplicado/inválido | RF-27, RF-28, RF-32, RF-58 |
| Eliminar categoría | `DELETE {apiBaseUrl}/panel/categories/{id}` | — | `204/200` sin cuerpo | RF-39, RF-40, RF-58 |
| Guardar producto con categoría | `POST/PUT {apiBaseUrl}/panel/catalog/products[/{id}]` | `multipart/form-data` con `categoryId` y/o `categoryName` según estado | Producto resultante con `category: { id, name } | null` | RF-50 … RF-54, RF-57, RF-58 |

- **Credenciales:** `withCredentials: true`; la sesión viaja en la cookie `fes_session` gestionada por `panel-api`.
- **Forma de categoría:** `{ id: string, name: string }`; en productos `category` puede ser `null`.
- **Errores:** `401` dispara `Session.enterWithGoogle()` y reintento único; `503` o `5xx`/red muestran mensajes en español; `panel-web` no traduce reglas de dominio ni persistencia (RF-62).
- **Prohibido:** llamar a `fes-catalog-api` directamente o fijar hosts en componentes (RF-59, NFR); no se añaden credenciales al bundle.

## Flujo de estados y mensajes

| Situación | Estado | UI / mensaje | RF |
|-----------|--------|--------------|----|
| `/categories` sin sesión | `authenticated() === false` | Mensaje «Iniciá sesión para gestionar tus categorías.» + «Entrar con Google»; sin gestión ni peticiones | RF-4, RF-5 |
| Carga de categorías | `loading = true` | «Cargando categorías…» (`role="status"`, `aria-busy`) | RF-10 |
| Error de carga | `loadError` | «No pudimos cargar tus categorías. Intentá de nuevo.» + «Reintentar» | RF-11, RF-12 |
| Sin categorías | lista vacía | Estado vacío que explica que aún no hay categorías y ofrece crearlas | RF-13 |
| Nombre vacío/solo espacios | validación local | Mensaje en español junto al campo; no envía | RF-15, RF-16 |
| Nombre > 30 tras trim | validación local | Mensaje en español junto al campo; no envía | RF-17 |
| Creación en curso | `creating = true` | Botón/acción deshabilitada; no envía duplicados | RF-19 |
| Creación con nombre existente | respuesta del backend | `upsert` sin duplicado; muestra la existente en el listado | RF-22, RF-23 |
| Creación exitosa | — | Nueva categoría ordenada en el listado + confirmación `role="status"` | RF-20, RF-21 |
| Creación fallida | `createError` | Mensaje en español `role="alert"`; conserva el nombre ingresado | RF-24, RF-25 |
| Edición en curso | `updatingId = id` | Formulario/botón deshabilitado; no envía duplicados | RF-34 |
| Edición con nombre duplicado | validación local / error backend | Error en español; no aplica el cambio; conserva el nombre ingresado | RF-32, RF-30, RF-31 |
| Edición exitosa | — | Nombre actualizado y reordenado + confirmación | RF-28, RF-29 |
| Cancelar edición | — | Descarta el cambio sin petición | RF-33 |
| Eliminar categoría | `ConfirmDialog` | Confirmación con advertencia de productos sin categoría; cancelable | RF-36, RF-37, RF-38 |
| Eliminación en curso | `deletingId = id` | Acción bloqueada; no ejecuta más de una vez | RF-44 |
| Eliminación exitosa | — | Categoría quitada del listado + confirmación | RF-40, RF-41 |
| Eliminación fallida | `deleteError` | Mensaje en español; la categoría permanece | RF-42, RF-43 |
| Selector (formulario) sin sesión o local sin dueño | — | No se renderiza selector; formulario actual intacto | RF-45, RF-63 |
| Carga de categorías en formulario | `loading` | Estado de carga en el selector; error en español + «Reintentar» | RF-55, RF-56 |
| Guardado con categoría existente | `selectedCategory` | Envía `categoryId` | RF-50, RF-54 |
| Guardado con categoría nueva escrita | `query.trim()` sin selección | Envía `categoryName` | RF-48, RF-51 |
| Guardado sin categoría | selector vacío | No envía `categoryId` ni `categoryName` | RF-52 |
| Guardado con categoría nueva exitoso | `saved.category` | `upsert` en `CategoriesStore`; queda como existente en el selector | RF-57 |
| 401 en operación con sesión | `HttpErrorResponse` 401 | Recuerda intención, inicia login y reintenta al volver la sesión | RF-60 |

## Pruebas y verificación

Alinear con `AGENTS.md` (`npm test` = unit + lint + build; `npm run verify` = lint + cobertura con umbral + build).

| Archivo | Casos mínimos | RF |
|---------|---------------|----|
| `core/utils/category-name.spec.ts` | trim, vacío/solo espacios, > 30, contiene ignorando mayúsculas/espacios, igualdad y orden A-Z | RF-9, RF-15 … RF-17, RF-22, RF-32, RF-46 |
| `core/services/categories/panel-categories.spec.ts` | `GET/POST/PUT/DELETE`, paths, `withCredentials`, cuerpo `{ name }` | RF-6, RF-18, RF-27, RF-39, RF-58, RF-59 |
| `core/services/categories/category-recovery.spec.ts` | recordar/reintentar/limpiar; sin sesión no reintenta | RF-60 |
| `core/services/categories/categories-store.spec.ts` | carga/error/retry/orden/CRUD, upsert sin duplicado, bloqueos, 401 + login + reintento | RF-7 … RF-13, RF-18 … RF-34, RF-39 … RF-44, RF-57, RF-60 |
| `core/services/catalog/panel-catalog.spec.ts` y `catalog.spec.ts` | mapeo `category`, `FormData` con `categoryId`/`categoryName`/ninguno, reintento de guardado conserva categoría | RF-50 … RF-54, RF-57, RF-60, RF-61 |
| `views/categories/categories.spec.ts` | compuerta de sesión, estados, crear/editar/eliminar con validaciones, errores, confirmaciones, dobles envíos, grupos colapsables abiertos y toggle por teclado | RF-1 … RF-44, RF-64, RF-65 |
| `views/catalog-form/components/category-selector.spec.ts` | filtrado, orden, ARIA combobox/listbox, flechas/Enter/Escape, selección, limpieza, carga/error/retry | RF-9, RF-46 … RF-49, RF-55, RF-56 |
| `views/catalog-form/catalog-form.spec.ts` | visibilidad con/sin sesión y local, carga/precarga, envío de campos de categoría, conservación al no modificar, error/retry, categoría nueva reflejada | RF-45, RF-50 … RF-57, RF-61, RF-63 |
| `app.spec.ts` | enlace «Categorías» visible solo con sesión en móvil y escritorio; ruta registrada | RF-1, RF-2, RF-3 |

- **Cobertura:** mínimo del repo 80 % de líneas; objetivo ≥ 90 % en código nuevo, ejecutando `npm run verify`.
- **Demo manual:** móvil (320–375 px) y escritorio; teclado (Tab, Shift+Tab, flechas, Enter, Escape); crear/renombrar/eliminar con confirmación y cancelación; colapsar/expandir grupos; autocomplete con y sin resultados; seleccionar, escribir nueva, limpiar; precarga al editar; error de carga con reintento; 401 que inicia sesión y reintenta.
- **Sin dependencias nuevas de test ni de producción.**

## Riesgos y mitigaciones

1. **Contrato de respuesta de `POST/PUT`:** `panel-api` reenvía el estado y cuerpo de `catalog-api`; si la respuesta no coincide con `{ id, name }`, el mapeo debe aislarse en `PanelCategories`. Mitigación: contrato acordado con `catalog-api` spec 007 y pruebas con `HttpTestingController`; el estado hace `upsert` tolerando la forma esperada.
2. **Doble comportamiento de crear nombre existente:** el backend reutiliza la categoría; el store debe evitar duplicados locales. Mitigación: `upsert` por `id` y eliminación de coincidencia por nombre ignorando mayúsculas; prueba explícita.
3. **401 en categorías vs. producto:** dos recuperaciones pueden coexistir; ambas usan `Session.enterWithGoogle()` y claves distintas de `sessionStorage`. Mitigación: `CategoryRecovery` independiente y prueba de reintento único; el payload de producto conserva `categoryId`/`categoryName`.
4. **Estado compartido del selector y la vista:** `CategoriesStore` es singleton; una carga fallida en el formulario no debe romper la vista de categorías (que recarga al abrirse). Mitigación: `load()` resetea `loadError` y `CategoriesView` llama `load()` al iniciar; pruebas separadas.
5. **Reglas de nombre duplicadas:** trim/max/orden/coincidencia podrían divergir entre vista y selector. Mitigación: utilidades puras en `core/utils/category-name.ts` usadas por todos.
6. **Accesibilidad del combobox y grupos colapsables:** riesgo de no anunciar estado o no operar con teclado. Mitigación: roles/atributos ARIA y pruebas de teclado; grupo con `<button>` nativo y `aria-expanded`/`aria-controls`.
7. **Cobertura de ramas de error:** validaciones, conflictos, duplicados y 401 son ramas críticas. Mitigación: pruebas explícitas por rama y `npm run verify`.

## Trazabilidad de requisitos funcionales

| RF | Sección del plan |
|----|------------------|
| RF-1 | §5 |
| RF-2 | §5, §6 |
| RF-3 | §5 |
| RF-4 | §5 |
| RF-5 | §5 |
| RF-6 | §2, §3, §6 |
| RF-7 | §3, §6 |
| RF-8 | §3, §6 |
| RF-9 | §1, §3, §10 |
| RF-10 | §3, §6 |
| RF-11 | §3, §6 |
| RF-12 | §3, §6 |
| RF-13 | §3, §6, §7 |
| RF-14 | §7 |
| RF-15 | §1, §7 |
| RF-16 | §1, §7 |
| RF-17 | §1, §7 |
| RF-18 | §2, §3, §7 |
| RF-19 | §3, §7 |
| RF-20 | §3, §7 |
| RF-21 | §7 |
| RF-22 | §1, §3, §7 |
| RF-23 | §3, §7 |
| RF-24 | §3, §7 |
| RF-25 | §3, §7 |
| RF-26 | §6, §8 |
| RF-27 | §2, §3, §8 |
| RF-28 | §3, §8 |
| RF-29 | §8 |
| RF-30 | §3, §8 |
| RF-31 | §3, §8 |
| RF-32 | §1, §8 |
| RF-33 | §8 |
| RF-34 | §3, §8 |
| RF-35 | §6, §9 |
| RF-36 | §9 |
| RF-37 | §9 |
| RF-38 | §9 |
| RF-39 | §2, §3, §9 |
| RF-40 | §3, §9 |
| RF-41 | §9 |
| RF-42 | §3, §9 |
| RF-43 | §3, §9 |
| RF-44 | §3, §9 |
| RF-45 | §10, §11 |
| RF-46 | §1, §10 |
| RF-47 | §10 |
| RF-48 | §10, §11 |
| RF-49 | §10 |
| RF-50 | §2, §11 |
| RF-51 | §2, §11 |
| RF-52 | §2, §10, §11 |
| RF-53 | §1, §2, §11 |
| RF-54 | §2, §11 |
| RF-55 | §10, §11 |
| RF-56 | §10, §11 |
| RF-57 | §3, §11 |
| RF-58 | §2, §11 |
| RF-59 | §2 |
| RF-60 | §4 |
| RF-61 | §4, §11 |
| RF-62 | §2 |
| RF-63 | §5, §10, §11 |
| RF-64 | §6 |
| RF-65 | §6 |

**Cobertura:** RF-1 … RF-65 (todos). No quedan decisiones pendientes.

## Fuera de alcance

- Implementar o modificar `panel-api`, `catalog-api`, `account-api`, `client-web` o infraestructura.
- Persistir categorías o implementar reglas de dominio en `panel-web`; validar unicidad/normalización como autoridad.
- Reasignar productos al eliminar una categoría en el panel; solo se advierte en la confirmación.
- Llamar directamente a `fes-catalog-api`, subir archivos o gestionar credenciales.
- Mostrar la categoría en las tarjetas del listado de productos del panel, agrupar productos por categoría o mostrar pills en el catálogo público.
- Asignación masiva, jerarquías o atributos de categoría distintos del nombre.
- Rediseñar el panel o cambiar el lenguaje visual existente.
- Autenticación nueva.

## Orden de implementación sugerido

1. Modelos (`category.ts`, extensiones de `catalog-product.ts`, `pending-category-operation.ts`), constantes (`category-limits.ts`, `category-storage-keys.ts`) y utilidades puras (`category-name.ts`) — RF-1, RF-9, RF-15 … RF-17, RF-22, RF-32, RF-46, RF-53.
2. `PanelCategories` y extensión de `PanelCatalog` (mapeo `category`, `FormData` con `categoryId`/`categoryName`) — RF-2, RF-6, RF-18, RF-27, RF-39, RF-50 … RF-53, RF-58, RF-59.
3. `CategoryRecovery` y `CategoriesStore` con orden, CRUD, bloqueos y recuperación 401 — RF-3 … RF-13, RF-18 … RF-34, RF-39 … RF-44, RF-57, RF-60.
4. Ruta `/categories` y navegación en `App` solo con sesión — RF-1 … RF-5.
5. `CategoriesView` con estados, formularios de creación/edición, confirmación de eliminación y grupos colapsables accesibles — RF-6 … RF-44, RF-64, RF-65.
6. `CategorySelector` accesible con sugerencias, selección, texto nuevo, limpieza y estados — RF-9, RF-46 … RF-49, RF-55, RF-56.
7. Integración en `CatalogFormView`: visibilidad, carga, precarga, envío de categoría, conservación y reflexión de categoría nueva — RF-45, RF-50 … RF-57, RF-61, RF-63.
8. Pruebas Vitest de utilidades, servicios, estado, vistas, selector y navegación; `npm run verify` y demo manual móvil/escritorio — RF-1 … RF-65.
