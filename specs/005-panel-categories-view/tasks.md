# Tasks 005 — Gestión de categorías y selector en productos

Tareas de 20–30 minutos, ordenadas por dependencia. Cada una indica los RF que cubre y una condición verificable. No implementar nada fuera de este listado. No quedan decisiones pendientes: las decisiones resueltas de la spec 005 están incorporadas en todas las tareas.

## Modelo, constantes, utilidades y frontera HTTP

- [x] **T1.** Crear `core/models/category.ts` con `Category { id: string; name: string }`; extender `core/models/catalog-product.ts` con `CatalogProduct.category: Category | null`, `EditableProduct.categoryId?: string`, `EditableProduct.categoryName?: string` y `ServerProduct.category?: Category | null`; crear `core/constants/category-limits.ts` con `CATEGORY_NAME_MAX_LENGTH = 30`, `core/constants/category-storage-keys.ts` con la clave `fes.categories.pending-operation` y `core/models/pending-category-operation.ts` con `PendingCategoryOperation`; crear `core/utils/category-name.ts` con `normalizeCategoryName`, `isBlankCategoryName`, `isCategoryNameTooLong`, `matchesCategoryName`, `categoryNamesEqual` y `sortCategoriesByName`.
  **Cubre:** RF-9, RF-15, RF-16, RF-17, RF-22, RF-32, RF-46, RF-53.
  **Done when:** el proyecto compila en TypeScript estricto; el recorte de espacios exteriores, el rechazo de vacío/solo espacios y de más de 30 caracteres tras el recorte, la coincidencia por contención ignorando mayúsculas y espacios exteriores, la igualdad de nombres ignorando mayúsculas y el orden alfabético ascendente ignorando mayúsculas viven en funciones puras reutilizables.

- [x] **T2.** Crear `core/services/categories/panel-categories.ts` (`PanelCategories`) con `list()`, `create(name)`, `rename(id, name)` y `remove(id)` usando `${environment.apiBaseUrl}/panel/categories`, `withCredentials: true` y cuerpo JSON `{ name }` en `POST`/`PUT`; extender `core/services/catalog/panel-catalog.ts` para mapear `category: product.category ?? null` en `ServerProduct → CatalogProduct` y agregar en `toFormData` `categoryId` solo si está definido y `categoryName` solo si está definido.
  **Cubre:** RF-6, RF-18, RF-27, RF-39, RF-50, RF-51, RF-52, RF-53, RF-58, RF-59, RF-62.
  **Done when:** todas las URLs se construyen bajo `${environment.apiBaseUrl}/panel/categories` o `/panel/catalog/products` con `withCredentials`; el cuerpo de categoría es `{ name }`; `FormData` no incluye `categoryId` ni `categoryName` cuando están vacíos/indefinidos; no se llama a `fes-catalog-api` ni se persisten categorías en el panel.

- [x] **T3.** Crear `core/services/categories/category-recovery.ts` (`CategoryRecovery`) con `remember(operation)`, `resumeIfPending(replay)` y `clear()` usando `sessionStorage` y la clave `fes.categories.pending-operation`, siguiendo el patrón de `CatalogRecovery` (reintento único, limpieza en éxito y error, sin reintentar sin sesión).
  **Cubre:** RF-60.
  **Done when:** una `PendingCategoryOperation` guardada se reintenta una sola vez cuando hay sesión y se limpia tanto si el reintento acierta como si falla; sin sesión no se ejecuta el reintento.

## Estado de categorías

- [x] **T4.** Crear `core/services/categories/categories-store.ts` (`CategoriesStore`, `providedIn: 'root'`) con signals `categories`, `sortedCategories` (orden A-Z ignorando mayúsculas), `loading`, `loadError`, `creating`, `updatingId`, `deletingId`; acciones `load()`, `retry()`, `create(name)`, `rename(id, name)`, `remove(id)` y `upsert(category)`; en `create` normalizar el nombre, impedir envíos duplicados mientras `creating`, hacer `upsert` por `id` eliminando coincidencias por nombre ignorando mayúsculas; en `rename` actualizar por `id` con `updatingId`; en `remove` quitar por `id` con `deletingId`; en fallos propagar el error sin descartar estado; ante `HttpErrorResponse` con `401` recordar la operación con `CategoryRecovery`, llamar `Session.enterWithGoogle()` y reintentar al volver la sesión mediante un `effect` sobre `session.authenticated()`.
  **Cubre:** RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-19, RF-20, RF-22, RF-23, RF-27, RF-28, RF-34, RF-39, RF-40, RF-44, RF-57, RF-60.
  **Done when:** la lista siempre se expone ordenada A-Z ignorando mayúsculas; crear un nombre existente no deja duplicados; las operaciones en curso bloquean reenvíos; los errores no borran la lista; un 401 inicia login y reintenta una sola vez tras autenticar; `upsert` permite reflejar una categoría resultante de guardar un producto.

## Navegación y vista de Categorías

- [x] **T5.** Registrar en `app.routes.ts` la ruta perezosa `categories` → `CategoriesView` con `title: 'Categorías | Friendly E-Shop'`; agregar en `app.html` / `app.ts` el enlace «Categorías» con icono Lucide (`Tags`) en el menú móvil y en el aside de escritorio, con `routerLink="/categories"`, `routerLinkActive`, `aria-label`/`title` al colapsar, visible solo dentro de `@if (session.authenticated())`.
  **Cubre:** RF-1, RF-2, RF-3.
  **Done when:** con sesión la opción «Categorías» aparece en ambos menús y abre `/categories`; sin sesión la opción no aparece y la ruta sigue registrada para la compuerta de la vista.

- [x] **T6.** Crear `views/categories/categories.ts` / `.html` con `PageLayout` (`pageTitle` «Categorías»), compuerta de sesión (sin sesión no se renderiza gestión ni se pide API; mensaje en español indicando que se requiere iniciar sesión + «Entrar con Google»), carga con `CategoriesStore.load()` al iniciar con sesión, estado de carga (`role="status"`/`aria-busy`), error con «Reintentar» (`store.retry()`) y estado vacío que explique que aún no hay categorías y ofrezca crearlas; agregar acción «Nueva categoría» en `[pageActions]` (`sm+`) y `FloatingMenu` (`sm:hidden`, con spacer inferior) que enfoque/abra el formulario de creación.
  **Cubre:** RF-2, RF-4, RF-5, RF-6, RF-7, RF-8, RF-10, RF-11, RF-12, RF-13.
  **Done when:** sin sesión se ve solo el mensaje de login y no hay peticiones; con sesión se listan las categorías o se ven carga/error con reintento/vacío con oferta de crear; las acciones primarias no se duplican entre header y móvil; los textos están en español y no dependen solo del color.

- [x] **T7.** Implementar en `views/categories/categories.ts` / `.html` cada categoría como grupo colapsable abierto por defecto: estado `collapsedIds = signal<ReadonlySet<string>>(new Set())` (ausente = expandido), botón nativo de encabezado con `aria-expanded`, `aria-controls` y `id` del panel, iconos `ChevronDown`/`ChevronUp`, panel con `hidden`/`inert` cuando está colapsado y alternancia por click/Enter/Espacio; mostrar dentro del grupo el nombre y las acciones editar/eliminar.
  **Cubre:** RF-8, RF-26, RF-35, RF-64, RF-65.
  **Done when:** al cargar, todas las categorías se muestran abiertas por defecto; activar el control alterna solo ese grupo entre expandido y colapsado; la operación funciona con teclado y expone estado accesible; cada categoría muestra su nombre y ofrece editar y eliminar.

- [x] **T8.** Implementar en `views/categories` el formulario de creación con control reactivo de nombre y validación síncrona basada en `category-name.ts`: recortar espacios exteriores, rechazar vacío o solo espacios y rechazar más de 30 caracteres tras el recorte, con mensajes en español junto al campo; al confirmar, si es inválido no enviar; si es válido, llamar `CategoriesStore.create(nombreRecortado)`, deshabilitar envío mientras `creating()`, mostrar confirmación en español en éxito, limpiar el campo, expandir/mostrar la categoría resultante, manejar la reutilización de una categoría existente sin duplicar, y en error mostrar mensaje en español conservando el nombre ingresado; conectar el estado vacío y la acción «Nueva categoría» para enfocar/abrir el formulario.
  **Cubre:** RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25.
  **Done when:** nombres vacíos/solo espacios o de más de 30 caracteres tras recorte se rechazan con mensaje y sin petición; un nombre válido se recorta y envía `POST`; durante el envío no se puede duplicar; el éxito agrega la categoría en orden y confirma; un nombre existente ignorando mayúsculas no duplica y muestra la existente; un fallo conserva el nombre y muestra error.

- [x] **T9.** Implementar en `views/categories` la edición inline por categoría: abrir el formulario del grupo con el nombre actual (expandiendo el grupo si hace falta), validación de nombre igual a la creación, detección local de conflicto ignorando mayúsculas contra otra categoría (excluyendo el mismo `id`) que muestra error en español sin enviar, envío de `CategoriesStore.rename(id, nombreRecortado)` con el botón deshabilitado mientras `updatingId() === id`, cancelación que descarta sin enviar, éxito que actualiza/reordena el listado y confirma en español, y error que conserva el nombre ingresado y muestra mensaje.
  **Cubre:** RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34.
  **Done when:** editar un nombre válido envía `PUT`, actualiza y reordena con confirmación; cancelar no envía petición; un nombre duplicado ignorando mayúsculas se rechaza con error y sin cambiar el listado; un fallo conserva lo ingresado; no se envían ediciones duplicadas en curso.

- [x] **T10.** Implementar en `views/categories` la eliminación por categoría con control solo-icono que expone `aria-label` y `title`, `ConfirmDialog` con advertencia explícita de que los productos de esa categoría pueden quedar sin categoría, cancelación/Escape sin `DELETE`, confirmación que llama `CategoriesStore.remove(id)` bloqueando repeticiones mientras `deletingId() === id`, éxito que quita la categoría del listado y muestra confirmación en español, y error que mantiene la categoría y muestra mensaje en español.
  **Cubre:** RF-35, RF-36, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42, RF-43, RF-44.
  **Done when:** eliminar siempre pide confirmación con la advertencia de productos sin categoría; cancelar no elimina; confirmar envía `DELETE` una sola vez; el éxito quita la categoría y confirma; el fallo conserva la categoría y muestra error; el control solo-icono tiene `aria-label` y `title`.

## Selector de categoría en el formulario de producto

- [x] **T11.** Crear `views/catalog-form/components/category-selector/category-selector.ts` / `.html` como componente presentacional standalone con inputs `categories`, `query`, `selectedCategory`, `loading`, `error`, `disabled` y outputs `queryChange`, `categorySelected`, `selectionCleared`, `retry`; calcular sugerencias con `matchesCategoryName` (contiene ignorando mayúsculas y espacios exteriores) manteniendo orden A-Z, implementar combobox accesible (`role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `role="listbox"`, `role="option"`, `aria-selected`) con flechas Arriba/Abajo, Enter, Escape y click; seleccionar una sugerencia la marca como seleccionada; escribir un texto no seleccionado permite categoría nueva; ofrecer control de limpiar con `aria-label`/`title` en español; mostrar estado de carga, error en español y «Reintentar`.
  **Cubre:** RF-9, RF-46, RF-47, RF-48, RF-49, RF-55, RF-56.
  **Done when:** el componente no inyecta `HttpClient` ni conoce URLs; al escribir muestra solo categorías cuyo nombre contiene el texto ignorando mayúsculas y espacios exteriores en orden A-Z; seleccionar, escribir nuevo y limpiar emiten los eventos correctos; el combobox se anuncia con ARIA y se opera con teclado; la carga, el error y el reintento son visibles y accesibles.

- [x] **T12.** Integrar `CategorySelector` en `views/catalog-form/catalog-form.ts` / `.html`: mostrarlo solo si `authenticated()` es verdadero y el producto no es local sin dueño; sin sesión o en producto local sin dueño no renderizarlo y conservar el formulario actual; cuando sea visible, cargar categorías con `CategoriesStore.load()` (y reintentar con `retry()`), reflejar `loading`/`loadError`/`sortedCategories`; al editar un producto con `category`, precargar `selectedCategory = product.category` y `query = product.category.name`; mantener estado `selectedCategory` y `query` en la vista; conectar los outputs del selector (escribir limpia la selección si el texto cambia, seleccionar asigna la sugerencia, limpiar vacía ambos).
  **Cubre:** RF-45, RF-53, RF-55, RF-56, RF-58, RF-61, RF-63.
  **Done when:** el selector aparece en alta y edición solo con sesión y producto no local sin dueño; sin sesión o local sin dueño el formulario no cambia y no se pide `/panel/categories`; con sesión se cargan las categorías con estados de carga/error/reintento; editar un producto con categoría la muestra precargada en el selector.

- [ ] **T13.** Extender el guardado en `views/catalog-form/catalog-form.ts` para construir `EditableProduct` con las reglas de categoría: si hay `selectedCategory` enviar `categoryId`; si no hay selección y `query.trim()` tiene texto enviar `categoryName: query.trim()`; si ambos están vacíos no enviar ninguno; conservar `categoryId` si la categoría precargada no se modifica; para productos locales sin dueño o sin sesión no agregar campos de categoría y mantener el flujo actual; tras el guardado exitoso, si la respuesta trae `category`, llamar `CategoriesStore.upsert(saved.category)` y actualizar la selección/consulta antes de conservar la navegación existente a `/catalog?guardado=producto`.
  **Cubre:** RF-50, RF-51, RF-52, RF-54, RF-57, RF-61, RF-63.
  **Done when:** un producto guardado con categoría existente seleccionada envía `categoryId`; con nombre nuevo escrito envía `categoryName`; con selector vacío no envía ni `categoryId` ni `categoryName`; la categoría precargada sin modificar se conserva; una categoría nueva resultante queda reflejada como existente en el selector/estado; sin sesión o local sin dueño el comportamiento previo no cambia.

- [x] **T14.** Verificar y ajustar la recuperación 401 del guardado de producto para que `PendingCatalogOperation` conserve `categoryId`/`categoryName` en `EditableProduct` al reintentar tras iniciar sesión, sin interferir con `CategoryRecovery` de categorías; comprobar que `CatalogFormView` y `CategoriesStore` llaman `Session.enterWithGoogle()` ante 401 y reintentan la operación cuando la sesión vuelve.
  **Cubre:** RF-60, RF-61.
  **Done when:** un guardado de producto con categoría que responde 401 se recuerda con sus campos de categoría, inicia login y al volver la sesión reintenta el guardado con la categoría intacta; una operación de categoría con 401 inicia login y reintenta una sola vez; no hay bucles ni llamadas a APIs no permitidas.

## Pruebas y verificación

- [x] **T15.** Escribir `core/utils/category-name.spec.ts`, `core/services/categories/panel-categories.spec.ts` y actualizar `core/services/catalog/panel-catalog.spec.ts`: trim, vacío/solo espacios, > 30, coincidencia contiene ignorando mayúsculas/espacios, igualdad y orden A-Z; `GET/POST/PUT/DELETE` de categorías con paths y `withCredentials` y cuerpo `{ name }`; mapeo de `category` y `FormData` con `categoryId`/`categoryName` solo cuando corresponden.
  **Cubre:** RF-2, RF-6, RF-9, RF-15, RF-16, RF-17, RF-18, RF-22, RF-27, RF-32, RF-39, RF-46, RF-50, RF-51, RF-52, RF-53, RF-58, RF-59.
  **Done when:** los casos pasan con Vitest y `HttpTestingController`, sin peticiones inesperadas, y verifican que no se llama a `fes-catalog-api`.

- [x] **T16.** Escribir `core/services/categories/category-recovery.spec.ts` y `core/services/categories/categories-store.spec.ts`: recordar/reintentar/limpiar sin sesión/éxito/error; carga, error y reintento; orden A-Z ignorando mayúsculas; CRUD con upsert sin duplicado; bloqueos de operaciones en curso; 401 que inicia login y reintenta; `upsert` tras guardado de producto.
  **Cubre:** RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-18, RF-19, RF-20, RF-22, RF-23, RF-27, RF-28, RF-34, RF-39, RF-40, RF-44, RF-57, RF-60.
  **Done when:** los casos pasan con `TestBed` y mocks/fakes HTTP, cubren éxito, error, reintento y 401, y demuestran que el estado no se pierde ante fallos.

- [x] **T17.** Escribir `views/categories/categories.spec.ts`: compuerta sin sesión, estados de carga/error/reintento/vacío, creación inválida/válida/duplicada/error conservando nombre, edición/cancelar/conflicto/error, eliminación con advertencia/cancelar/confirmar/error, prevención de dobles envíos, grupos colapsables abiertos por defecto y alternancia con teclado/ARIA.
  **Cubre:** RF-2, RF-4, RF-5, RF-6, RF-7, RF-8, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25, RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42, RF-43, RF-44, RF-64, RF-65.
  **Done when:** los casos pasan con `TestBed` y `provideRouter`, cubren todos los flujos y estados de la vista y verifican la advertencia de eliminación y los grupos colapsables accesibles.

- [x] **T18.** Escribir `views/catalog-form/components/category-selector/category-selector.spec.ts`: filtrado por contención ignorando mayúsculas y espacios exteriores, orden A-Z, ARIA combobox/listbox, flechas/Enter/Escape, selección, texto nuevo, limpieza, estados de carga/error/reintento.
  **Cubre:** RF-9, RF-46, RF-47, RF-48, RF-49, RF-55, RF-56.
  **Done when:** los casos pasan con `TestBed`, verifican el comportamiento de teclado y ARIA y confirman que el componente no hace peticiones HTTP.

- [x] **T19.** Ampliar `views/catalog-form/catalog-form.spec.ts` y `core/services/catalog/catalog.spec.ts`: selector visible solo con sesión y no local sin dueño; carga, error y reintento; precarga en edición; envío de `categoryId`, `categoryName` o ninguno; conservación de categoría precargada sin modificar; categoría nueva reflejada tras guardar; sin sesión/local conserva el formulario actual; 401 de guardado conserva la categoría en el reintento.
  **Cubre:** RF-45, RF-50, RF-51, RF-52, RF-53, RF-54, RF-55, RF-56, RF-57, RF-58, RF-60, RF-61, RF-63.
  **Done when:** los casos pasan con `TestBed` y `HttpTestingController`/mocks, cubren visibilidad, precarga, payloads de categoría y reintento 401, y no rompen las pruebas existentes del formulario.

- [x] **T20.** Ampliar `app.spec.ts` para verificar que la opción «Categorías» aparece con sesión en el menú móvil y en el aside, se oculta sin sesión y navega a `/categories`, y que la ruta `categories` está registrada con título en español.
  **Cubre:** RF-1, RF-2, RF-3.
  **Done when:** los casos pasan con `TestBed`/`provideRouter` y verifican visibilidad condicionada por sesión y navegación.

- [ ] **T21.** Ejecutar `npm run verify` (lint, cobertura con umbral y build) y la demo manual en móvil (320–375 px) y escritorio con teclado: navegación a `/categories`, compuerta de sesión, listado con orden A-Z, grupos colapsables abiertos por defecto y alternancia, crear/renombrar/eliminar con confirmación y advertencia, estados de carga/vacío/error/reintento, selector en alta y edición con sugerencias, selección, nueva, limpieza, precarga, envío de `categoryId`/`categoryName`/ninguno y 401 con login y reintento.
  **Cubre:** RF-1 … RF-65.
  **Done when:** `npm run verify` queda en verde con cobertura ≥ 80 % (objetivo ≥ 90 % en código nuevo), la demo manual cubre todos los flujos en ambos tamaños y no se tocó código fuera de `panel-web` ni se llamó a `fes-catalog-api`.

## Matriz RF → tareas

| RF | Tareas |
|----|--------|
| RF-1 | T5, T20, T21 |
| RF-2 | T5, T6, T15, T17, T20, T21 |
| RF-3 | T5, T20 |
| RF-4 | T6, T17 |
| RF-5 | T6, T17 |
| RF-6 | T2, T6, T15, T17 |
| RF-7 | T4, T6, T16, T17 |
| RF-8 | T4, T6, T7, T16, T17 |
| RF-9 | T1, T4, T11, T15, T16, T18, T21 |
| RF-10 | T4, T6, T16, T17 |
| RF-11 | T4, T6, T16, T17 |
| RF-12 | T4, T6, T16, T17 |
| RF-13 | T4, T6, T8, T16, T17 |
| RF-14 | T8, T17 |
| RF-15 | T1, T8, T15, T17 |
| RF-16 | T1, T8, T15, T17 |
| RF-17 | T1, T8, T15, T17 |
| RF-18 | T2, T4, T8, T15, T16, T17 |
| RF-19 | T4, T8, T16, T17 |
| RF-20 | T4, T8, T16, T17 |
| RF-21 | T8, T17 |
| RF-22 | T1, T4, T8, T15, T16, T17 |
| RF-23 | T4, T8, T16, T17 |
| RF-24 | T8, T17 |
| RF-25 | T8, T17 |
| RF-26 | T7, T9, T17 |
| RF-27 | T2, T4, T9, T15, T16, T17 |
| RF-28 | T4, T9, T16, T17 |
| RF-29 | T9, T17 |
| RF-30 | T9, T17 |
| RF-31 | T9, T17 |
| RF-32 | T1, T9, T15, T17 |
| RF-33 | T9, T17 |
| RF-34 | T4, T9, T16, T17 |
| RF-35 | T7, T10, T17 |
| RF-36 | T10, T17 |
| RF-37 | T10, T17 |
| RF-38 | T10, T17 |
| RF-39 | T2, T4, T10, T15, T16, T17 |
| RF-40 | T4, T10, T16, T17 |
| RF-41 | T10, T17 |
| RF-42 | T10, T17 |
| RF-43 | T10, T17 |
| RF-44 | T4, T10, T16, T17 |
| RF-45 | T12, T19 |
| RF-46 | T1, T11, T15, T18 |
| RF-47 | T11, T18 |
| RF-48 | T11, T13, T18, T19 |
| RF-49 | T11, T18 |
| RF-50 | T2, T13, T15, T19 |
| RF-51 | T2, T13, T15, T19 |
| RF-52 | T2, T11, T13, T15, T19 |
| RF-53 | T1, T2, T12, T15, T19 |
| RF-54 | T13, T19 |
| RF-55 | T11, T12, T18, T19 |
| RF-56 | T11, T12, T18, T19 |
| RF-57 | T4, T13, T16, T19 |
| RF-58 | T2, T12, T15, T19 |
| RF-59 | T2, T15 |
| RF-60 | T3, T4, T14, T16, T19, T21 |
| RF-61 | T12, T13, T14, T19 |
| RF-62 | T2, T13, T19 |
| RF-63 | T12, T13, T19 |
| RF-64 | T7, T17, T21 |
| RF-65 | T7, T17, T21 |

**Cobertura:** RF-1 … RF-65 (todos).
