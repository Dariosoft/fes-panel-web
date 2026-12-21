# Tasks 006 — Slug de tienda en el panel

Tareas de 20–30 minutos, ordenadas por dependencia. Cada una indica los RF que cubre y una condición verificable. No implementar nada fuera de este listado. La funcionalidad vive dentro de «Mi tienda»; no se agregan rutas, navegación, autenticación ni llamadas directas a `fes-account-api`.

## Modelo, utilidad pura y contrato HTTP

- [x] **T1.** Extender `src/app/core/models/shop.ts` para que `Shop` incluya `slug: string` y `publicId: string | null` junto a `name`, `description`, `theme` y `logoUrl`; actualizar los literales `Shop` existentes en `views/shop/shop.ts` (`EMPTY_SHOP`), `views/shop/shop.spec.ts`, `views/categories/categories.spec.ts` y `core/services/shop/shop-store.spec.ts` con `slug: ''` y `publicId: null` para conservar TypeScript estricto.
  **Cubre:** RF-3, RF-4, RF-18, RF-19, RF-20, RF-21.
  **Done when:** `Shop` expone `slug` y `publicId` con esos tipos exactos, los literales existentes compilan en TypeScript estricto y el modelo no contiene hosts, URLs ni reglas de dominio.

- [x] **T2.** Crear `src/app/core/utils/shop-slug.ts` con las funciones puras `slugifyShopName(name: string): string` (minúsculas, sin diacríticos, secuencias no alfanuméricas a guiones, colapso de guiones repetidos, recorte de guiones exteriores y `''` para nombre vacío) y `shopPublicPath(slug: string, publicId: string | null): string | null` (`null` si el slug está vacío, `/shop/${slug}` sin `publicId` y `/shop/${slug}-${publicId}` con ambos).
  **Cubre:** RF-7, RF-8, RF-14, RF-15, RF-16, RF-17, RF-27.
  **Done when:** ambas funciones son puras y deterministas, no validan unicidad, reservados ni formato de dominio, y devuelven los formatos de ruta indicados para slug vacío, sin `publicId` y con `publicId`.

- [x] **T3.** Crear `src/app/core/utils/shop-slug.spec.ts` con pruebas Vitest de `slugifyShopName` (mayúsculas, espacios, diacríticos, símbolos, vacío, guiones repetidos y exteriores) y de `shopPublicPath` (slug vacío, sin `publicId` y con `publicId`).
  **Cubre:** RF-7, RF-8, RF-14, RF-15, RF-16, RF-17.
  **Done when:** los casos pasan con Vitest, cubren los bordes de normalización y las tres salidas de `shopPublicPath`, y las pruebas no realizan peticiones HTTP.

- [x] **T4.** En `src/app/core/services/shop/panel-shop.ts`, ampliar `ServerShop` con `slug?: string | null` y `publicId?: string | null`; ampliar `ShopSaveInput` con `slug: string` y `publicId: string | null`; actualizar `toShop()` para mapear `slug: server.slug ?? ''` y `publicId: server.publicId ?? null` conservando `name`, `description`, `theme`, `logoUrl`, la URL `${environment.apiBaseUrl}/panel/shop`, `withCredentials: true` y `404 → null` en `get()`.
  **Cubre:** RF-3, RF-4, RF-20, RF-21, RF-25, RF-26.
  **Done when:** `GET /panel/shop` mapea `slug` y `publicId` con tolerancia a campos ausentes (`''` y `null`), mantiene el resto del mapeo y el `404 → null`, y sigue usando solo `environment.apiBaseUrl` sin llamar a `fes-account-api`.

- [x] **T5.** En `PanelShop.save()` (`src/app/core/services/shop/panel-shop.ts`), agregar siempre `slug` al `FormData` y agregar `publicId` solo cuando `input.publicId` no sea `null`; conservar sin cambios `name`, `description`, los cinco colores del tema, `logo`, `removeLogo`, `withCredentials: true` y el mapeo de la respuesta con `toShop()`.
  **Cubre:** RF-18, RF-19, RF-20, RF-21, RF-25, RF-26, RF-27.
  **Done when:** el `PUT {apiBaseUrl}/panel/shop` es `multipart/form-data` con `slug` siempre y `publicId` únicamente cuando existe (no se envía con `null`), conserva todos los campos previos y no agrega validaciones ni persistencia local del slug.

- [x] **T6.** Ampliar `src/app/core/services/shop/panel-shop.spec.ts` con casos de `GET` que mapean `slug`/`publicId` (con y sin campos en la respuesta), `PUT` con `slug` siempre y `publicId` presente/ausente según el estado, y verificación de `withCredentials`, campos existentes, `logo`/`removeLogo` y que no haya llamadas fuera de `/panel/shop`.
  **Cubre:** RF-3, RF-18, RF-19, RF-25, RF-26, RF-27.
  **Done when:** los casos pasan con `HttpTestingController`, `verify()` no reporta peticiones inesperadas y el `saveInput` de la prueba incluye `slug` y `publicId`.

- [x] **T7.** Actualizar fixtures de `src/app/core/services/shop/shop-store.spec.ts` con `slug`/`publicId` y agregar casos: `save()` actualiza `shop` con el `slug` y `publicId` devueltos por `PanelShop.save()`, incluido el `publicId` asignado a una tienda nueva; ante error se conserva el estado previo, se mantiene `saveError` en español y se propaga el error.
  **Cubre:** RF-20, RF-21, RF-22.
  **Done when:** los casos pasan sin cambiar la API pública de `ShopStore`, el éxito deja `shop` con los valores devueltos y el error conserva `shop` y demás signals de estado previas.

## Vista «Mi tienda»: formulario, autogeneración y vista previa

- [x] **T8.** En `src/app/views/shop/shop.ts`, agregar el control `slug` al formulario reactivo (sin validador de dominio local), incorporar `slug` a `ShopFormValue`, extender `EMPTY_SHOP` con `slug: ''` y `publicId: null`, hacer que `normalizeShop()` incluya el `slug` recortado y que `sameShop()` compare también el `slug`; conservar `slug` y `publicId` en `savedSnapshot` cuando hay tienda cargada.
  **Cubre:** RF-1, RF-3, RF-6, RF-28.
  **Done when:** `form` expone el control `slug` editable sin validadores de unicidad/reservados, `normalizeShop()` devuelve el slug recortado, `sameShop()` detecta un cambio solo de slug y `EMPTY_SHOP` tiene slug vacío y `publicId: null`.

- [x] **T9.** En `ShopView` (`src/app/views/shop/shop.ts`), agregar la señal `slugEdited = signal(false)`; suscribirse a `form.controls.name.valueChanges` con `takeUntilDestroyed()` para escribir en el control `slug` el resultado de `slugifyShopName(nombre)` cuando `!slugEdited()`; agregar `markSlugEdited()` para invocarlo solo desde el evento `(input)` del campo de slug; en `applyShop()`, con tienda existente precargar el slug y dejar `slugEdited = true`, y con tienda nueva (`null`) dejar slug vacío y `slugEdited = false`.
  **Cubre:** RF-6, RF-7, RF-8, RF-9, RF-10, RF-11, RF-12.
  **Done when:** escribir el nombre de una tienda nueva autogenera el slug; la edición manual detiene la sincronización posterior con el nombre; cargar una tienda existente marca `slugEdited = true` y cambiar su nombre conserva el slug guardado; las escrituras programáticas de precarga y autogeneración no activan `slugEdited`.

- [x] **T10.** En `ShopView` (`src/app/views/shop/shop.ts`), exponer `publicId = signal<string | null>(null)` actualizado en `applyShop()` desde el modelo (fuera del formulario, no editable); agregar `slugPreview = computed(...)` con el slug normalizado del formulario, `publicUrlPreview = computed(() => shopPublicPath(slugPreview(), publicId()))` y `publicIdPending = computed(() => slugPreview() !== '' && publicId() === null)`.
  **Cubre:** RF-2, RF-4, RF-5, RF-14, RF-15, RF-16, RF-17.
  **Done when:** `publicId` no es un control del formulario, la vista previa se recalcula al cambiar el slug sin llamadas HTTP, devuelve `/shop/{slug}-{publicId}` con ambos datos, `/shop/{slug}` con `publicIdPending = true` sin `publicId`, y `null` con slug vacío.

- [x] **T11.** En `src/app/views/shop/shop.html` (dentro de `showForm()` y solo con sesión), agregar el campo «Slug» con etiqueta visible, ayuda asociada (`aria-describedby`), evento `(input)="markSlugEdited()"`, foco visible y objetivo táctil ≥ 44 px; mostrar el `publicId` como dato de solo lectura con etiqueta «Identificador público» y ayuda de generación automática cuando existe, o indicar que se asignará al guardar en tienda nueva; mostrar la vista previa de la URL pública con `role="status"`/`aria-live="polite"` (texto `/shop/{slug}-{publicId}`, `/shop/{slug}` + aviso de `publicId` pendiente, o mensaje de slug faltante sin URL completa); no mostrar advertencia de enlaces rotos al cambiar el slug de una tienda existente. Si se agrega CSS en `shop.css`, usar una declaración por línea, reglas separadas y media queries en líneas propias.
  **Cubre:** RF-1, RF-2, RF-4, RF-5, RF-13, RF-14, RF-15, RF-16, RF-17.
  **Done when:** con sesión y formulario visible se muestran slug editable, `publicId` de solo lectura cuando existe y vista previa en vivo; sin sesión no se renderiza nada de slug/`publicId`/vista previa; no aparece advertencia por cambiar el slug de una tienda existente; la vista previa es accesible y no depende solo del color ni de llamadas adicionales a APIs.

## Guardado, errores, cambios sin guardar y descarte

- [x] **T12.** En `ShopView.save()` (`src/app/views/shop/shop.ts`), construir `ShopSaveInput` incluyendo el `slug` normalizado del formulario y el `publicId` actual de la tienda (`publicId()`), conservando `name`, `description`, `theme`, `logoFile` y `removeLogo`; en éxito, `applyShop()` debe tomar `slug` y `publicId` devueltos por la respuesta (incluido el `publicId` de una tienda nueva) y mostrarse con el `toast.success` existente; en error, mantener el `toast.error` en español sin resetear el formulario ni el `publicId`, de modo que un rechazo de slug del servicio de cuentas se muestre por el mismo error de guardado.
  **Cubre:** RF-18, RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25, RF-27, RF-31.
  **Done when:** el `PUT` incluye `slug` y `publicId` cuando existe; tras guardar una tienda nueva se muestra el `publicId` devuelto; ante error o rechazo de slug se ve un mensaje en español y se conservan slug, `publicId` y demás valores ingresados; no se agregan validaciones locales de unicidad o reservados.

- [x] **T13.** En `ShopView` (`src/app/views/shop/shop.ts`), completar el seguimiento de cambios sin guardar comparando también el `slug` en `sameShop()`/`hasUnsavedChanges`; conservar el slug guardado en `savedSnapshot`; en `onDiscardConfirmed()`, restaurar el formulario desde `savedSnapshot` (incluido el `slug` y el estado de `slugEdited`/`publicId` coherente con el snapshot) antes de resolver la salida, manteniendo `shopUnsavedChangesGuard` y `ConfirmDialog` existentes.
  **Cubre:** RF-28, RF-29, RF-30, RF-31.
  **Done when:** cambiar solo el slug marca `hasUnsavedChanges = true`; al intentar salir se abre `ConfirmDialog`; cancelar conserva los cambios y permanece en la pantalla; confirmar el descarte restaura el slug guardado y permite salir sin crear un guard paralelo.

## Pruebas y verificación

- [x] **T14.** Ampliar `src/app/views/shop/shop.spec.ts` (parte 1: carga, autogeneración, edición y vista previa) con fixtures `Shop` que incluyan `slug`/`publicId`, y cubrir: precarga de slug y `publicId` en tienda existente; tienda nueva con slug vacío y sin `publicId`; autogeneración al escribir nombre; edición manual que detiene la autogeneración; cambio de nombre en tienda existente que conserva el slug; `publicId` no editable; vista previa `/shop/{slug}-{publicId}`, estado pendiente sin `publicId` y vista previa vacía sin slug; ausencia de advertencia al cambiar el slug.
  **Cubre:** RF-1, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17.
  **Done when:** los casos pasan con `TestBed`/Vitest sin peticiones inesperadas y cubren los estados de tienda existente, tienda nueva y vista previa descritos.

- [x] **T15.** Ampliar `src/app/views/shop/shop.spec.ts` (parte 2: guardado, error, descarte y sesión) y ajustar fixtures de specs afectados si lo requiere el tipo `Shop`/`ShopSaveInput`; cubrir: guardado que envía `slug` y `publicId` (y lo omite si no existe); `publicId` devuelto visible tras guardar una tienda nueva; error de guardado y rechazo de slug con mensaje en español y valores conservados; `hasUnsavedChanges` por cambio solo de slug; descarte que restaura el slug guardado; sin sesión no se muestra campo de slug ni vista previa; ausencia de validación local de dominio sobre el slug.
  **Cubre:** RF-2, RF-18, RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-27, RF-28, RF-29, RF-30, RF-31.
  **Done when:** los casos pasan con `TestBed`/Vitest, el proyecto de pruebas compila sin errores de tipos y los estados de error, descarte y sin sesión quedan cubiertos sin cambiar el guard existente.

- [x] **T16.** Ampliar `src/app/views/shop/shop-unsaved-changes.guard.spec.ts` con el caso de confirmación cuando solo cambió el slug y los resultados de confirmar salida y cancelar permanencia, respetando el patrón actual del spec y la delegación en `ShopView.confirmDiscard()`.
  **Cubre:** RF-28, RF-29, RF-30.
  **Done when:** el spec verifica que un cambio solo de slug activa la confirmación de salida, que confirmar permite salir y que cancelar bloquea la salida, y los tests pasan sin modificar el guard salvo lo necesario.

- [ ] **T17.** Ejecutar `npm run verify` (lint, cobertura con umbral ≥ 80 % y objetivo ≥ 90 % en código nuevo, build de producción) y la demo manual en móvil (320–375 px) y escritorio con teclado: tienda existente y nueva, autogeneración, edición manual del slug, renombre de tienda existente sin cambiar slug, vista previa, guardado exitoso y con error/rechazo, descarte de cambios y «Mi tienda» sin sesión; aplicar `/clean-code-guard` antes de cerrar.
  **Cubre:** RF-1 … RF-31 (verificación integral).
  **Done when:** `npm run verify` queda verde sin desactivar reglas de lint, la cobertura cumple los umbrales, la demo manual cubre los escenarios indicados con teclado y responsive desde 320 px, y no hay cambios en rutas, shell, autenticación ni llamadas directas a `fes-account-api`.

## Matriz RF → tareas

| RF | Tareas |
|----|--------|
| RF-1 | T8, T11, T14, T17 |
| RF-2 | T10, T11, T15, T17 |
| RF-3 | T1, T4, T6, T8, T14, T17 |
| RF-4 | T1, T4, T6, T10, T11, T14, T17 |
| RF-5 | T10, T11, T14, T17 |
| RF-6 | T8, T9, T11, T14, T17 |
| RF-7 | T2, T3, T9, T14, T17 |
| RF-8 | T2, T9, T14, T17 |
| RF-9 | T9, T14, T17 |
| RF-10 | T9, T14, T17 |
| RF-11 | T9, T11, T14, T17 |
| RF-12 | T9, T14, T17 |
| RF-13 | T11, T14, T17 |
| RF-14 | T2, T3, T10, T11, T14, T17 |
| RF-15 | T2, T3, T10, T11, T14, T17 |
| RF-16 | T2, T3, T10, T11, T14, T17 |
| RF-17 | T2, T3, T10, T11, T14, T17 |
| RF-18 | T1, T5, T6, T12, T15, T17 |
| RF-19 | T1, T5, T6, T12, T15, T17 |
| RF-20 | T1, T4, T5, T6, T7, T12, T15, T17 |
| RF-21 | T1, T4, T5, T7, T12, T15, T17 |
| RF-22 | T7, T12, T15, T17 |
| RF-23 | T12, T15, T17 |
| RF-24 | T12, T15, T17 |
| RF-25 | T4, T5, T6, T12, T17 |
| RF-26 | T4, T5, T6, T17 |
| RF-27 | T2, T5, T6, T12, T15, T17 |
| RF-28 | T8, T13, T15, T16, T17 |
| RF-29 | T13, T15, T16, T17 |
| RF-30 | T13, T15, T16, T17 |
| RF-31 | T12, T13, T15, T17 |

**Cobertura:** RF-1 … RF-31 (todos).
