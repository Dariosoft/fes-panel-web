# Tasks 004 — Configuración visual de «Mi tienda» con preview

Tareas de 20–30 minutos, ordenadas por dependencia. Cada una indica los RF que cubre y una condición verificable. No implementar nada fuera de este listado. No quedan decisiones pendientes: pestañas, doble maqueta escritorio/celular, restauración global de colores y límite de 2 MB están resueltos.

## Modelo, constantes y utilidades

- [x] **T1.** Extender `core/models/shop.ts` con `ShopTheme` (`headerBackground`, `headerBorder`, `primary`, `accent`, `componentBorder`) y ampliar `Shop` con `theme: ShopTheme` y `logoUrl: string | null`; crear `core/constants/shop-theme.ts` con `DEFAULT_SHOP_THEME` (`#f8f6f3`, `#3f3a35`, `#5b544e`, `#bd7228`, `#d9d3cd`), `SHOP_COLOR_KEYS` y `HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/`; ampliar `core/constants/shop-limits.ts` con `SHOP_LOGO_ACCEPTED_TYPES = ['image/png','image/jpeg','image/webp']` y `SHOP_LOGO_MAX_BYTES = 2 * 1024 * 1024`.
  **Cubre:** RF-4, RF-6, RF-10, RF-11, RF-45.
  **Done when:** el proyecto compila en TypeScript estricto, `Shop` expone `theme` y `logoUrl`, los defaults y el límite de 2 MB se importan desde un único lugar, el patrón hex acepta seis dígitos con `#` y no hay hosts ni URLs en modelos/constantes.

- [x] **T2.** Crear `core/utils/color-contrast.ts` con utilidades puras `relativeLuminance(hex)`, `contrastRatio(hexA, hexB)` y `pickReadableText(backgroundHex): string` (WCAG 2.x: `(L1+0.05)/(L2+0.05)`, umbral 4.5:1), sin dependencias nuevas y con la misma fórmula documentada para alinear con `client-web`.
  **Cubre:** RF-37, RF-38, RF-39, RF-40.
  **Done when:** las funciones son puras y deterministas, `pickReadableText` devuelve el token de texto claro u oscuro que supera 4.5:1, y el mismo cálculo permite decidir la marca con `primary` cuando su ratio sobre `headerBackground` es ≥ 4.5.

## Frontera HTTP y estado

- [x] **T3.** En `core/services/shop/panel-shop.ts`, mapear `ServerShop` → `Shop` aplicando `theme = { ...DEFAULT_SHOP_THEME, ...serverColors }` y `logoUrl = server.logoUrl ?? null`; agregar `ShopSaveInput { name; description; theme; logoFile: File | null; removeLogo: boolean }` y `save(input): Observable<Shop>` que arma `FormData` con `name`, `description`, los cinco colores hex y, solo cuando corresponda, `logo` y `removeLogo=true`; mantener `${environment.apiBaseUrl}/panel/shop`, `withCredentials: true` y `404 → null` en `get()`.
  **Cubre:** RF-8, RF-43, RF-44, RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-59, RF-60, RF-61.
  **Done when:** el servicio solo construye URLs bajo `${environment.apiBaseUrl}/panel/shop`, el `GET` completa defaults ante colores/logo ausentes y traduce `404` a `null`, el `PUT` es `multipart/form-data` con partes exactas según el estado, y no se llama a `account-api` ni a MinIO.

- [x] **T4.** En `core/services/shop/shop-store.ts`, cambiar `save()` para aceptar `ShopSaveInput` y delegar en `PanelShop.save`; mantener `saving`, `saveError`, `saved` y no borrar `shop` ante error de guardado.
  **Cubre:** RF-51, RF-53, RF-54, RF-55, RF-56.
  **Done when:** `save()` mantiene `saving` durante la petición, deja `saved` en éxito o `saveError` en error, actualiza `shop` con la respuesta y un error no descarta el estado previo ni los valores ingresados.

## Formulario de apariencia en Mi tienda

- [x] **T5.** En `views/shop/shop.ts`, agregar al formulario existente un grupo anidado `theme` con los cinco controles no nulos inicializados en `DEFAULT_SHOP_THEME`, cada uno con `hexColorValidator` (en `views/shop/shop-form.validators.ts`); agregar un único botón «Restaurar colores» que hace `themeGroup.patchValue(DEFAULT_SHOP_THEME)` reponiendo los cinco valores a la vez; bloquear el guardado con formulario inválido y mostrar mensaje en español junto al campo.
  **Cubre:** RF-3, RF-5, RF-6, RF-7, RF-8, RF-45, RF-52.
  **Done when:** un valor no hexadecimal bloquea el envío con mensaje y no se envía la petición; una sola acción «Restaurar colores» repone los cinco valores por defecto (no hay restauración por color); nombre y descripción conservan las reglas de la spec 003.

- [x] **T6.** En `views/shop/shop.ts` y su template, implementar el campo de logo con estado `pendingLogoFile`, `logoPreviewUrl`, `existingLogoUrl` y `removeLogoRequested`: aceptar solo `image/png`, `image/jpeg`, `image/webp`; rechazar sin guardar cuando `file.size > SHOP_LOGO_MAX_BYTES` e informar «El logo no puede superar los 2 MB.»; mostrar vista previa con `FileReader` antes de guardar; mostrar marcador de posición sin logo; permitir quitar el logo; y cancelar la eliminación pendiente al seleccionar un archivo nuevo.
  **Cubre:** RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-49, RF-50.
  **Done when:** PNG/JPG/WebP de hasta 2 MB se aceptan con vista previa; un archivo > 2 MB se rechaza sin quedar como selección pendiente y se informa el límite; un formato distinto se rechaza con mensaje en español; quitar oculta el logo del preview y seleccionar uno nuevo cancela la eliminación.

- [x] **T7.** Cablear en `ShopView` la carga con sesión: `ShopStore.load()` en `ngOnInit`, precarga de nombre, descripción, colores (defaults si faltan) y logo, estado vacío en `404` y error con «Reintentar» (`retry()`).
  **Cubre:** RF-43, RF-44, RF-45, RF-57, RF-58.
  **Done when:** el `200` precarga apariencia y logo, el `404` muestra formulario con valores por defecto, el error de carga muestra el mensaje y «Reintentar» recarga, y los estados son perceptibles por texto y no solo por color.

## Preview en vivo

- [x] **T8.** Crear `views/shop/components/shop-preview/shop-preview.ts|.html` como contenedor presentacional con una tablist accesible (`role="tablist"`, dos `role="tab"`: «Catálogo» y «Detalle de producto», con `aria-selected` y teclado con flechas/Inicio/Fin/Enter/Espacio); «Catálogo» activa por defecto; usa datos de ejemplo fijos de `shop-preview-samples.ts` y no realiza peticiones HTTP.
  **Cubre:** RF-19, RF-20, RF-21, RF-26, RF-27, RF-42.
  **Done when:** la pestaña «Catálogo» está activa al abrir; al cambiar de pestaña se marca la activa y se muestra su contenido; el componente funciona con teclado y no inyecta `HttpClient` ni hace llamadas de red.

- [x] **T9.** Crear `views/shop/components/shop-preview/shop-preview-frame.ts|.html` como maqueta presentacional con inputs `name`, `description`, `logoUrl`, `theme`, `page: 'catalog' | 'product-detail'` y `variant: 'desktop' | 'mobile'`; en cada pestaña renderizar dos marcos del mismo contenido (escritorio y celular) con etiquetas visibles «Escritorio» y «Celular», usando los datos de ejemplo de catálogo o de producto según `page`.
  **Cubre:** RF-22, RF-23, RF-24, RF-25, RF-26.
  **Done when:** cada pestaña muestra exactamente dos maquetas etiquetadas del mismo contenido, la de catálogo usa datos de catálogo, la de detalle usa datos de producto y ambas variantes comparten los mismos inputs.

- [x] **T10.** Aplicar en `ShopPreviewFrame` los cinco colores por variables CSS aisladas del tema del panel (`headerBackground` al header, `headerBorder` al borde inferior, `primary` a marca/acentos, `accent` a botones/checkbox, `componentBorder` a tarjetas/inputs/botones), derivar textos por contraste WCAG con la marca usando `primary` si alcanza 4.5:1 o el texto derivado si no, y mostrar la descripción al pie del catálogo; conectar los inputs a signals derivados del formulario y del logo para actualización en vivo sin guardar.
  **Cubre:** RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-37, RF-39, RF-40, RF-41, RF-42.
  **Done when:** cambiar nombre, descripción, logo, un color o quitar el logo se refleja en todas las maquetas sin guardar; los cinco colores se aplican en su lugar y los textos derivados son legibles según la regla WCAG; la descripción aparece al pie del catálogo.

- [x] **T11.** Integrar la sección «Apariencia» en `views/shop/shop.html` dentro del `form` existente (colores con «Restaurar colores», campo de logo y preview en pestañas), renderizada solo con sesión y formulario activo (`showForm()`), conectando el formulario y el estado de logo a los inputs del preview.
  **Cubre:** RF-1, RF-2, RF-28, RF-29, RF-30, RF-31, RF-42.
  **Done when:** con sesión se ven colores, logo y preview dentro de «Mi tienda»; sin sesión no se renderiza la sección ni se piden datos; no se duplica shell/sidebar y el preview refleja los cambios en vivo.

## Guardado y cambios sin guardar

- [x] **T12.** Cablear el guardado único: construir `ShopSaveInput` (nombre/descripción normalizados, `theme`, `logoFile`/`removeLogo`), llamar `ShopStore.save`, mostrar «Guardando…» deshabilitado durante `saving`, confirmación `role="status"` al éxito y error en español sin resetear el formulario ni el logo; «Guardar» en `[pageActions]` (`sm+`) y en `[pageFooter]` (`sm:hidden`) con `form="shop-form"`.
  **Cubre:** RF-46, RF-47, RF-48, RF-49, RF-50, RF-51, RF-53, RF-54, RF-55, RF-56.
  **Done when:** un solo «Guardar» envía nombre, descripción, cinco colores y logo/`removeLogo` según estado; durante el guardado no se reenvía; el éxito confirma; el error conserva nombre, descripción, colores y logo; en 320 px el botón está en el footer.

- [x] **T13.** Ampliar `hasUnsavedChanges` en `ShopView` para comparar `{ name, description, theme, logoUrl }` normalizados contra `savedSnapshot` y considerar sucio con `pendingLogoFile != null` o `removeLogoRequested`; mantener `shopUnsavedChangesGuard` delegando en `confirmDiscard()` con `ConfirmDialog`.
  **Cubre:** RF-62.
  **Done when:** escribir y volver al estado original no abre el diálogo; cambios de color, logo o eliminación pendiente abren «Descartar cambios»; confirmar permite salir y cancelar/Escape permanece en la pantalla.

## Pruebas y verificación

- [x] **T14.** Escribir `core/utils/color-contrast.spec.ts` y `core/services/shop/panel-shop.spec.ts`: luminancia/ratio/elección de texto y marca con `primary` ≥ 4.5 o derivado; `GET` con defaults si faltan colores/logo y `404 → null`; `PUT` `multipart` con name/description, cinco colores, `logo` solo si hay archivo y `removeLogo=true`; `withCredentials`.
  **Cubre:** RF-37, RF-38, RF-39, RF-40, RF-43, RF-44, RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-59.
  **Done when:** los casos pasan con Vitest y `HttpTestingController`, `verify()` no reporta peticiones inesperadas y el borde de 2 MB (aceptado y rechazado) queda cubierto en la vista.

- [x] **T15.** Escribir/ampliar `core/services/shop/shop-store.spec.ts` y `views/shop/shop.spec.ts`: guardado con apariencia; hex inválido bloquea; «Restaurar colores» repone los cinco a la vez; logo aceptado hasta 2 MB y rechazado por tipo y por > 2 MB; vista previa antes de guardar; quitar/cancelar quitar; error conserva valores; `confirmDiscard` con cambios de color/logo.
  **Cubre:** RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-43, RF-44, RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-51, RF-52, RF-53, RF-54, RF-55, RF-56, RF-57, RF-58, RF-62.
  **Done when:** los casos pasan con `TestBed`, cubren los estados de carga, vacío, error y guardado, y verifican el rechazo de logo > 2 MB sin selección pendiente.

- [x] **T16.** Escribir `views/shop/components/shop-preview/shop-preview.spec.ts` y `views/shop/shop-unsaved-changes.guard.spec.ts`; luego ejecutar `COVERAGE_MIN=90 npm run verify` y la demo manual en móvil (320–375 px) y escritorio con teclado.
  **Cubre:** RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25, RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42, RF-62.
  **Done when:** el preview muestra dos pestañas con «Catálogo» activa y dos maquetas por pestaña, refleja cambios en vivo sin `HttpClient`, el guard cubre sin cambios/confirmar/cancelar, `npm run verify` queda verde con cobertura ≥ 90 % y la demo manual cubre alternar pestañas, rechazo de logo > 2 MB y guardado conjunto.

## Matriz RF → tareas

| RF | Tareas |
|----|--------|
| RF-1 | T11, T15, T16 |
| RF-2 | T11, T15, T16 |
| RF-3 | T5, T15 |
| RF-4 | T1, T15 |
| RF-5 | T5, T15 |
| RF-6 | T1, T5, T15 |
| RF-7 | T5, T15 |
| RF-8 | T3, T5, T15 |
| RF-9 | T6, T15 |
| RF-10 | T1, T6, T15 |
| RF-11 | T1, T6, T15 |
| RF-12 | T6, T15 |
| RF-13 | T6, T15 |
| RF-14 | T6, T15 |
| RF-15 | T6, T15 |
| RF-16 | T6, T15 |
| RF-17 | T6, T15 |
| RF-18 | T6, T15 |
| RF-19 | T8, T16 |
| RF-20 | T8, T16 |
| RF-21 | T8, T16 |
| RF-22 | T9, T16 |
| RF-23 | T9, T16 |
| RF-24 | T9, T16 |
| RF-25 | T9, T16 |
| RF-26 | T8, T9, T16 |
| RF-27 | T8, T16 |
| RF-28 | T10, T11, T16 |
| RF-29 | T10, T11, T16 |
| RF-30 | T10, T11, T16 |
| RF-31 | T10, T11, T16 |
| RF-32 | T10, T16 |
| RF-33 | T10, T16 |
| RF-34 | T10, T16 |
| RF-35 | T10, T16 |
| RF-36 | T10, T16 |
| RF-37 | T2, T10, T14, T16 |
| RF-38 | T2, T14, T16 |
| RF-39 | T2, T10, T14, T16 |
| RF-40 | T2, T10, T14, T16 |
| RF-41 | T10, T16 |
| RF-42 | T8, T10, T11, T16 |
| RF-43 | T3, T7, T14, T15 |
| RF-44 | T3, T7, T14, T15 |
| RF-45 | T1, T3, T5, T7, T14, T15 |
| RF-46 | T3, T12, T14, T15 |
| RF-47 | T3, T12, T14, T15 |
| RF-48 | T3, T12, T14, T15 |
| RF-49 | T3, T6, T12, T14, T15 |
| RF-50 | T3, T6, T12, T14, T15 |
| RF-51 | T4, T12, T15 |
| RF-52 | T5, T15 |
| RF-53 | T4, T12, T15 |
| RF-54 | T4, T12, T15 |
| RF-55 | T4, T12, T15 |
| RF-56 | T4, T12, T15 |
| RF-57 | T7, T15 |
| RF-58 | T7, T15 |
| RF-59 | T3, T14 |
| RF-60 | T3, T14 |
| RF-61 | T3 |
| RF-62 | T13, T15, T16 |

**Cobertura:** RF-1 … RF-62 (todos).
