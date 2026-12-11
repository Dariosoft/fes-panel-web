# Plan 004 — Configuración visual de «Mi tienda» con preview

## Objetivo técnico

Ampliar la pantalla **Mi tienda** existente (spec 003) en `panel-web` (Angular 21, SPA standalone, TypeScript estricto) para que el vendedor autenticado configure la apariencia de su tienda y la previsualice sin salir del panel:

- Cinco colores de tema con valores por defecto y una única acción que restaura los cinco a la vez.
- Un logo propio (PNG/JPG/WebP, máximo 2 MB) con vista previa y opción de quitarlo.
- Un **preview en vivo** dentro de dos pestañas —«Catálogo» y «Detalle de producto»— y, en cada pestaña, **dos maquetas del mismo contenido**: una de escritorio (PC) y otra de celular, con datos de ejemplo fijos y sin llamadas a APIs.
- Un **único guardado** que incluye nombre, descripción, colores y logo mediante `PUT /panel/shop` con `multipart/form-data`.

El trabajo respeta la arquitectura Angular standalone existente y el flujo `ShopView` → `ShopStore` → `PanelShop`, conserva el lenguaje visual Admin UI del panel (spec 003) y no rediseña la pantalla más allá de la nueva sección de configuración visual. Cubre **RF-1 … RF-62** de la spec 004.

**Skills/reglas aplicadas:** `AGENTS.md`, `/admin-ui-arquitecture` (shell, `views/`, `core/` por categoría, `PageLayout`, acciones responsivas, guard cerca de la vista), `/angular-developer` (signals, `HttpClient` como Observables, formularios reactivos v21, patrón de tabs accesible, `CanDeactivateFn`, accesibilidad, Vitest) y `/ui-ux-pro-max` (contraste 4.5:1, objetivos táctiles ≥ 44 px, feedback no dependiente solo del color, responsive desde 320 px, CSS legible).

**Dependencias:** no se agregan librerías nuevas. Se reutilizan `@angular/forms`, `@angular/common` (`DOCUMENT`), `rxjs`, `lucide-angular`, `PageLayout`, `ConfirmDialog`, el patrón de lectura de archivos de `ImageSelector` y la sesión existente. No se añade autenticación ni librería de color: el cálculo de contraste es una utilidad propia pura.

## Historias cubiertas

- H1 → elegir los cinco colores de la tienda (RF-3, RF-4, RF-6, RF-7, RF-8).
- H2 → restaurar los cinco colores por defecto de una sola vez (RF-5).
- H3 → logo con vista previa, límite de 2 MB y opción de quitarlo (RF-9 … RF-18).
- H4 → preview en vivo en dos pestañas con doble maqueta escritorio/celular (RF-19 … RF-42).
- H5 → guardado único de nombre, descripción, colores y logo (RF-46 … RF-52).
- H6 → estados de carga, error y confirmación (RF-53 … RF-58).
- Acceso y sesión → sección solo con sesión (RF-1, RF-2).
- Flujo seguro → salida con cambios sin guardar en colores/logo (RF-62).

## Estado actual del proyecto (as-built relevante)

- **Ruta y navegación:** `app.routes.ts` registra `shop` lazy → `ShopView` con `title` y `canDeactivate: [shopUnsavedChangesGuard]`. `app.html` ya muestra «Mi tienda» en móvil y aside solo con `session.authenticated()`.
- **Vista:** `src/app/views/shop/shop.ts` (`ShopView`) usa `ReactiveFormsModule` con `name` y `description`, gate de sesión (mensaje «Iniciá sesión…»), estados de carga/vacío/edición/error/éxito, `savedSnapshot` y `confirmDiscard()` para el guard. `shop.html` usa `PageLayout`, «Guardar» en `[pageActions]` (`sm+`) y en `[pageFooter]` (`sm:hidden`), y `ConfirmDialog`.
- **Estado:** `src/app/core/services/shop/shop-store.ts` (`ShopStore`) con signals `shop`, `loading`, `loadError`, `notFound`, `saving`, `saveError`, `saved`, y acciones `load()`, `retry()`, `save(shop)`.
- **HTTP:** `src/app/core/services/shop/panel-shop.ts` (`PanelShop`) construye `${environment.apiBaseUrl}/panel/shop`, `get(): Observable<Shop | null>` con `404 → null`, y `save(shop)` con `PUT` **JSON** `{ name, description }`, ambos con `withCredentials: true`.
- **Modelo:** `src/app/core/models/shop.ts` → `Shop { name; description: string | null }`.
- **Constantes:** `src/app/core/constants/shop-limits.ts` → `SHOP_NAME_MIN_LENGTH=1`, `SHOP_NAME_MAX_LENGTH=80`, `SHOP_DESCRIPTION_MAX_LENGTH=1000`. `product-limits.ts` ya modela `MAX_IMAGE_BYTES` y el patrón de límite de archivo.
- **Patrón de archivo:** `ImageSelector` lee `File` con `FileReader` a data URL, valida tamaño (`maxImageBytes`) y expone mensaje en español. `PanelCatalog.toFormData` arma `FormData` y adjunta `File` con corchete.
- **Estilos:** Tailwind v4, tema Admin UI oscuro; tokens `accent`, `border`, `muted`, `destructive`, `foreground`, `ring`; foco con `focus-visible:inset-ring-2`. CSS legible (una declaración por línea).
- **Pruebas:** Vitest (`ng test --watch=false`) con `TestBed`, `provideHttpClientTesting`/`HttpTestingController`, `provideRouter` y `vi.fn`; `npm run coverage` + `scripts/check-coverage.mjs`.

### Brecha de contrato cross-repo (relevante)

- `account-api` (spec 003 propia) define colores/logo y `PUT /accounts/shop` con logo opcional/`removeLogo=true`, pero hoy solo existe `name`/`description`. `panel-api` ya reenvía cuerpo y `Content-Type` sin recomponer (`save_shop(body, content_type)`), por lo que **puede** proxyar `multipart` cuando `account-api` lo soporte.
- Por lo tanto, el panel-web consume un `PUT multipart` cuyo soporte completo en `account-api`/`panel-api` es **dependencia externa**. Este plan **no** modifica esas APIs (fuera de alcance, RF-59/60/61). La forma exacta del JSON de respuesta (colores planos vs. objeto anidado, nombre del campo de logo) debe confirmarse con `account-api`; el mapeo queda aislado en `PanelShop` (`ServerShop` → `Shop`) para absorber cambios.

## Decisiones de arquitectura

### 1. Modelo y constantes de apariencia

- **Decisión:** extender `core/models/shop.ts` con `ShopTheme` y ampliar `Shop`:
  ```ts
  interface ShopTheme {
    headerBackground: string;
    headerBorder: string;
    primary: string;
    accent: string;
    componentBorder: string;
  }
  interface Shop {
    name: string;
    description: string | null;
    theme: ShopTheme;
    logoUrl: string | null;
  }
  ```
  Agregar `core/constants/shop-theme.ts` con `DEFAULT_SHOP_THEME` (`#f8f6f3`, `#3f3a35`, `#5b544e`, `#bd7228`, `#d9d3cd`), `SHOP_COLOR_KEYS` y `HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/` (seis dígitos con `#`, alineado con account-api RF-15). Ampliar `shop-limits.ts` con `SHOP_LOGO_ACCEPTED_TYPES` (`image/png`, `image/jpeg`, `image/webp`) y `SHOP_LOGO_MAX_BYTES = 2 * 1024 * 1024` (2 MB).
- **Motivo:** `Shop` es el modelo de dominio de la vista; los defaults, el formato hexadecimal y el límite de 2 MB son constantes de dominio reutilizables. El `Shop` interno no depende de la forma exacta del JSON externo, que se adapta en `PanelShop`.
- **Cubre:** RF-4, RF-6, RF-10, RF-11, RF-45.

### 2. Frontera HTTP `PanelShop` con `FormData` y defaults

- **Decisión:** mantener `PanelShop` como único punto que conoce `${environment.apiBaseUrl}/panel/shop`. `get()` mapea `ServerShop` → `Shop` aplicando `theme = { ...DEFAULT_SHOP_THEME, ...serverColors }` y `logoUrl = server.logoUrl ?? null` (tolera ausencia). Incorporar un tipo de entrada `ShopSaveInput { name; description; theme; logoFile: File | null; removeLogo: boolean }` y `save(input): Observable<Shop>` que arma `FormData`:
  - `name`, `description` (siempre) — RF-47.
  - `headerBackground`, `headerBorder`, `primary`, `accent`, `componentBorder` (siempre, hex) — RF-48.
  - `logo` (archivo) **solo** si `logoFile` viene — RF-49.
  - `removeLogo=true` **solo** si `removeLogo` — RF-50.
  - `withCredentials: true`; respuesta mapeada a `Shop`.
- **Motivo:** concentra URL/`HttpClient`/`FormData` en el servicio (AGENTS, `/admin-ui-arquitecture`); los componentes no conocen hosts ni campos del backend. Aislar el mapeo en `PanelShop` absorbe la forma exacta del contrato.
- **Cubre:** RF-8, RF-43, RF-44, RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-59, RF-60, RF-61.

### 3. Estado en `ShopStore` y una única acción «Guardar»

- **Decisión:** `ShopStore` conserva sus signals; `save()` pasa a aceptar `ShopSaveInput` y delegar en `PanelShop.save`. La vista sigue siendo dueña del formulario y de la selección de logo pendiente; el store es la fuente de verdad de la tienda cargada/guardada. Se mantiene **un solo** botón «Guardar» (header `sm+`, footer móvil) que envía todo junto; no hay acciones separadas de apariencia ni de alta/edición.
- **Motivo:** RF-51 prohíbe guardados independientes; separar estado/presentación/HTTP es regla del repo.
- **Cubre:** RF-1, RF-2, RF-43, RF-51, RF-56.

### 4. `ShopView`: misma pantalla, nueva sección

- **Decisión:** dentro del `form` existente, agregar una sección «Apariencia» debajo de nombre/descripción: cinco selectores de color con el botón único «Restaurar colores», el control de logo y el preview en pestañas. Se mantiene el gate de sesión, el estado vacío (`404`), la precarga y el `ConfirmDialog`. Las secciones de la configuración visual solo se renderizan con sesión y formulario activo (`showForm()`).
- **Motivo:** la spec amplía «Mi tienda», no crea una pantalla nueva; RF-1/RF-2 exigen la sección solo con sesión y el lenguaje visual se conserva.
- **Cubre:** RF-1, RF-2, RF-43.

### 5. Formulario reactivo: grupo `theme`, validación hexadecimal y restauración global

- **Decisión:** agregar al `formBuilder.group` existente un grupo anidado `theme` con los cinco controles no nulos inicializados en `DEFAULT_SHOP_THEME`, cada uno con un validador `hexColorValidator` (rechaza lo que no cumpla `HEX_COLOR_PATTERN`). Un único botón «Restaurar colores» hace `themeGroup.patchValue(DEFAULT_SHOP_THEME)`, reponiendo los cinco valores a la vez; no existe restauración por color individual (RF-5). El nombre y la descripción mantienen las reglas de la spec 003. Antes de guardar se normaliza nombre/descripción y se usan los hex tal cual (RF-52). Si el formulario es inválido, `save()` marca tocados y **no** envía (RF-7). Mensaje en español por campo, junto al control, p. ej. «Usá un color hexadecimal de seis dígitos, por ejemplo #5b544e.»
- **Motivo:** medir/validar antes de enviar satisface RF-7 y RF-52; un grupo anidado con un único `patchValue` implementa la restauración global de RF-5 y mantiene el tipado estricto.
- **Cubre:** RF-3, RF-5, RF-6, RF-7, RF-8, RF-45, RF-52.

### 6. Carga, precarga y `404` (sin cambios de flujo)

- **Decisión:** mantener `load()` en `ngOnInit` con sesión (RF-43). Al llegar la tienda, `applyShop()` precarga nombre, descripción, los cinco colores (con defaults si faltan, RF-45) y el logo; el `404` sigue mostrando el estado vacío con el mismo formulario y los colores por defecto. Error de carga mantiene `loadError` + «Reintentar» (`retry()`).
- **Motivo:** RF-44/RF-45/RF-57/RF-58; se reutiliza el comportamiento probado de la spec 003.
- **Cubre:** RF-43, RF-44, RF-45, RF-57, RF-58.

### 7. Logo: selección, validación de 2 MB, vista previa y eliminación

- **Decisión:** control de archivo único (`<input type="file" [accept]>`) con estado en `ShopView` (`pendingLogoFile`, `logoPreviewUrl`, `existingLogoUrl`, `removeLogoRequested`).
  - **Aceptar** solo `image/png`, `image/jpeg`, `image/webp`; si no, rechazar con mensaje en español (RF-10, RF-17).
  - **Tamaño:** rechazar si `file.size > SHOP_LOGO_MAX_BYTES` (2 MB) sin asignarlo como selección pendiente (no se guarda) e informar «El logo no puede superar los 2 MB.» (RF-11, RF-18).
  - **Vista previa** del archivo seleccionado con `FileReader` → data URL (patrón de `ImageSelector`) antes de guardar (RF-12).
  - **Sin logo ni selección pendiente:** marcador de posición (RF-13).
  - **Quitar logo** visible cuando hay logo existente o selección pendiente; al elegirlo se limpia la selección, el preview deja de mostrar logo (RF-14, RF-15) y se marca `removeLogoRequested`.
  - **Seleccionar archivo nuevo tras pedir quitar:** cancela la eliminación pendiente y reactiva el archivo (RF-16).
  - El archivo solo se adjunta al guardar si hay selección pendiente (RF-49); el borrado envía `removeLogo=true` (RF-50).
- **Motivo:** replica el patrón accesible y validado ya usado para imágenes, sin reutilizar el carrusel múltiple de `ImageSelector`.
- **Cubre:** RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-49, RF-50.

### 8. Regla de contraste WCAG compartida

- **Decisión:** crear una utilidad pura `core/utils/color-contrast.ts` con `relativeLuminance(hex)`, `contrastRatio(hexA, hexB)` y `pickReadableText(backgroundHex): string` que devuelve el token de texto (claro/oscuro) que supera 4.5:1. La marca del preview usa `primary` si `contrastRatio(primary, headerBackground) >= 4.5`, y en caso contrario el texto derivado sobre `headerBackground` (RF-39, RF-40). El texto sobre `headerBackground`, `primary` y `accent` se deriva con la misma regla (RF-37).
- **Motivo:** RF-37/RF-38 exigen la **misma regla que client-web**; implementarla como función pura y probada permite replicarla idénticamente en `client-web`. `client-web` (spec 005) define el comportamiento esperado pero aún no tiene implementación; la fórmula (luminancia relativa WCAG 2.x + ratio `(L1+0.05)/(L2+0.05)` + umbral 4.5:1) se documenta en el código y en la prueba para alinear ambos repos.
- **Cubre:** RF-37, RF-38, RF-39, RF-40.

### 9. Preview en vivo: pestañas «Catálogo» / «Detalle de producto» con doble maqueta

- **Decisión:** crear un contenedor de la sección `views/shop/components/shop-preview/` (`ShopPreview`, standalone) que:
  - Renderiza una **tablist accesible** (`role="tablist"` con dos `role="tab"`: «Catálogo» y «Detalle de producto») y un `role="tabpanel"` por pestaña. Patrón de tabs con teclado (flechas, Inicio, Fin, Enter/Espacio) y `aria-selected`. La pestaña «Catálogo» queda activa al abrir la sección (RF-19, RF-20, RF-21).
  - En la pestaña activa muestra **dos maquetas del mismo contenido**: una de escritorio y otra de celular, cada una etiquetada de forma visible en español («Escritorio» / «Celular») (RF-22, RF-23).
  - La pestaña «Catálogo» usa datos de ejemplo de catálogo (RF-24); la pestaña «Detalle de producto» usa datos de ejemplo de producto (RF-25). Los datos de ejemplo son **fijos** (constante local, sin `HttpClient`) (RF-26) y el componente **no** realiza peticiones (RF-27).
  - Un subcomponente presentacional `ShopPreviewFrame` (o una variante del mismo `ShopPreview`) recibe `page: 'catalog' | 'product-detail'`, `variant: 'desktop' | 'mobile'` y los inputs `name`, `description`, `logoUrl`, `theme`, y dibuja la maqueta correspondiente. Ambas maquetas de una pestaña comparten el mismo contenido; solo cambia el ancho/encuadre (marco de escritorio vs. marco de celular).
  - Se alimenta de signals derivados del formulario y del estado de logo, por lo que se actualiza **sin guardar** en todas las maquetas y en ambas pestañas (RF-28 … RF-31, RF-42).
- **Motivo:** `/admin-ui-arquitecture` ubica componentes atados a una vista en `views/<view>/components/`; el preview es presentacional y no debe ser fuente de verdad ni llamar APIs. Las dos maquetas por pestaña satisfacen la decisión resuelta de mostrar escritorio y celular del mismo contenido; el patrón de tabs accesible cumple RF-19 … RF-23 y los NFR de teclado.
- **Cubre:** RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25, RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-42.

### 10. Aplicación de los cinco colores y datos de ejemplo en el preview

- **Decisión:** el preview se aísla del tema oscuro del panel mediante variables CSS en su raíz (p. ej. `[style.--shop-header-bg]="theme().headerBackground"`) y estilos legibles (una declaración por línea). Mapeo (idéntico en la maqueta de escritorio y en la de celular):
  - `headerBackground` → fondo del header del preview (RF-32).
  - `headerBorder` → borde inferior del header (RF-33).
  - `primary` → marca y acentos primarios (RF-34), con la regla de contraste de §8.
  - `accent` → botones y checkbox de ejemplo (RF-35).
  - `componentBorder` → bordes de tarjetas, inputs y botones (RF-36).
  - Textos derivados por contraste (§8) sobre los fondos aplicados (RF-37 … RF-40).
  - Descripción de la tienda al pie del catálogo del preview (RF-41).
  - Nombre, descripción, logo y colores se reflejan en vivo en todas las maquetas (RF-28 … RF-31).
- **Motivo:** RF-32 … RF-41; aislar tokens evita que el preview contamine (o sea contaminado por) el Admin UI.
- **Cubre:** RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-37, RF-39, RF-40, RF-41.

### 11. Acciones responsivas y Admin UI

- **Decisión:** conservar `PageLayout` y el patrón de acciones: «Guardar» en `[pageActions]` (`sm+`) y en `[pageFooter]` (`sm:hidden`); un solo `form="shop-form"` dispara `ngSubmit`. La sección «Apariencia» se apila en una columna desde 320 px. En escritorio los dos marcos del preview se muestran lado a lado (escritorio ancho + celular angosto); en pantallas pequeñas se apilan uno debajo del otro sin desbordar ni provocar scroll horizontal. Cada color es una fila con etiqueta visible y campo hexadecimal accesible; el logo y su botón de quitar cumplen ≥ 44 px y foco visible interno. No se rediseña el resto de la pantalla.
- **Motivo:** NFR de accesibilidad/responsive y regla de acciones responsivas del skill; RF-51 (un solo guardado).
- **Cubre:** RF-3, RF-6, RF-9, RF-14, RF-51 y NFR.

### 12. Guardado, confirmación, error y cambios sin guardar

- **Decisión:**
  - **Guardar:** construir `ShopSaveInput` (nombre/descripción normalizados, `theme` del formulario, `logoFile`/`removeLogo` del estado) y llamar `ShopStore.save`. `saving` muestra «Guardando…» y deshabilita el botón (RF-56, RF-51).
  - **Éxito:** `saved` + confirmación `role="status"` (p. ej. «Guardaste la apariencia de tu tienda.»), se refresca `savedSnapshot` y se limpian selección/eliminación pendientes (RF-53).
  - **Error:** `saveError` con mensaje en español, sin resetear el formulario ni el logo; se conservan los valores ingresados (RF-54, RF-55).
  - **Cambios sin guardar:** ampliar `hasUnsavedChanges` para comparar nombre, descripción, los cinco colores normalizados y el estado de logo (`pendingLogoFile != null` o `removeLogoRequested`). El guard `shopUnsavedChangesGuard` sigue delegando en `confirmDiscard()` con `ConfirmDialog` (RF-62).
- **Motivo:** RF-53 … RF-56, RF-62; se reutiliza el guard y el diálogo ya existentes.
- **Cubre:** RF-51, RF-53, RF-54, RF-55, RF-56, RF-62.

### 13. Accesibilidad y mensajes no dependientes del color

- **Decisión:** etiquetas visibles y `aria-describedby` para color/logo; mensajes de validación de hex, formato y tamaño (2 MB) con texto en español; pestañas con semántica de tabs y navegación por teclado; maquetas etiquetadas («Escritorio» / «Celular»); estados de carga/éxito/error con `role="status"`/`role="alert"`; el preview se marca como región descriptiva («Vista previa de la tienda») para no confundir a lectores de pantalla y no duplicar landmarks; objetivos táctiles ≥ 44 px y foco visible.
- **Motivo:** NFR de la spec 004 y reglas `/ui-ux-pro-max`.
- **Cubre:** NFR de accesibilidad, RF-7, RF-17, RF-18, RF-21, RF-23.

## Estructura objetivo

```
src/app/
  core/
    constants/
      shop-theme.ts                     # NUEVO: DEFAULT_SHOP_THEME, SHOP_COLOR_KEYS, HEX_COLOR_PATTERN
      shop-limits.ts                    # + SHOP_LOGO_ACCEPTED_TYPES, SHOP_LOGO_MAX_BYTES = 2 MB
    models/
      shop.ts                           # + ShopTheme; Shop { name, description, theme, logoUrl }
    services/shop/
      panel-shop.ts / .spec.ts          # GET mapea defaults; PUT multipart (ShopSaveInput)
      shop-store.ts / .spec.ts          # save(ShopSaveInput)
    utils/
      color-contrast.ts / .spec.ts      # NUEVO: luminancia, ratio, pickReadableText (regla WCAG)
  views/shop/
    shop.ts / .html / .spec.ts          # + grupo theme, reset global, estado logo, pestañas, guard ampliado
    shop-form.validators.ts             # + hexColorValidator
    shop-unsaved-changes.guard.ts/.spec # sin cambio de firma
    components/
      shop-preview/                     # NUEVO: contenedor con tabs Catálogo/Detalle
        shop-preview.ts / .html / .spec.ts
        shop-preview-samples.ts         # datos de ejemplo fijos (catálogo y detalle)
        shop-preview-frame.ts / .html / .spec.ts   # maqueta presentacional (page + variant)
      shop-logo-field/                  # NUEVO (opcional): input de archivo + vista previa + quitar
        shop-logo-field.ts / .html / .spec.ts
```

- **CSS:** cualquier estilo nuevo (pestañas, marcos del preview, logo) con una declaración por línea, reglas separadas y media queries en líneas propias; preferir clases Tailwind y variables CSS del preview.

## Contrato con `panel-api` (frontera de la tienda)

| Operación | Método y path | Cuerpo | Respuesta esperada | RF |
|-----------|---------------|--------|--------------------|----|
| Consultar mi tienda | `GET {apiBaseUrl}/panel/shop` | — | `200` → `ServerShop` (nombre, descripción, cinco colores, logo/URL); `404` → sin tienda (`null`) | RF-43, RF-44, RF-45 |
| Guardar mi tienda | `PUT {apiBaseUrl}/panel/shop` | `multipart/form-data`: `name`, `description`, cinco colores, `logo` (opcional), `removeLogo=true` (opcional) | `200` → tienda resultante | RF-46 … RF-51 |

- **Credenciales:** `withCredentials: true`; la sesión viaja por la cookie que ya gestiona `panel-api`.
- **Modelo externo tolerado en `PanelShop` (`ServerShop`):** nombre/descripción siempre; colores y logo **opcionales** en la lectura (se completan con defaults/`null`). La forma exacta (colores planos vs. objeto anidado, campo de logo) **debe confirmarse con `account-api`/`panel-api`**; el mapeo a `Shop` queda aislado.
- **Prohibido (RF-59/60/61):** llamar directo a `account-api`, subir a MinIO o gestionar la imagen; la frontera es exclusivamente `${environment.apiBaseUrl}/panel/shop`.
- **Dependencia externa:** el soporte de `multipart` y de colores/logo en `account-api` (spec 003 propia) y su proxy en `panel-api` es responsabilidad de esos repos; no se modifica aquí.

## Flujo de carga, guardado y errores

| Situación | Estado | UI | RF |
|-----------|--------|----|----|
| `GET` en curso | `loading = true` | «Cargando tu tienda…» (`role="status"`, `aria-busy`) | RF-43 |
| `GET` `404` | `notFound = true` | Estado vacío + formulario con colores por defecto | RF-45 |
| `GET` sin colores | defaults aplicados | Cinco colores por defecto en formulario y preview | RF-45 |
| `GET` `200` | tienda + snapshot | Precarga nombre, descripción, colores y logo | RF-44 |
| `GET` error | `loadError` | «No pudimos cargar tu tienda. Intentá de nuevo.» + «Reintentar» | RF-57, RF-58 |
| Hex inválido | formulario inválido | Mensaje junto al color; no se envía | RF-7 |
| Archivo de logo inválido (tipo) | rechazo local | Mensaje en español | RF-17 |
| Archivo de logo mayor de 2 MB | rechazo local sin guardar | «El logo no puede superar los 2 MB.» | RF-18 |
| `PUT` en curso | `saving = true` | «Guardando…» deshabilitado | RF-56 |
| `PUT` `200` | `shop` actualizado, snapshot | Confirmación «Guardaste la apariencia de tu tienda.» | RF-53 |
| `PUT` error | `saveError` | Mensaje en español, **conserva** formulario y logo | RF-54, RF-55 |
| Salida con cambios | `hasUnsavedChanges` | `ConfirmDialog` descarta/sigue editando | RF-62 |

## Preview en vivo (detalle)

- **Pestañas** (RF-19 … RF-23): tablist con «Catálogo» (activa al abrir) y «Detalle de producto»; `aria-selected`, teclado (flechas/Inicio/Fin/Enter/Espacio).
- **Datos de ejemplo fijos** (RF-26): catálogo con varias tarjetas de producto y un detalle con imagen/atributos; sin `HttpClient` (RF-27).
- **Doble maqueta por pestaña** (RF-22, RF-23): en cada pestaña, un marco de escritorio y un marco de celular con el mismo contenido; etiquetas visibles «Escritorio» y «Celular».
- **Catálogo:** header (con logo + nombre + marca), grid de tarjetas, checkbox y botones de ejemplo, y descripción de la tienda al pie (RF-24, RF-41).
- **Detalle de producto:** header consistente y bloque de producto; `componentBorder` en tarjetas/inputs/botones; `accent` en botones (RF-25, RF-35, RF-36).
- **Reactividad:** `computed` a partir de valores del formulario y estado de logo; cualquier cambio (nombre, descripción, colores, logo, quitar logo) se refleja en todas las maquetas de ambas pestañas sin guardar (RF-28 … RF-31, RF-42).
- **Contraste:** marca con `primary` si alcanza 4.5:1, si no texto derivado; textos sobre los fondos por contraste (§8) (RF-37, RF-39, RF-40).

## Cambios sin guardar (guard)

- **Ubicación/firma:** se mantiene `views/shop/shop-unsaved-changes.guard.ts` (`CanDeactivateFn<ShopView>` → `confirmDiscard()`) y su registro en `app.routes.ts`.
- **Detección ampliada:** el snapshot guardado incluye `{ name, description, theme, logoUrl }`; `hasUnsavedChanges` compara esos campos normalizados **y** considera sucio si hay `pendingLogoFile` o `removeLogoRequested`. Escribir y volver al estado original no dispara el diálogo.
- **Cubre:** RF-62.

## Pruebas (Vitest)

`npm run unit` (Vitest) con `TestBed`, `provideHttpClient` + `provideHttpClientTesting`, `HttpTestingController` y `provideRouter`.

| Archivo | Casos mínimos | RF |
|---------|---------------|----|
| `core/utils/color-contrast.spec.ts` | luminancia, ratio y elección de texto; marca con `primary` ≥ 4.5 y derivado si no | RF-37 … RF-40 |
| `core/services/shop/panel-shop.spec.ts` | `GET` con defaults si faltan colores/logo; `PUT` `multipart` con name/description, cinco colores, `logo` solo si hay archivo, `removeLogo=true`; `404`→`null` | RF-43 … RF-50, RF-59 |
| `core/services/shop/shop-store.spec.ts` | guardado con apariencia actualiza `shop`; error conserva estado | RF-53 … RF-56 |
| `views/shop/shop.spec.ts` | hex inválido bloquea; «Restaurar colores» repone los cinco a la vez; logo aceptado hasta 2 MB / rechazado por tipo y por >2 MB; vista previa antes de guardar; quitar/cancelar quitar; guardado conjunto; error conserva valores; `ConfirmDialog` con cambios de color/logo | RF-1 … RF-18, RF-43 … RF-56, RF-62 |
| `views/shop/components/shop-preview/shop-preview.spec.ts` | dos pestañas con catálogo activa por defecto; cambio de pestaña; cada pestaña renderiza dos maquetas (escritorio y celular); aplica los cinco colores; texto derivado; nombre/descripción/logo/colores reactivos; sin `HttpClient` | RF-19 … RF-42 |
| `views/shop/shop-unsaved-changes.guard.spec.ts` | cambios de color/logo piden confirmación; sin cambios permite salir | RF-62 |

- **Cobertura:** mínimo del repo 80 % de líneas (`AGENTS.md`); se apunta a **≥ 90 %** para el código nuevo, como en specs previas, sin bajar el total. Ejecutar `npm run verify`.
- **Demo manual:** móvil (320–375 px) y escritorio; teclado (Tab, Shift+Tab, flechas en tabs, Enter, Escape); estados de carga, vacío, error de carga con reintento, guardado, error de guardado y salida con cambios; alternar pestañas y comprobar que ambas maquetas (escritorio y celular) reflejan los cambios sin guardar y con contraste legible; rechazo de logo > 2 MB.
- No se agregan frameworks ni dependencias de test.

## Riesgos

1. **Contrato cross-repo de apariencia:** `account-api`/`panel-api` aún no soportan colores/logo `multipart`. Mitigación: aislar el mapeo en `PanelShop`, mockear el contrato acordado y verificar contra la API antes de cerrar; la forma exacta del JSON se confirma con `account-api`.
2. **Contraste distinto a client-web:** si las fórmulas divergen, el preview y el storefront no coinciden. Mitigación: utilidad pura idéntica y prueba con valores conocidos; alinear con `client-web` spec 005.
3. **Caso contradictorio logo + `removeLogo`:** account-api lo tiene como duda abierta. Mitigación: en el cliente, seleccionar un archivo cancela `removeLogo` (RF-16) y el guardado nunca envía ambos.
4. **Dos maquetas por pestaña duplican marcado:** riesgo de divergencia entre la vista de escritorio y la de celular. Mitigación: un único componente presentacional `ShopPreviewFrame` parametrizado por `page` y `variant`, con los mismos datos y tokens; el contenedor de tabs solo compone.
5. **Fuga de estilos del preview:** el tema oscuro del panel puede filtrarse al preview. Mitigación: variables CSS y selectores acotados en la raíz del componente.
6. **Cobertura y ramas de error:** validaciones de hex/logo, límite exacto de 2 MB y estados de error suelen quedar sin cubrir. Mitigación: pruebas explícitas por rama, incluido el borde de 2 MB (2 MB se acepta, 2 MB + 1 byte se rechaza).

## Trazabilidad de requisitos funcionales

| RF | Sección del plan |
|----|------------------|
| RF-1 | §3, §4, §13 |
| RF-2 | §3, §4 |
| RF-3 | §5, §11 |
| RF-4 | §1, §5 |
| RF-5 | §5 |
| RF-6 | §1, §5, §11 |
| RF-7 | §5, §13 |
| RF-8 | §2, §5 |
| RF-9 | §7, §11 |
| RF-10 | §1, §7 |
| RF-11 | §1, §7 |
| RF-12 | §7 |
| RF-13 | §7, §11 |
| RF-14 | §7, §11 |
| RF-15 | §7, §10 |
| RF-16 | §7 |
| RF-17 | §7, §13 |
| RF-18 | §7, §13 |
| RF-19 | §9, §10 |
| RF-20 | §9 |
| RF-21 | §9, §13 |
| RF-22 | §9, §10 |
| RF-23 | §9, §13 |
| RF-24 | §9, §10 |
| RF-25 | §9, §10 |
| RF-26 | §9 |
| RF-27 | §9 |
| RF-28 | §9, §10 |
| RF-29 | §9, §10 |
| RF-30 | §9, §10 |
| RF-31 | §9, §10 |
| RF-32 | §10 |
| RF-33 | §10 |
| RF-34 | §10 |
| RF-35 | §10 |
| RF-36 | §10 |
| RF-37 | §8, §10 |
| RF-38 | §8 |
| RF-39 | §8, §10 |
| RF-40 | §8, §10 |
| RF-41 | §10 |
| RF-42 | §9, §10 |
| RF-43 | §2, §3, §6 |
| RF-44 | §1, §2, §6 |
| RF-45 | §1, §2, §5, §6 |
| RF-46 | §2, Contrato |
| RF-47 | §2 |
| RF-48 | §2 |
| RF-49 | §2, §7 |
| RF-50 | §2, §7 |
| RF-51 | §3, §11, §12 |
| RF-52 | §5, §6 |
| RF-53 | §12 |
| RF-54 | §12 |
| RF-55 | §12 |
| RF-56 | §3, §12 |
| RF-57 | §6, §12 |
| RF-58 | §6, §12 |
| RF-59 | §2, Contrato |
| RF-60 | §2, Contrato |
| RF-61 | Contrato |
| RF-62 | §12 |

**Cobertura:** RF-1 … RF-62 (todos). No quedan decisiones pendientes: las pestañas, la doble maqueta escritorio/celular, la restauración global de colores y el límite de 2 MB están resueltos e incorporados.

## Fuera de alcance

- Implementar o modificar `panel-api`, `account-api`, `client-web` o infraestructura.
- Almacenar colores o logo en `panel-web`; subir imágenes a MinIO; aplicar el tema en el storefront.
- Persistir los colores de texto derivados (solo se calculan para el preview).
- Botones separados de alta/edición o guardado independiente de apariencia (RF-51).
- Rediseñar «Mi tienda» o cambiar el lenguaje visual del panel.
- Autenticación nueva (se reutiliza la sesión existente).
- Preview de otras páginas distintas de catálogo y detalle, o más de dos maquetas por pestaña.
- Cambiar el esquema de productos de la spec 002.

## Orden de implementación sugerido

1. Modelo `ShopTheme`/`Shop`, `shop-theme.ts` y `shop-limits.ts` (defaults, patrón hex, tipos permitidos, `SHOP_LOGO_MAX_BYTES = 2 MB`) — RF-4, RF-6, RF-10, RF-11.
2. Utilidad `color-contrast.ts` (WCAG) — RF-37 … RF-40.
3. `PanelShop`: `ServerShop`→`Shop` con defaults y `save(ShopSaveInput)` `multipart` — RF-8, RF-43 … RF-50, RF-59.
4. `ShopStore.save(ShopSaveInput)` — RF-51 … RF-56.
5. `ShopView`: grupo `theme`, validación hex, botón «Restaurar colores», estado de logo con límite de 2 MB, sección «Apariencia» y guard ampliado — RF-1 … RF-18, RF-52, RF-62.
6. Componente `ShopPreview` con pestañas y `ShopPreviewFrame` (escritorio/celular, datos de ejemplo, colores, contraste) — RF-19 … RF-42.
7. Guardado conjunto, confirmación y error con conservación de valores; guard de cambios sin guardar — RF-51, RF-53 … RF-56, RF-62.
8. Pruebas Vitest de utilidad, servicios, store, vista, preview y guard; `npm run verify` y demo manual móvil/escritorio — RF-1 … RF-62.
