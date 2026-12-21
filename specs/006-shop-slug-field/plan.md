# Plan 006 — Slug de tienda en el panel

## Objetivo técnico

Ampliar la pantalla **Mi tienda** existente en `panel-web` (Angular 21, SPA standalone, TypeScript estricto) para que el vendedor autenticado gestione el slug legible de su tienda y vea la vista previa de su URL pública:

- Campo de slug editable en el formulario de tienda, autogenerado desde el nombre en una tienda nueva mientras el vendedor no lo edite.
- `publicId` de solo lectura, recibido en `GET /panel/shop` y devuelto en `PUT /panel/shop`; lo genera `fes-account-api` y el panel no lo modifica.
- Vista previa en vivo `/shop/{slug}-{publicId}` actualizada al cambiar el slug sin guardar; con tienda nueva se indica que el `publicId` se asignará al guardar.
- Guardado de `slug` y `publicId` dentro del `PUT /panel/shop` existente, conservando el `FormData`, la sesión y el único botón «Guardar».
- Sin advertencia de enlaces rotos al cambiar el slug de una tienda existente.

El trabajo respeta la arquitectura existente `ShopView` → `ShopStore` → `PanelShop`, mantiene `fes-panel-api` como única frontera, no persiste ni valida reglas de dominio sobre el slug y no llama a `fes-account-api`. Cubre **RF-1 … RF-31** de la spec 006.

**Skills/reglas aplicadas:** `AGENTS.md`, `/admin-ui-arquitecture` (sin rutas ni navegación nuevas; la vista sigue en `views/shop/`, modelos en `core/models/`, utilidades puras en `core/utils/`, HTTP en `core/services/shop/`, estilos y `PageLayout` existentes), `/angular-developer` (standalone, signals, formularios reactivos v21, `HttpClient` como Observables, `takeUntilDestroyed`, Vitest), `/ui-ux-pro-max` (etiquetas visibles, ayuda asociada, contraste, foco visible, objetivos táctiles ≥ 44 px, responsive desde 320 px, estados no dependientes solo del color) y `/clean-code-guard` (funciones puras pequeñas, nombres con intención, sin duplicar reglas).

**Dependencias:** no se agregan librerías nuevas. Se reutilizan `@angular/forms`, `@angular/core/rxjs-interop`, `rxjs`, `PageLayout`, `ToastService`, `ConfirmDialog`, `shopUnsavedChangesGuard` y el flujo existente de `ShopStore`/`PanelShop`.

## Historias cubiertas

- H1 → precarga visible de slug y `publicId` de una tienda existente (RF-3, RF-4, RF-5).
- H2 → autogeneración del slug desde el nombre en tienda nueva (RF-6 … RF-9).
- H3 → edición manual del slug y conservación del slug guardado al renombrar una tienda existente (RF-10 … RF-13).
- H4 → vista previa en vivo `/shop/{slug}-{publicId}` y estado pendiente sin `publicId` (RF-14 … RF-17).
- H5 → guardado de `slug` y `publicId` a través de `panel-api` (RF-18 … RF-21, RF-25 … RF-27).
- H6 → estados de error/confirmación, conservación de datos, cambios sin guardar y comportamiento previo (RF-22 … RF-24, RF-28 … RF-31).
- Acceso y sesión → campo y vista previa solo con sesión (RF-1, RF-2).

## Estado actual del proyecto (as-built relevante)

- **Ruta y shell:** `app.routes.ts` registra `shop` lazy → `ShopView` con `title` y `canDeactivate: [shopUnsavedChangesGuard]`. `app.html` ya muestra «Mi tienda» con sesión. No se requieren cambios de ruta, shell ni navegación.
- **Vista:** `src/app/views/shop/shop.ts` (`ShopView`) usa `ReactiveFormsModule` con `name`, `description` y `theme`; mantiene `savedSnapshot`, `formValue`, `hasUnsavedChanges`, `confirmDiscard()`, `applyShop()`, `save()` y el guard de salida. `shop.html` usa `PageLayout`, «Guardar» en `[pageActions]` (`sm+`) y en `[pageFooter]` (`sm:hidden`) y `ConfirmDialog`.
- **Estado:** `src/app/core/services/shop/shop-store.ts` (`ShopStore`) mantiene signals `shop`, `loading`, `loadError`, `notFound`, `saving`, `saveError`, `saved`, y acciones `load()`, `retry()`, `save(input)`.
- **HTTP:** `src/app/core/services/shop/panel-shop.ts` (`PanelShop`) construye `${environment.apiBaseUrl}/panel/shop`, `get(): Observable<Shop | null>` con `404 → null`, y `save(input)` con `PUT` `multipart/form-data` mediante `FormData`, ambos con `withCredentials: true`. `ServerShop` y `ShopSaveInput` aún no conocen `slug` ni `publicId`.
- **Modelo:** `src/app/core/models/shop.ts` → `Shop { name; description; theme; logoUrl }`, sin `slug` ni `publicId`.
- **Formulario y validadores:** `shop-form.validators.ts` valida nombre de 1 a 80 caracteres y color hexadecimal; no hay utilidad de slug.
- **Preview:** `views/shop/components/shop-preview/` es el preview de apariencia (catálogo/detalle) y no conoce la URL pública; no se modifica en este corte.
- **Tests:** Vitest con `TestBed`, `provideHttpClientTesting`/`HttpTestingController`, `provideRouter`, `vi.fn`; `npm test` incluye lint/build y `npm run verify` ejecuta lint, cobertura con umbral y build.

### Contrato cross-repo relevante

- `fes-account-api` (issue #15) es dueño de `shops.slug` y `shops.public_id`: genera el `public_id` base62 de 4 caracteres, único e inmutable, y autogenera/valida el slug legible; `GET/PUT /accounts/shop` aceptan y devuelven `slug` y `publicId`.
- `fes-panel-api` es proxy transparente de `GET/PUT /panel/shop` hacia `account-api`; no cambia en este corte.
- `fes-client-web` (issue #21) usará `/shop/{slug}-{publicId}`, resolverá por `publicId` y redirigirá al slug vigente; no pertenece a este repo.
- Este plan **no** modifica `account-api`, `panel-api`, `catalog-api` ni `client-web`; el mapeo del contrato queda aislado en `PanelShop`.

## Decisiones de arquitectura

### 1. Modelo `Shop` y contrato HTTP ampliados

- **Decisión:** extender `core/models/shop.ts`:
  ```ts
  interface Shop {
    name: string;
    description: string | null;
    theme: ShopTheme;
    logoUrl: string | null;
    slug: string;
    publicId: string | null;
  }
  ```
  En `PanelShop`, ampliar `ServerShop` con `slug?: string | null` y `publicId?: string | null`, y `ShopSaveInput` con `slug: string` y `publicId: string | null`. `toShop()` mapea `slug: server.slug ?? ''` y `publicId: server.publicId ?? null`. `save()` agrega `slug` al `FormData` siempre y `publicId` solo cuando la tienda tiene uno; conserva sin cambios nombre, descripción, colores, logo, `removeLogo`, `withCredentials` y el mapeo de respuesta. `404` sigue devolviendo `null` para el estado de tienda nueva.
- **Motivo:** `Shop` es el modelo de dominio de la vista y debe exponer ambos datos; concentrar URLs, `FormData` y tolerancia a campos ausentes en `PanelShop` respeta la frontera `fes-panel-api` y absorbe el contrato de `account-api`.
- **Cubre:** RF-3, RF-4, RF-18, RF-19, RF-20, RF-21, RF-25, RF-26.

### 2. Utilidad pura de slug y URL pública

- **Decisión:** crear `core/utils/shop-slug.ts` con funciones puras y testeadas:
  - `slugifyShopName(name: string): string`: normaliza a minúsculas, quita diacríticos, reemplaza secuencias no alfanuméricas por guiones, colapsa guiones repetidos y recorta guiones exteriores; un nombre vacío devuelve `''`.
  - `shopPublicPath(slug: string, publicId: string | null): string | null`: devuelve `null` si el slug está vacío; `/shop/${slug}` si aún no hay `publicId`; `/shop/${slug}-${publicId}` cuando ambos existen.
  La utilidad es una ayuda de experiencia para autogenerar y previsualizar; no valida unicidad, reservados ni sustituye la normalización de `fes-account-api`.
- **Motivo:** la generación y la vista previa deben ser deterministas y testeables sin acoplar la vista ni el HTTP; la autoridad de dominio sigue en `fes-account-api` (RF-27).
- **Cubre:** RF-7, RF-8, RF-14, RF-15, RF-16, RF-17, RF-27.

### 3. Formulario de tienda: controles, autogeneración y edición manual

- **Decisión:** en `ShopView`:
  - agregar `slug` al formulario reactivo (`ShopFormValue` incorpora `slug`) sin validador de dominio local; extender `EMPTY_SHOP` con `slug: ''` y `publicId: null`; `normalizeShop()` incorpora el slug recortado y `sameShop()` compara también el slug.
  - mantener `slugEdited = signal(false)`. En `applyShop()`, para tienda existente (`shop !== null`) precargar el slug y marcar `slugEdited = true`; para tienda nueva (`null`) dejar slug vacío y `slugEdited = false`. Al guardar una tienda nueva, el `applyShop()` disparado por la respuesta del store la trata como existente y actualiza el `publicId`.
  - suscribirse a `form.controls.name.valueChanges` con `takeUntilDestroyed()`: si `!slugEdited()`, escribir en el control `slug` el resultado de `slugifyShopName(nombre)`. El control `slug` se marca como editado manualmente solo desde el evento `(input)` del campo en la plantilla (`markSlugEdited()`), de modo que las escrituras programáticas del autogenerado o de la precarga no activan el flag.
  - `save()` construye `ShopSaveInput` con `slug` del formulario y `publicId` de la tienda actual, conservando el resto del flujo de guardado.
- **Motivo:** distingue de forma explícita la autogeneración de la edición manual, evita sobrescribir el slug de una tienda existente al cambiar el nombre y mantiene el control como única fuente del valor a guardar.
- **Cubre:** RF-1, RF-3, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-18.

### 4. `publicId` de solo lectura y vista previa de URL pública

- **Decisión:** en `ShopView` exponer `publicId = signal<string | null>(null)` actualizado en `applyShop()` desde el modelo; no se agrega como control editable. Calcular `slugPreview = computed(() => normalize slug del formValue)`, `publicUrlPreview = computed(() => shopPublicPath(slugPreview(), publicId()))` y `publicIdPending = computed(() => slugPreview() !== '' && publicId() === null)`.
  En `shop.html`, dentro de `showForm()` y con sesión:
  - mostrar el campo «Slug» con etiqueta visible, ayuda asociada y evento `(input)="markSlugEdited()"`.
  - mostrar el `publicId` como dato de solo lectura (por ejemplo `<input readonly>` o `<output>` con etiqueta «Identificador público» y ayuda de que se genera automáticamente) cuando existe; en tienda nueva indicar que se asignará al guardar.
  - mostrar la vista previa de la URL pública: con slug y `publicId` el texto `/shop/{slug}-{publicId}`; con slug sin `publicId` `/shop/{slug}` más el aviso de que el identificador público se asignará al guardar; con slug vacío un mensaje que indique que falta el slug y ninguna URL completa. La vista previa usa `aria-live="polite"` o `role="status"` discreto y se actualiza sin llamadas a APIs.
  - no agregar diálogo, aviso ni confirmación al modificar el slug de una tienda existente.
- **Motivo:** cumple el formato exacto de URL, la condición pendiente de tienda nueva y la inmutabilidad de `publicId`; evitar advertencias cumple la decisión funcional de que la URL anterior resuelve por `publicId`.
- **Cubre:** RF-2, RF-4, RF-5, RF-13, RF-14, RF-15, RF-16, RF-17.

### 5. Guardado, errores y confirmación

- **Decisión:** conservar la única acción «Guardar» y el flujo `ShopStore.save()` → `PanelShop.save()`. En éxito se mantiene el `toast.success` existente y `applyShop()` toma slug y `publicId` devueltos por la respuesta, incluido el `publicId` recién asignado a una tienda nueva. En error se mantiene el `toast.error` con mensaje en español y el formulario no se resetea, por lo que slug, `publicId` y demás valores quedan intactos; un rechazo del servicio de cuentas por slug inválido, duplicado o reservado llega por el mismo error de guardado.
- **Motivo:** reutiliza el contrato y los estados ya probados de la spec 003/004, cumple la conservación de datos ante error y no introduce validaciones de dominio en el panel.
- **Cubre:** RF-18, RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25, RF-27, RF-31.

### 6. Cambios sin guardar y descarte

- **Decisión:** extender `hasUnsavedChanges` mediante `sameShop` comparando también el slug; `savedSnapshot` conserva el slug guardado. Si el vendedor cambia solo el slug, el estado pasa a sucio y el guard `shopUnsavedChangesGuard` existente pide confirmación al salir. Si cancela, permanece con sus cambios; si confirma el descarte, `onDiscardConfirmed()` restaura el formulario desde `savedSnapshot` (incluido el slug) antes de resolver la salida, de modo que el valor guardado queda restablecido aunque la navegación no se complete.
- **Motivo:** satisface RF-28 … RF-30 reutilizando el guard y `ConfirmDialog` existentes sin crear un flujo paralelo.
- **Cubre:** RF-28, RF-29, RF-30, RF-31.

### 7. Frontera, sesión y no duplicación de dominio

- **Decisión:** no modificar `PanelShop` para llamar a `fes-account-api` ni agregar hosts en la vista; `GET/PUT /panel/shop` a través de `fes-panel-api` sigue siendo el único acceso. No agregar validadores locales de unicidad, reservados ni persistencia del slug: `fes-account-api` es la autoridad y sus rechazos se muestran como error al guardar. Mantener la compuerta de sesión existente: sin sesión no se renderiza el formulario, el campo de slug ni la vista previa, y no se hacen solicitudes nuevas. No se toca `PanelShop` para generar `publicId`.
- **Motivo:** respeta `AGENTS.md`, `/admin-ui-arquitecture` y los contratos cross-repo; evita duplicar reglas y mantiene la seguridad/autenticación vigente.
- **Cubre:** RF-2, RF-5, RF-24, RF-25, RF-26, RF-27, RF-31.

### 8. Presentación, responsive y accesibilidad

- **Decisión:** conservar `PageLayout`, el layout de dos columnas existente, las acciones responsivas (`[pageActions]` en `sm+` y `[pageFooter]` en `sm:hidden`) y el lenguaje visual Admin UI. Ubicar el campo de slug y el `publicId` en la columna de datos generales junto al nombre, con etiquetas visibles, ayuda mediante `aria-describedby`, foco visible con `focus-visible:inset-ring-2 focus-visible:inset-ring-ring`, objetivos táctiles de al menos 44 px y `min-width: 0` para evitar desbordes desde 320 px. La vista previa usa `code`/texto con quiebre permitido y no depende solo del color; los mensajes de pendiente o falta de slug son texto. Todo CSS nuevo sigue la regla de una declaración por línea, reglas separadas y media queries en líneas propias.
- **Motivo:** cumple los NFR de idioma, teclado, accesibilidad y responsive sin rediseñar la pantalla.
- **Cubre:** NFR de la spec 006 y RF-1, RF-4, RF-5, RF-13, RF-16, RF-17.

### 9. Pruebas y verificación

- **Decisión:** cubrir con Vitest:
  - `core/utils/shop-slug.spec.ts`: autogeneración con mayúsculas, espacios, diacríticos, símbolos, vacío y guiones exteriores; `shopPublicPath` con slug vacío, sin `publicId` y con `publicId`.
  - `core/services/shop/panel-shop.spec.ts`: `GET` mapea `slug`/`publicId` (incluida tolerancia a ausencia); `PUT` envía `FormData` con `slug` siempre, `publicId` cuando existe y no lo envía cuando es `null`, conservando los campos existentes y `withCredentials`.
  - `core/services/shop/shop-store.spec.ts`: `save` actualiza `shop` con slug y `publicId` devueltos; error conserva el estado y propaga el error.
  - `views/shop/shop.spec.ts`: precarga en tienda existente; tienda nueva autogenera al escribir nombre; edición manual detiene la autogeneración; cambiar nombre en tienda existente conserva el slug; `publicId` no editable; vista previa `/shop/{slug}-{publicId}`, pendiente sin `publicId` y vacía sin slug; no hay advertencia al cambiar slug; `save` envía slug y `publicId`; error conserva valores; `hasUnsavedChanges` detecta cambio solo de slug; descarte restaura el slug guardado; sin sesión no se muestra campo ni preview.
  - `views/shop/shop-unsaved-changes.guard.spec.ts`: el guard existente sigue pidiendo confirmación cuando solo cambió el slug y respeta confirmar/cancelar.
- **Verificación:** `npm run verify` (lint + cobertura con umbral ≥ 80 % y objetivo ≥ 90 % en código nuevo + build) y demo manual en móvil (320–375 px) y escritorio con teclado.
- **Cubre:** RF-1 … RF-31 (ver matriz).

## Estructura objetivo

```
src/app/
  core/
    models/
      shop.ts                              # + slug, publicId
    utils/
      shop-slug.ts / .spec.ts              # NUEVO: slugifyShopName y shopPublicPath
    services/
      shop/
        panel-shop.ts / .spec.ts           # + slug/publicId en ServerShop, ShopSaveInput, FormData y mapeo
        shop-store.ts / .spec.ts           # sin cambios de API; conserva slug/publicId en Shop
  views/
    shop/
      shop.ts / .html / .spec.ts           # + campo slug, publicId solo lectura, autogeneración, preview URL, dirty/descarte
      shop-unsaved-changes.guard.spec.ts   # casos con cambio de slug
```

- No se crean rutas, componentes globales ni servicios nuevos.
- **CSS:** estilos nuevos en `views/shop/shop.css` o clases Tailwind del template, con una declaración por línea y media queries en líneas propias.

## Contrato con `fes-panel-api` (frontera del panel)

| Operación | Método y path | Datos enviados | Respuesta esperada | RF |
|-----------|---------------|----------------|--------------------|----|
| Cargar tienda | `GET {apiBaseUrl}/panel/shop` | — | `200` → tienda con `name`, `description`, `theme`, `logoUrl`, `slug`, `publicId`; `404` → sin tienda | RF-3, RF-4, RF-6, RF-25 |
| Guardar tienda | `PUT {apiBaseUrl}/panel/shop` | `multipart/form-data` con los campos existentes + `slug` y, cuando existe, `publicId` | `200` → tienda resultante con `slug` y `publicId` | RF-18, RF-19, RF-20, RF-21, RF-25 |

- **Credenciales:** `withCredentials: true`; la sesión viaja en la cookie gestionada por `panel-api`.
- **`publicId`:** generado por `fes-account-api`, inmutable; el panel lo muestra en solo lectura y lo reenvía cuando existe. En tienda nueva no se envía porque todavía no existe.
- **Errores:** `404` en `GET` mantiene el estado de tienda nueva; fallos de guardado o rechazo del slug se muestran en español mediante el error existente y conservan los valores del formulario.
- **Prohibido:** llamar a `fes-account-api` directamente o fijar hosts en componentes (RF-26, NFR); no se añaden credenciales al bundle; no se validan unicidad ni reservados en el panel (RF-27).

## Flujo de estados y mensajes

| Situación | Estado | UI / mensaje | RF |
|-----------|--------|--------------|----|
| «Mi tienda» sin sesión | `authenticated() === false` | Sin campo de slug ni vista previa; se mantiene «Iniciá sesión para gestionar tu tienda.» | RF-2 |
| Tienda existente cargada | `shop` con `slug` y `publicId` | Slug en el campo editable; `publicId` en solo lectura; preview `/shop/{slug}-{publicId}` | RF-3, RF-4, RF-5, RF-14 |
| Tienda nueva (`404`) | `slug = ''`, `publicId = null` | Campo de slug vacío; sin `publicId`; preview indica que el identificador se asignará al guardar | RF-6, RF-16, RF-17 |
| Escribir nombre en tienda nueva | `slugEdited = false` | Slug actualizado con `slugifyShopName` y preview actualizada sin guardar | RF-7, RF-8, RF-9, RF-15 |
| Editar slug manualmente | `slugEdited = true` | El slug deja de seguir al nombre; preview se actualiza sin guardar y sin advertencia | RF-10, RF-11, RF-13, RF-15 |
| Cambiar nombre en tienda existente | `slugEdited = true` | El slug guardado se conserva | RF-12 |
| Guardar tienda | `saving = true` | Envía `slug` y `publicId` si existe; botón deshabilitado con «Guardando…» | RF-18, RF-19, RF-31 |
| Guardado exitoso | `shop` actualizado | `toast.success`; se muestran slug y `publicId` devueltos; tienda nueva recibe su `publicId` | RF-20, RF-21 |
| Guardado fallido o slug rechazado | `saveError` | `toast.error` en español; se conservan slug y demás datos | RF-22, RF-23, RF-24 |
| Cambio solo de slug sin guardar | `hasUnsavedChanges = true` | Al salir, `ConfirmDialog` pide confirmación; cancelar permanece; confirmar restaura snapshot y sale | RF-28, RF-29, RF-30 |
| Flujos existentes de tienda | sin cambios | Nombre, descripción, tema, logo, preview de apariencia y guardado siguen funcionando | RF-31 |

## Pruebas y verificación

Alinear con `AGENTS.md` (`npm test` = unit + lint + build; `npm run verify` = lint + cobertura con umbral + build).

| Archivo | Casos mínimos | RF |
|---------|---------------|----|
| `core/utils/shop-slug.spec.ts` | slugify con mayúsculas/espacios/acentos/símbolos/vacío/guiones; URL con y sin `publicId` y slug vacío | RF-7, RF-8, RF-14, RF-15, RF-16, RF-17 |
| `core/services/shop/panel-shop.spec.ts` | `GET/PUT /panel/shop`, `withCredentials`, mapeo `slug`/`publicId`, `FormData` con `slug` y `publicId` condicional, campos existentes intactos | RF-3, RF-18, RF-19, RF-25, RF-26 |
| `core/services/shop/shop-store.spec.ts` | guardado actualiza tienda con slug/publicId; error conserva estado | RF-20, RF-21, RF-22 |
| `views/shop/shop.spec.ts` | precarga, tienda nueva, autogeneración, edición manual, renombre en existente, solo lectura, preview, sin advertencia, guardado/error, dirty/descarte, sin sesión | RF-1 … RF-24, RF-27 … RF-31 |
| `views/shop/shop-unsaved-changes.guard.spec.ts` | confirmación por cambio solo de slug; confirmar/cancelar | RF-28, RF-29, RF-30 |

- **Cobertura:** mínimo del repo 80 % de líneas; objetivo ≥ 90 % en código nuevo, ejecutando `npm run verify`.
- **Demo manual:** móvil (320–375 px) y escritorio; teclado (Tab, Shift+Tab, edición del slug, salida con confirmación); tienda nueva y existente; cambio de nombre con slug autogenerado y con slug manual; vista previa `/shop/{slug}-{publicId}`; guardado exitoso y con error; sin sesión.
- **Sin dependencias nuevas de test ni de producción.**

## Riesgos y mitigaciones

1. **Disponibilidad del contrato en `account-api`/`panel-api`:** `slug` y `publicId` pueden no estar presentes en respuestas antiguas o durante el desarrollo cross-repo. Mitigación: `toShop()` tolera ausencia con `slug: ''` y `publicId: null`; las pruebas usan respuestas con y sin campos y el contrato queda aislado en `PanelShop`.
2. **Divergencia entre autogeneración local y normalización del backend:** el slug generado por el panel es una ayuda de UX; `fes-account-api` normaliza/valida como autoridad. Mitigación: utilidad pura aislada y testeada; los rechazos del backend se muestran y conservan los valores.
3. **Sobrescritura accidental del slug de una tienda existente:** cambiar el nombre no debe reemplazar el slug guardado. Mitigación: `slugEdited = true` al cargar tienda existente y prueba explícita de renombre.
4. **Vista previa incompleta en tienda nueva:** aún no existe `publicId`. Mitigación: `shopPublicPath` devuelve ruta sin `publicId` y la UI indica que se asignará al guardar; prueba de estado pendiente y slug vacío.
5. **`publicId` tratado como editable o enviado vacío:** riesgo de romper el contrato inmutable. Mitigación: señal de solo lectura fuera del formulario; en `PUT` solo se agrega si existe; pruebas de `FormData`.
6. **Cambios de slug no detectados por el guard:** `sameShop` debe incluir el slug. Mitigación: snapshot y comparación ampliados; pruebas del guard con cambio solo de slug.
7. **Regresión de la pantalla existente:** el formulario ya maneja tema, logo, preview y errores. Mitigación: no tocar `ShopPreview` ni las acciones responsivas; pruebas existentes más casos nuevos y `npm run verify`.

## Trazabilidad de requisitos funcionales

| RF | Sección del plan |
|----|------------------|
| RF-1 | §3, §8, §9 |
| RF-2 | §4, §7, §8 |
| RF-3 | §1, §3, §4 |
| RF-4 | §1, §4, §8 |
| RF-5 | §4, §7, §8 |
| RF-6 | §3, §4 |
| RF-7 | §2, §3 |
| RF-8 | §2, §3 |
| RF-9 | §2, §3 |
| RF-10 | §3 |
| RF-11 | §3 |
| RF-12 | §3 |
| RF-13 | §4, §8 |
| RF-14 | §2, §4 |
| RF-15 | §2, §4 |
| RF-16 | §2, §4, §8 |
| RF-17 | §2, §4, §8 |
| RF-18 | §1, §3, §5 |
| RF-19 | §1, §5 |
| RF-20 | §1, §5 |
| RF-21 | §1, §5 |
| RF-22 | §5, §9 |
| RF-23 | §5, §9 |
| RF-24 | §2, §5, §7 |
| RF-25 | §1, §5, §7 |
| RF-26 | §1, §7 |
| RF-27 | §2, §5, §7 |
| RF-28 | §3, §6 |
| RF-29 | §6, §9 |
| RF-30 | §6, §9 |
| RF-31 | §5, §6, §7, §8, §9 |

**Cobertura:** RF-1 … RF-31 (todos). No quedan decisiones pendientes.

## Fuera de alcance

- Implementar o modificar `panel-api`, `account-api`, `catalog-api`, `client-web` o infraestructura.
- Persistir el slug o el `publicId`, generarlo o definir su formato; validar formato, unicidad o reservados como autoridad; normalizar el slug en el backend.
- Construir rutas o redirecciones del storefront o resolver tiendas por `publicId`.
- Gestionar slugs o `public_id` de productos.
- Mostrar advertencia de enlaces rotos al cambiar el slug.
- Cambiar los contratos de `/panel/shop` más allá de incorporar `slug` y `publicId`.
- Rediseñar «Mi tienda», cambiar el lenguaje visual, agregar rutas/navegación o autenticación nueva.
- Mostrar la URL pública en el preview de apariencia existente más allá de la vista previa del campo de slug.

## Orden de implementación sugerido

1. Modelo `Shop`, `ServerShop`, `ShopSaveInput` y utilidad pura `shop-slug.ts` con tests — RF-3, RF-4, RF-7, RF-8, RF-14 … RF-17.
2. `PanelShop`: mapeo de `slug`/`publicId` y `FormData` con `slug` y `publicId` condicional, con tests — RF-1, RF-18, RF-19, RF-20, RF-21, RF-25, RF-26.
3. `ShopView` y `shop.html`: control `slug`, autogeneración/edición manual, `publicId` de solo lectura, vista previa de URL pública y estados de pendiente/vacío — RF-1 … RF-17.
4. Guardado, error, confirmación, dirty tracking y descarte con `savedSnapshot` — RF-18 … RF-24, RF-28 … RF-31.
5. Pruebas de vista, guard y store; `npm run verify` y demo manual móvil/escritorio — RF-1 … RF-31.
