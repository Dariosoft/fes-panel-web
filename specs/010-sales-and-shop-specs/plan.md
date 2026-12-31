# Plan 010 — Ventas realizadas, detalle editable y configuraciones de tienda

## Objetivo técnico

Implementar en `panel-web` (Angular 21, SPA standalone, TypeScript estricto) las pantallas de «Ventas realizadas», el detalle editable de una venta y la nueva sección «Configuraciones de tienda» descritas en `specs/010-sales-and-shop-specs/spec.md`. El panel consume únicamente `fes-panel-api`: lista paginada de ventas, detalle con `permissions`, `timeline` y `totalsByCurrency`, acciones `accept`/`items`/`ship`, y `GET/PUT /panel/shop/specs` con un objeto único de configuración de tienda (`{id, shopId, whatsappPhone, contactEmail, contactMethod}` / `{whatsappPhone, contactEmail, contactMethod}`). El recálculo de totales, los estados, la autorización de acciones y la persistencia de `shop_specs` quedan del lado del backend.

**Skills y reglas aplicadas:** `AGENTS.md` (Angular 21 standalone, TypeScript estricto, textos de interfaz en español, presentación/HTTP/estado separados, sin llamadas directas a APIs Java, hosts fuera de componentes, CSS legible con una declaración por línea), `/admin-ui-arquitecture` (vistas bajo `views/`, shell persistente en `App`, `PageLayout`, acciones en `[pageActions]` en escritorio y `[pageFooter]` en móvil, componentes reutilizables en `core/components/`, `HelpHint`, `ConfirmDialog`, `StatusPill`, `Select`, `CatalogPagination`), `/angular-developer` (signals, formularios reactivos, `HttpClient` como Observables, `inject()`, navegación con `Router`, Vitest/TestBed) y `/ui-ux-pro-max` (contraste, foco visible, controles ≥ 44 px, responsive desde 320 px, errores accesibles).

**Dependencias:** no se agregan librerías nuevas. Se reutilizan `lucide-angular`, `@angular/forms`, `@angular/router`, `@angular/core/rxjs-interop`, `rxjs`, `HelpHint`, `ConfirmDialog`, `PageLayout`, `StatusPill`, `CatalogPagination`, `ToastService`, `Session`, `PanelCatalog`, `resolveBackendErrorMessage` y el patrón de pruebas con `HttpTestingController`.

**Frontera:** todas las llamadas nuevas salen de `${environment.apiBaseUrl}` por servicios bajo `core/services/`:
- `{apiBaseUrl}/panel/sales` y `{apiBaseUrl}/panel/sales/{orderId}` (listado, detalle, aceptar, guardar ítems, enviar).
- `{apiBaseUrl}/panel/shop/specs` (obtener y actualizar el objeto único de configuración de tienda).
- Los productos para agregar a un pedido se consultan por la frontera existente `{apiBaseUrl}/panel/catalog/products` mediante `PanelCatalog`.

**Contratos correlacionados (contexto, no se modifican otros proyectos):**
- `fes-panel-api`: `GET/PUT /panel/shop/specs` con un objeto `{id, shopId, whatsappPhone, contactEmail, contactMethod}` y cuerpo `PUT {whatsappPhone, contactEmail, contactMethod}`, `GET/POST/PUT /panel/sales` como proxy que reenvía query params, detalle con `permissions` como lista de acciones, `timeline` como `[{eventType, occurredAt, actorRole}]` y `totalsByCurrency: [{currency, total}]`.
- `fes-account-api`: tabla `shop_specs` con una fila por tienda y columnas fijas `id, shop_id, whatsapp_phone, contact_email, contact_method`; al crear la tienda crea la fila con `contact_email` (precargado con el email del vendedor), `contact_method` (`email` por defecto) y `whatsapp_phone` (vacío).
- `fes-order-api`: estados `PLACED`, `PREPARING`, `SHIPPED`, `RECEIVED`; ventas paginadas con ítems de múltiples monedas y `totalsByCurrency`; acciones aceptar/editar/enviar.

## Historias cubiertas

- H1 → opción «Ventas realizadas» en el menú y ruta `/ventas` (RF-1, RF-2, RF-4, RF-5).
- H2 → listado paginado, mini detalle, orden, carga, error, vacío y reintento (RF-10 … RF-19).
- H3 → detalle, línea de tiempo, pills y estados de carga/error/reintento (RF-3, RF-20 … RF-34).
- H4 → «Aceptar pedido» directo en `PLACED` (RF-35, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42).
- H5 → edición en `PREPARING`, «Guardar cambios» separado y actualización de `totalsByCurrency` (RF-43 … RF-55).
- H6 → «Enviar pedido» deshabilitado con cambios sin guardar, confirmación y transición a `SHIPPED` (RF-56 … RF-64).
- H7 → pills de estado con etiquetas, colores fijos y contraste 4.5:1 (RF-31 … RF-34).
- H8 → sección «Configuraciones de tienda» con formulario fijo de tres controles sobre `shop_specs`, `help-hint` predefinido, validaciones y guardado con `PUT` de un objeto (RF-6 … RF-9, RF-66 … RF-85).
- H9 → estados de carga, vacío, error, confirmación y reintento en ventas y configuración (RF-14, RF-15, RF-16, RF-17, RF-27, RF-28, RF-29, RF-79, RF-80, RF-82, RF-83, RF-84).
- Frontera y sesión → 401 con reintento de operación pendiente y uso exclusivo de `fes-panel-api` (RF-65, RF-86 … RF-93).

## Estado actual del proyecto (as-built relevante)

- **Rutas y shell:** `src/app/app.routes.ts` registra `''` (Home), `catalog`, `catalog/new`, `catalog/:id/edit`, `shop`, `categories`, `auth*` y wildcard. `App` (`src/app/app.ts` / `app.html`) mantiene el shell Admin UI persistente (aside, menú móvil, `SessionBar`, `ToastOutlet`) y renderiza full-screen solo para `/auth*`. El menú muestra Catálogo siempre y Mi tienda/Categorías solo con sesión.
- **Vistas y patrones:** `ShopView` usa `PageLayout`, `[pageActions]` en escritorio, `[pageFooter]` en móvil, `ConfirmDialog` para descartar cambios, `HelpHint`, `ReactiveFormsModule` y `ToastService`. `CatalogListView` usa `PageLayout`, `PageHeaderContent`, `StatusPill`, `CatalogPagination`, `ConfirmDialog` y sincroniza `page`/`size` con query params. `CategoriesView` y `ShopView` son el patrón de estados `loading`/error/reintento/guardado.
- **Componentes reutilizables:** `core/components/help-hint` (`app-help-hint` con inputs `text` y `label`), `core/components/confirm-dialog` (`open`, `title`, `message`, `confirmLabel`, `cancelLabel`, `destructive`, outputs `confirmed`/`cancelled`), `core/components/status-pill` (tones `accent`, `muted`, `destructive`), `core/components/select`, `views/catalog-list/components/catalog-pagination` (inputs `page`, `totalPages`; output `pageSelected`), `core/layouts/page-layout` (slots `pageTitle`, `pageActions`, default, `pageFooter`, `footer` input).
- **Servicios existentes:** `core/services/session/session.ts` (`Session`: `authenticated`, `profile`, `openAuthentication()` que recuerda la ruta con `AuthReturnRoute`, `refresh()`, `logout()`), `PanelCatalog` (`GET/POST/PUT {apiBaseUrl}/panel/catalog/products...`), `Catalog`/`CategoriesStore` con patrones de `loading`/`error`/`retry` y recuperación de operación pendiente tras 401 mediante `sessionStorage` (`CatalogRecovery`, `CategoryRecovery`), `ShopStore`/`PanelShop`, `ToastService`, `resolveBackendErrorMessage`.
- **Modelos y utilidades:** `core/models/catalog-product.ts` (`CatalogProduct` con `id`, `name`, `price`, `currency`, `stage`, `owned`, `origin`), `core/models/catalog-page.ts` (`CatalogPage<T>`), `core/constants/session-status.ts`, `core/utils/backend-error-message.ts`. `SessionProfile` autenticado expone `email`.
- **«Mi tienda»:** hoy no contiene configuración de `shop_specs`; no se agrega ni se modifica (RF-66).
- **Pruebas:** Vitest con `TestBed`, `provideHttpClientTesting`/`HttpTestingController`, `provideRouter`, `RouterTestingHarness` y `vi.fn`. `npm test` = unitarios + lint + build; `npm run verify` = lint + cobertura ≥ 80 % de líneas + build.

## Decisiones de arquitectura

### 1. Rutas, menú y navegación

- **Decisión:** registrar en `src/app/app.routes.ts`, antes del wildcard, tres rutas lazy dentro del shell Admin UI (sin `fullScreen`):
  - `/ventas` → `SalesListView` (`views/sales-list/sales-list.ts`), título «Ventas realizadas | Friendly E-Shop».
  - `/ventas/:orderId` → `SaleDetailView` (`views/sales-detail/sale-detail.ts`), título «Detalle de venta | Friendly E-Shop».
  - `/shop-settings` → `ShopSettingsView` (`views/shop-settings/shop-settings.ts`), título «Configuraciones de tienda | Friendly E-Shop».
  Agregar en `App` (`src/app/app.ts` / `app.html`) las opciones de menú «Ventas realizadas» y «Configuraciones de tienda» (escritorio y móvil) dentro de `@if (session.authenticated())`, con iconos de `lucide-angular` (por ejemplo `ShoppingBag`/`Receipt` y `Settings`/`SlidersHorizontal`), `routerLink` a `/ventas` y `/shop-settings`, `routerLinkActive`, y el mismo comportamiento de colapsado en escritorio y cierre del menú móvil que las opciones existentes. En `/ventas`, `/ventas/:orderId` y `/shop-settings`, sin sesión se muestra un mensaje en español de que se requiere iniciar sesión con botón «Iniciar sesión» que llama a `session.openAuthentication()`, sin formularios ni datos.
- **Motivo:** conserva el shell persistente y la convención de rutas actual; las vistas existentes que ya muestran el aviso de sesión (`shop`, `categories`) definen el patrón visual. Las rutas nuevas no necesitan excepción full-screen.
- **Cubre:** RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9.

### 2. Modelos, constantes y presentación de estados de venta

- **Decisión:** crear:
  - `core/constants/sale-status.ts`: `SALE_STATUS` con `placed: 'PLACED'`, `preparing: 'PREPARING'`, `shipped: 'SHIPPED'`, `received: 'RECEIVED'`; `SALE_STATUS_LABELS` («Pedido realizado», «En preparación», «Enviado», «Recibido»); `SALE_STATUS_TONES` con tonos visuales fijos (`sky`, `amber`, `green`, `black`); `SALE_STATUS_ORDER` con el orden de hitos de la línea de tiempo; y `SALE_ACTIONS` con los identificadores de acción (`accept`, `edit`, `ship`) que se interpretan desde `permissions`.
  - `core/models/sale.ts`: `SaleTotalsByCurrency` (`currency`, `total`), `SaleSummary` (`orderId`, `number`, `createdAt`, `status`, `totalsByCurrency: SaleTotalsByCurrency[]`, `itemCount`, `buyerName`), `SalePage` (`items`, `page`, `size`, `totalItems`, `totalPages`), `SaleItem` (`id`, `productId`, `name`, `unitPrice`, `currency`, `quantity`, `subtotal`), `SaleTimelineEvent` (`eventType`, `occurredAt`, `actorRole`), `SaleDetail` (`orderId`, `number`, `createdAt`, `status`, `items`, `totalsByCurrency: SaleTotalsByCurrency[]`, `deliveryAddress`, `deliveryNotes`, `permissions: SaleAction[]`, `timeline: SaleTimelineEvent[]`), `SaleItemsUpdateRequest` (`quantities: { itemId: string; quantity: number }[]`, `removedItemIds: string[]`, `addedItems: { productId: string; quantity: number }[]`) y `SaleDetailDraft` para la edición local. Los ítems de una venta pueden tener distintas monedas; no existe un `total`/`currency` único.
  - `core/utils/sale-format.ts`: `saleDisplayNumber(order)` que garantiza el formato `#xxxxxx` a partir de `number`/`orderId` de la respuesta, `formatSaleDate(iso)`, `formatSaleMoney(total, currency)` con `Intl.NumberFormat('es-AR', { style: 'currency', currency })` o formato equivalente en español y `formatSaleTotals(totalsByCurrency)` que devuelve una línea formateada por moneda; no calcula totales de negocio.
  - Extender `StatusPill` (`core/components/status-pill/status-pill.ts` / `.html` / `.spec.ts`) con tones genéricos nuevos `sky`, `amber`, `green`, `black` que aplican clases fijas de alto contraste (por ejemplo `bg-sky-100 text-sky-950`, `bg-amber-200 text-amber-950`, `bg-green-200 text-green-950`, `bg-black text-white`, con borde correspondiente) y no dependen de los tokens de tema del vendedor. Las vistas de ventas mapean `SaleStatus` a `label` y `tone` con las constantes.
- **Motivo:** centraliza etiquetas, orden de hitos, tonos y acciones en constantes probables de testear; reutiliza el componente de pill existente y garantiza contraste fijo independiente del tema.
- **Cubre:** RF-11, RF-21, RF-22, RF-23, RF-24, RF-25, RF-26, RF-31, RF-32, RF-33, RF-34, RF-93.
- **Multi-moneda:** `SaleSummary` y `SaleDetail` usan `totalsByCurrency` en lugar de `total`/`currency`; el listado (mini detalle) y el detalle muestran una línea formateada por moneda. Los ítems con monedas mixtas están permitidos y el precio sigue sin ser editable.

### 3. Frontera HTTP y estado del listado `PanelSales` / `SalesStore`

- **Decisión:** crear:
  - `core/constants/sales-pagination.ts` con `SALES_DEFAULT_PAGE = 1`, `SALES_PAGE_SIZE = 20`.
  - `core/services/sales/panel-sales.ts` (`PanelSales`, `providedIn: 'root'`) como único cliente de `{environment.apiBaseUrl}/panel/sales`, todos con `withCredentials: true`:
    - `list(query: SaleListQuery): Observable<SalePage>` → `GET /panel/sales` con `HttpParams` `page` y `size` (siempre enviados; el proxy los reenvía). Normaliza la respuesta de servidor a `SalePage` y `SaleSummary`.
    - `get(orderId: string): Observable<SaleDetail>` → `GET /panel/sales/{orderId}`; normaliza `permissions` a lista de acciones y `timeline` a `SaleTimelineEvent[]`.
    - `accept(orderId: string): Observable<SaleDetail>` → `POST /panel/sales/{orderId}/accept` (sin cuerpo).
    - `updateItems(orderId: string, input: SaleItemsUpdateRequest): Observable<SaleDetail>` → `PUT /panel/sales/{orderId}/items` con JSON de cantidades, ítems quitados y productos agregados.
    - `ship(orderId: string): Observable<SaleDetail>` → `POST /panel/sales/{orderId}/ship` (sin cuerpo).
  - `core/services/sales/sales-store.ts` (`SalesStore`, `providedIn: 'root'`): señales `sales`, `page`, `size`, `totalItems`, `totalPages`, `loading`, `error`; `load(page = 1)` solicita `PanelSales.list({ page, size: SALES_PAGE_SIZE })`, ordena la página recibida por `createdAt` descendente de forma estable y actualiza señales; `retry()` llama `load(currentPage)`; `selectPage(page)` valida entero ≥ 1 y solicita la página; `reset()` limpia estado. Si la carga responde 401, llama a `session.openAuthentication()` conservando la ruta actual y muestra el error correspondiente; no se agrega recuperación de listado.
- **Motivo:** sigue la separación HTTP/estado del proyecto y el patrón de `Catalog`/`CategoriesStore`; el tamaño fijo de 20 y el orden descendente quedan en constantes y store. El backend pagina y ordena; el store asegura la presentación ordenada de la página.
- **Cubre:** RF-2, RF-4, RF-5, RF-10, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-19, RF-65, RF-86, RF-87, RF-88, RF-89, RF-92, RF-93.

### 4. Vista de listado «Ventas realizadas»

- **Decisión:** crear `views/sales-list/sales-list.ts` / `.html` / `.spec.ts` (y subcomponente presentacional `views/sales-list/components/sale-summary-card/` si conviene para mantener el template pequeño):
  - `PageLayout` con título «Ventas realizadas» y subtítulo de contexto; sin filtros ni búsqueda (RF-19).
  - Estado sin sesión con mensaje y botón «Iniciar sesión»; con sesión, `ngOnInit` llama `SalesStore.load(1)`.
  - Estado de carga (`role="status"`/`aria-busy`), error con botón «Reintentar», estado vacío cuando no hay ventas, y listado de tarjetas/filas cuando hay resultados.
  - Cada venta muestra el mini detalle: número `#xxxxxx`, fecha/hora formateada, `app-status-pill` con etiqueta/tono de estado, `totalsByCurrency` como una línea formateada por moneda, cantidad de ítems y nombre del comprador. Cada elemento es un enlace o tarjeta operable con teclado que navega a `/ventas/:orderId` con `RouterLink`.
  - Controles de página reutilizando `CatalogPagination` (`[page]="store.page()"`, `[totalPages]="store.totalPages()"`, `(pageSelected)="selectPage($event)"`), con texto accesible en español. Solo se muestran cuando hay más de una página o cuando `totalPages > 0`; en móvil se mantienen dentro del flujo y con botones ≥ 44 px. La vista no muestra tamaño de página variable ni filtros.
  - Errores de carga se muestran en bloque inline y/o `ToastService`; el reintento vuelve a solicitar la página actual.
- **Motivo:** reutiliza el paginador existente (genérico por inputs/outputs) y el patrón de `CatalogListView` sin arrastrar sus filtros ni selección de tamaño. La tarjeta mantiene el mini detalle completo y accesible.
- **Cubre:** RF-1, RF-2, RF-3, RF-4, RF-5, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-19, RF-31, RF-33, RF-34.

### 5. Frontera HTTP, estado y edición del detalle de venta

- **Decisión:**
  - Crear `core/services/sales/sale-detail-store.ts` (`SaleDetailStore`, `providedIn: 'root'`) con señales `detail`, `loading`, `error`, `accepting`, `savingItems`, `shipping`, `orderId`. Métodos:
    - `load(orderId)`: reinicia estado y solicita `PanelSales.get(orderId)`; expone `retry()`; distingue 404/403/otros como error en español con `resolveBackendErrorMessage` y fallback.
    - `accept()`: evita duplicados si `accepting`; llama `PanelSales.accept(orderId)`; en éxito actualiza `detail`; en error conserva `detail` anterior y devuelve el error.
    - `saveItems(input)`: evita duplicados si `savingItems`; llama `PanelSales.updateItems(orderId, input)`; en éxito reemplaza `detail` con la respuesta (ítems y `totalsByCurrency` recalculados por backend); en error conserva el detalle anterior y devuelve el error para que la vista conserve el borrador.
    - `ship()`: evita duplicados si `shipping`; llama `PanelSales.ship(orderId)`; en éxito actualiza `detail` a `SHIPPED`; en error conserva `detail` en `PREPARING`.
    - `reset()` para limpiar al salir.
  - Crear `core/services/sales/sales-recovery.ts` y `core/constants/sales-storage-keys.ts` (`salesPendingOperation` en `sessionStorage`) con el patrón de `CatalogRecovery`: `remember({ kind, orderId, input? })`, `resumeIfPending(replay)`, `clear()`. `SaleDetailStore` inyecta `SalesRecovery` y registra un `effect` sobre `session.authenticated()` que reanuda la operación pendiente (`accept`/`updateItems`/`ship`) con `PanelSales`, limpia al terminar, muestra error si falla y recarga el detalle actual. Ante 401 en `accept`, `saveItems` o `ship`, el store recuerda la operación, llama `session.openAuthentication()` (que conserva `/ventas/:orderId`) y devuelve el error. El store es root para sobrevivir a la navegación a `/auth` y poder reanudar al autenticarse.
  - Crear `core/utils/sale-items.ts` con funciones puras para:
    - Normalizar el borrador editable (`SaleDraftItem`: ítem existente con `itemId` o nuevo con `productId`, `name`, `unitPrice`, `currency`, `quantity`) desde `SaleDetail.items`.
    - `validateDraft(draft)`: cantidad entera ≥ 1; no permitir lista vacía; no permitir productos duplicados por `productId`/`itemId`; devolver mapa de errores y mensajes en español.
    - Construir `SaleItemsUpdateRequest`: `quantities` de ítems existentes con cantidad modificada o todas las existentes; `removedItemIds` de ítems existentes ausentes del borrador; `addedItems` de productos nuevos con `productId` y `quantity`. El precio nunca se incluye en el payload de edición.
    - Comparar borrador contra detalle guardado para `hasUnsavedChanges`.
- **Motivo:** concentra el ciclo de vida de la operación en un store testeable y recuperable tras 401; las utilidades puras permiten verificar las reglas de edición sin renderizar la vista. El backend es la autoridad de los totales por moneda y de las reglas finales; el panel valida experiencia y evita payloads inválidos.
- **Cubre:** RF-20, RF-27, RF-28, RF-29, RF-30, RF-35, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42, RF-43, RF-44, RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-51, RF-52, RF-53, RF-54, RF-55, RF-56, RF-57, RF-58, RF-59, RF-60, RF-61, RF-62, RF-63, RF-64, RF-65, RF-86, RF-87, RF-88, RF-89, RF-92, RF-93.

### 6. Vista de detalle y subcomponentes

- **Decisión:** crear `views/sales-detail/sale-detail.ts` / `.html` / `.spec.ts` y subcomponentes bajo `views/sales-detail/components/`:
  - `sale-timeline/`: recibe `timeline: SaleTimelineEvent[]` y renderiza los 4 hitos fijos desde `SALE_STATUS_ORDER` («Pedido realizado», «En preparación», «Enviado», «Recibido»). Para cada hito busca el evento por `eventType`; si existe, muestra `occurredAt` formateado y `actorRole`; si no existe, lo muestra atenuado (`opacity`/color muted) con texto de pendiente sin fecha. La línea siempre muestra los 4 hitos (RF-23 … RF-26), con `aria-label` y texto en español que no dependa solo del color.
  - `exclusivity-banner/`: franja/banner visible junto a las acciones con icono de candado o información (`lucide-angular`, por ejemplo `Lock`/`Info`), texto fijo «Solo el vendedor puede realizar esta acción» y sin `<img>` ni recurso externo (RF-36). Se muestra cuando el detalle presenta acciones de operación del vendedor según `permissions` (RF-35).
  - `sale-items-editor/` (o lógica integrada en la vista si el template permanece pequeño): muestra ítems con nombre, cantidad editable (input numérico `step=1`, `min=1`, solo entero ≥ 1), precio de solo lectura y botón «Quitar». El botón «Quitar» se deshabilita cuando quedaría el pedido sin ítems; al editar cantidad inválida muestra mensaje inline en español y deshabilita «Guardar cambios». El selector «Agregar producto」 lista productos del catálogo del vendedor obtenidos con `PanelCatalog.list({ page, size: CATALOG_MAX_PAGE_SIZE })` (recorriendo páginas si es necesario), filtrando productos propios (`owned`) y publicados (`stage === 'published'`) y excluyendo los ya presentes; al intentar duplicar muestra mensaje en español. El precio mostrado no es editable.
    - `sale-detail`:
    - Estado sin sesión; con sesión llama `load(route.snapshot.paramMap.get('orderId'))` y muestra carga/error/reintento. Renderiza número, fecha/hora, pill, ítems con cantidades, `totalsByCurrency` como una línea formateada por moneda, dirección de entrega, observaciones y línea de tiempo (RF-21 … RF-30).
    - Acciones según `permissions` y estado: en `PLACED` muestra «Aceptar pedido» y no edición ni envío; al activar llama `accept()` directo, sin `ConfirmDialog`. En `PREPARING` muestra editor, «Guardar cambios» y «Enviar pedido»; «Guardar cambios» llama `saveItems` con el payload del borrador y, al guardar, resetea el borrador desde la respuesta y muestra confirmación; «Enviar pedido» se deshabilita si `hasUnsavedChanges()` o si hay guardado/envío en curso, y al activarlo abre `ConfirmDialog` con texto en español de que la acción cierra la edición; solo al confirmar llama `ship()`. En `SHIPPED`/`RECEIVED` no muestra acciones ni banner.
    - Mientras `accepting`/`savingItems`/`shipping` muestra estados de carga y deshabilita los botones para evitar duplicados; en errores conserva el estado anterior y los valores editados (no resetea el borrador ante fallo de guardado o envío).
    - `hasUnsavedChanges` se calcula con la utilidad pura comparando el borrador con el detalle guardado; tras guardar con éxito o aceptar se inicializa el borrador desde `detail.items`.
  - Los estados de carga/éxito/error usan `role="status"`, `aria-live` o `role="alert"` y mensajes en español, con `ToastService` para confirmaciones/errores de acción.
- **Motivo:** separar timeline, banner y editor mantiene componentes pequeños y con responsabilidades claras; las reglas de edición se concentran en utilidades y el backend sigue siendo dueño de los totales. El detalle reutiliza los componentes visuales existentes y mantiene el lenguaje Admin UI.
- **Cubre:** RF-3, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25, RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42, RF-43, RF-44, RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-51, RF-52, RF-53, RF-54, RF-55, RF-56, RF-57, RF-58, RF-59, RF-60, RF-61, RF-62, RF-63, RF-64, RF-65.

### 7. Frontera `PanelShopSpecs`, estado y utilidades de configuración fija

- **Decisión:**
  - Crear `core/models/shop-spec.ts`:
    ```ts
    export interface ShopSpec {
      id: string;
      shopId: string;
      whatsappPhone: string | null;
      contactEmail: string | null;
      contactMethod: string | null;
    }
    export interface ShopSpecUpdate {
      whatsappPhone: string | null;
      contactEmail: string;
      contactMethod: string;
    }
    ```
  - Crear `core/services/shop/panel-shop-specs.ts` (`PanelShopSpecs`, `providedIn: 'root'`) con base `{environment.apiBaseUrl}/panel/shop/specs`, `withCredentials: true`:
    - `get(): Observable<ShopSpec>` → `GET /panel/shop/specs`; normaliza el objeto único `{id, shopId, whatsappPhone, contactEmail, contactMethod}`.
    - `save(input: ShopSpecUpdate): Observable<ShopSpec>` → `PUT /panel/shop/specs` con cuerpo `{whatsappPhone, contactEmail, contactMethod}`; mapea la respuesta al modelo.
  - Crear `core/services/shop/shop-specs-store.ts` (`ShopSpecsStore`, `providedIn: 'root'`) con señales `spec`, `loading`, `loadError`, `saving`, `saveError`, `saved`; `load()`/`retry()` solicitan `GET`; `save(input)` evita duplicados, solicita `PUT`, actualiza `spec` con la respuesta (o conserva los valores enviados si la respuesta no los trae), marca `saved` y, ante error, conserva los valores del formulario en la vista y expone el error; ante 401 llama `session.openAuthentication()` conservando la ruta.
  - Crear `core/utils/shop-specs.ts` con funciones puras y constantes:
    - `SHOP_CONTACT_METHODS = ['whatsapp', 'email']`, `CONTACT_METHOD_LABELS` («WhatsApp» y «Email»), `SHOP_SPEC_LABELS`, `SHOP_SPEC_HELP_HINTS` (ayudas predefinidas en frontend, incluida la de WhatsApp «Es el número al que el cliente enviará los pedidos»).
    - `WHATSAPP_PLACEHOLDER = 'Ej.: +5491123456789'`, `EMAIL_PATTERN`, `E164_PATTERN = /^\+[1-9]\d{1,14}$/`.
    - `initialShopSpecForm(spec)`: `whatsappPhone` vacío si es nulo, `contactEmail` con `spec.contactEmail ?? ''`, `contactMethod` con `spec.contactMethod` si es opción válida y si no `'email'`; siempre devuelve el formulario con esos tres valores sin estado vacío.
    - `validateShopSpecForm(value)`: email obligatorio y con formato; WhatsApp opcional y, si tiene valor, E.164; método de contacto obligatorio con una sola opción válida entre WhatsApp y Email; devuelve mensajes en español.
    - `buildShopSpecUpdate(value)`: devuelve `{ whatsappPhone: value.whatsappPhone.trim() || null, contactEmail: value.contactEmail.trim(), contactMethod: value.contactMethod }`; no envía etiquetas, tipos, descripciones ni extras.
- **Motivo:** las utilidades puras concentran valores iniciales, validaciones y armado del cuerpo `PUT`; el panel solo edita los tres valores de la fila única y las etiquetas/tipos/ayudas viven en el frontend. El store reutiliza el patrón de estados de `ShopStore`.
- **Cubre:** RF-7, RF-8, RF-9, RF-66, RF-67, RF-68, RF-69, RF-71, RF-72, RF-73, RF-74, RF-75, RF-76, RF-77, RF-78, RF-79, RF-80, RF-81, RF-82, RF-83, RF-84, RF-85, RF-86, RF-87, RF-88, RF-91.

### 8. Vista «Configuraciones de tienda» con formulario fijo

- **Decisión:** crear `views/shop-settings/shop-settings.ts` / `.html` / `.spec.ts`:
  - Ruta `/shop-settings`, `PageLayout` con título «Configuraciones de tienda», acción propia «Guardar» en `[pageActions]` visible desde `sm` y botón «Guardar» en `[pageFooter]` visible solo en móvil, deshabilitado mientras `saving` o si el formulario es inválido; ambos llaman al mismo `save()`.
  - Sin sesión: mensaje y botón «Iniciar sesión»; no se solicita `GET /panel/shop/specs` ni se muestra formulario.
  - Con sesión: `ngOnInit` llama `ShopSpecsStore.load()`; estados de carga, error de carga con botón «Reintentar», y formulario fijo cuando responde la fila. No se usa estado vacío: si la respuesta trae valores vacíos/nulos se aplican los iniciales de `initialShopSpecForm` (email precargado desde `contactEmail`, método `email` seleccionado y WhatsApp vacío con placeholder) (RF-85).
  - Formulario reactivo fijo con tres controles (`whatsappPhone`, `contactEmail`, `contactMethod`) y etiquetas, tipos y ayudas predefinidos en el frontend; no se renderiza dinámicamente por `label`/`type`/`description`/`extras` ni se parsea `extras` JSON:
    - «Número WhatsApp»: `<label>` con `app-help-hint` (descripción «Es el número al que el cliente enviará los pedidos»), input de texto/teléfono (`inputmode="tel"`) con placeholder `WHATSAPP_PLACEHOLDER`, validación opcional/E.164 y mensaje inline en español con `role="alert"`.
    - «Email de contacto»: `<label>` con `app-help-hint` predefinido, input `type="email"`, ayuda asociada por `aria-describedby`, validación obligatoria y formato email, mensaje inline en español con `role="alert"`.
    - «Método de contacto»: `fieldset`/`legend` con `<label>` + `app-help-hint` predefinido, grupo de selección simple (checkbox/radio con `name` único) con las opciones WhatsApp y Email; una sola opción seleccionada, `email` por defecto mediante `initialShopSpecForm`, validación obligatoria y mensaje inline en español.
  - Al guardar: si hay errores de validación, marca todos los controles como tocados, muestra los mensajes y no llama a la API; si es válido, arma `buildShopSpecUpdate` y llama `ShopSpecsStore.save(input)` con `{whatsappPhone, contactEmail, contactMethod}`. En éxito muestra confirmación en español con `ToastService`; en error muestra error en español y conserva los valores editados (el formulario no se reconstruye). Mientras guarda muestra estado de carga y bloquea envíos duplicados.
  - No se agrega nada a `views/shop/shop.*` (RF-66).
- **Motivo:** un formulario fijo con tres controles refleja la fila única de `shop_specs` y evita render dinámico o parseo de metadatos; la ayuda se muestra con el `HelpHint` existente junto a cada etiqueta, cumpliendo el lenguaje visual del panel. La acción de guardado propia queda separada de «Mi tienda».
- **Cubre:** RF-6, RF-7, RF-8, RF-9, RF-66, RF-67, RF-68, RF-69, RF-70, RF-71, RF-72, RF-73, RF-74, RF-75, RF-76, RF-77, RF-78, RF-79, RF-80, RF-81, RF-82, RF-83, RF-84, RF-85, RF-86, RF-87, RF-88, RF-91.

### 9. Presentación, responsive y accesibilidad transversal

- **Decisión:** conservar el lenguaje Admin UI (Tailwind v4, tokens de `src/styles.css`, Fira Sans/Fira Code). Las tres vistas usan `PageLayout` y encabezados con sección en mayúsculas y título; las acciones de listado/detalle/configuración siguen la regla de `admin-ui-arquitecture`: en escritorio `[pageActions]` (`hidden sm:flex`), en móvil las acciones de formularios en `[pageFooter]` y, si hiciera falta, `FloatingMenu` en vistas de lista. Todos los controles interactivos tienen ≥ 44 px de alto, etiquetas visibles asociadas, `aria-label` en botones con icono, foco visible con `focus-visible:inset-ring-2 focus-visible:inset-ring-ring` (inset por contenedores con overflow), mensajes de carga/error/éxito con `role="status"`/`aria-live`/`role="alert"` y texto que no depende solo del color. El CSS nuevo vive en cada componente/vista, con una declaración por línea, reglas separadas y media queries en líneas propias; no se añaden selectores de vista a `src/styles.css`. El banner de exclusividad usa solo icono y texto, sin imagen externa. Los chips y pills de estado usan colores fijos con contraste ≥ 4.5:1 y no heredan los colores del tema de la tienda.
- **Motivo:** cumple los NFR de idioma, accesibilidad, responsive y consistencia visual sin rediseñar el panel.
- **Cubre:** RF-11, RF-23, RF-24, RF-25, RF-31, RF-32, RF-33, RF-34, RF-36, RF-46, RF-70, RF-77, NFR de accesibilidad, idioma y responsive.

### 10. Pruebas y verificación

- **Decisión:** cubrir con Vitest/TestBed:
  - `core/utils/sale-format.spec.ts`: formato `#xxxxxx`, fecha/hora, moneda y `formatSaleTotals` con una línea por moneda.
  - `core/utils/sale-items.spec.ts`: normalización de borrador, cantidades enteras ≥ 1, pedido no vacío, quitar último ítem bloqueado, duplicados, precio no incluido en payload, construcción de `quantities`/`removedItemIds`/`addedItems`, `hasUnsavedChanges`.
  - `core/utils/shop-specs.spec.ts`: valores iniciales (email desde `contactEmail`, método `email`, WhatsApp vacío), validación email obligatorio/formato, WhatsApp opcional/E.164, método obligatorio/selección simple con WhatsApp y Email, construcción del cuerpo `{whatsappPhone, contactEmail, contactMethod}` sin metadatos.
  - `core/services/sales/panel-sales.spec.ts`: `GET` con `page`/`size`, detalle con `permissions`/`timeline`, `accept`, `updateItems` (método, path, cuerpo), `ship`, `withCredentials`, solo `{apiBaseUrl}/panel/sales`.
  - `core/services/sales/sales-store.spec.ts`: carga exitosa con orden `createdAt` descendente, página 1/tamaño 20, cambio de página, loading/error/reintento, vacío, 401 abre autenticación.
  - `core/services/sales/sale-detail-store.spec.ts` y `sales-recovery.spec.ts`: carga/error/404/reintento, aceptar directo, guardar ítems actualiza detalle y `totalsByCurrency`, envío actualiza estado, bloqueo de duplicados, errores conservan estado, 401 recuerda operación, reanuda al autenticarse y recarga.
  - `core/services/shop/panel-shop-specs.spec.ts`: GET del objeto único, PUT con `{whatsappPhone, contactEmail, contactMethod}`, `withCredentials`, solo `{apiBaseUrl}/panel/shop/specs`.
  - `core/services/shop/shop-specs-store.spec.ts`: carga/precarga, error/reintento, guardado, confirmación, error conserva valores, bloqueo de duplicados.
  - `core/components/status-pill/status-pill.spec.ts`: nuevos tonos y clases de contraste fijo.
  - `views/sales-list/sales-list.spec.ts`: sin sesión, carga, error/reintento, vacío, mini detalle con los 6 campos y totales por moneda en una línea por moneda, orden, paginación de 20 y navegación al detalle.
  - `views/sales-detail/sale-detail.spec.ts`: carga/error/reintento/no encontrada; contenido con `totalsByCurrency` en una línea por moneda; ítems en múltiples monedas permitidos; timeline con 4 hitos alcanzados/pendientes; pills; banner de exclusividad; `PLACED` aceptar directo; `PREPARING` editar cantidades/quitar/agregar/duplicados/precio no editable; «Guardar cambios» separado y `totalsByCurrency` actualizado desde la respuesta; «Enviar pedido» deshabilitado con cambios sin guardar y con confirmación; cancelar confirmación; estados de carga/errores; `SHIPPED`/`RECEIVED` sin acciones.
  - `views/shop-settings/shop-settings.spec.ts`: sin sesión, carga/error/reintento, formulario fijo de 3 controles sin render dinámico ni parseo de extras, `help-hint` con descripciones predefinidas, valores iniciales sin datos, validaciones email/WhatsApp/método, guardado con cuerpo `{whatsappPhone, contactEmail, contactMethod}`, confirmación, error conserva valores, guardado bloqueado/duplicados, no muestra configuración en «Mi tienda».
  - `app.spec.ts` / rutas: opciones de menú «Ventas realizadas» y «Configuraciones de tienda» visibles con sesión, rutas `/ventas`, `/ventas/:orderId` y `/shop-settings`, aviso sin sesión.
- **Verificación:** `npm run verify` (lint, cobertura con umbral ≥ 80 % de líneas y build de producción) y demo manual en móvil (320–375 px) y escritorio con teclado, verificando estados de carga, vacío, error, reintento, permisos y confirmaciones.
- **Cubre:** RF-1 … RF-93 (ver matriz).

## Estructura objetivo

```text
src/app/
  app.routes.ts                                      # + /ventas, /ventas/:orderId, /shop-settings
  app.ts / app.html                                  # + opciones «Ventas realizadas» y «Configuraciones de tienda»
  core/
    constants/
      sale-status.ts                                 # NUEVO: estados, etiquetas, tonos, orden de timeline, acciones
      sales-pagination.ts                            # NUEVO: página 1, tamaño 20
      sales-storage-keys.ts                          # NUEVO: clave de operación pendiente en sessionStorage
    models/
      sale.ts                                        # NUEVO: SaleSummary, SalePage, SaleItem, SaleDetail, timeline, acciones, payload de ítems
      shop-spec.ts                                   # NUEVO: ShopSpec, ShopSpecUpdate (objeto único)
    services/
      sales/
        panel-sales.ts / .spec.ts                    # NUEVO: cliente HTTP {apiBaseUrl}/panel/sales
        sales-store.ts / .spec.ts                    # NUEVO: estado del listado paginado
        sale-detail-store.ts / .spec.ts              # NUEVO: estado/acciones del detalle
        sales-recovery.ts / .spec.ts                 # NUEVO: recuperación de operación pendiente tras 401
      shop/
        panel-shop-specs.ts / .spec.ts               # NUEVO: cliente HTTP {apiBaseUrl}/panel/shop/specs
        shop-specs-store.ts / .spec.ts               # NUEVO: carga y guardado de shop_specs
        panel-shop.ts                                # sin cambios (Mi tienda no se modifica)
        shop-store.ts                                # sin cambios
    utils/
      sale-format.ts / .spec.ts                      # NUEVO: número, fecha, moneda, totales por moneda
      sale-items.ts / .spec.ts                       # NUEVO: borrador, validaciones, payload de edición
      shop-specs.ts / .spec.ts                       # NUEVO: valores iniciales, validaciones, cuerpo PUT
    components/
      status-pill/status-pill.ts / .html / .spec.ts  # + tonos sky/amber/green/black de contraste fijo
  views/
    sales-list/
      sales-list.ts / .html / .spec.ts               # NUEVO: listado «Ventas realizadas»
      components/sale-summary-card/                  # NUEVO: mini detalle de venta
    sales-detail/
      sale-detail.ts / .html / .spec.ts              # NUEVO: detalle editable y acciones
      components/
        sale-timeline/                               # NUEVO: 4 hitos alcanzados/pendientes
        exclusivity-banner/                          # NUEVO: banner con icono y texto fijo
        sale-items-editor/                           # NUEVO: cantidades, quitar y agregar productos
    shop-settings/
      shop-settings.ts / .html / .spec.ts            # NUEVO: «Configuraciones de tienda» con formulario fijo de 3 controles
```

- No se agregan dependencias ni se modifican manifiestos de `infra`.
- `views/shop/*`, `views/catalog-list/*` y los servicios de catálogo existentes no cambian; las ventas solo reutilizan `PanelCatalog` y `CatalogPagination`.

## Contrato con `fes-panel-api` (frontera del panel)

| Operación | Método y path | Cuerpo / parámetros | Respuesta esperada | RF |
|-----------|---------------|---------------------|--------------------|----|
| Listar ventas | `GET {apiBaseUrl}/panel/sales?page=<n>&size=20` | Query `page` y `size` (el proxy los reenvía) | Página con ventas (`items`, `page`, `size`, `totalItems`, `totalPages`); cada venta con número, `createdAt`, estado, `totalsByCurrency: [{currency, total}]`, cantidad de ítems y comprador; orden `createdAt` descendente | RF-10 … RF-18, RF-92 |
| Detalle de venta | `GET {apiBaseUrl}/panel/sales/{orderId}` | `withCredentials` | Detalle con número, fecha/hora, ítems (pueden ser de múltiples monedas), `totalsByCurrency: [{currency, total}]`, dirección, observaciones, estado, `permissions` (lista de acciones) y `timeline: [{eventType, occurredAt, actorRole}]`; 404/403/error | RF-20 … RF-30, RF-35, RF-93 |
| Aceptar pedido | `POST {apiBaseUrl}/panel/sales/{orderId}/accept` | Sin cuerpo | Detalle actualizado en `PREPARING` y nuevas `permissions`/`timeline`; error | RF-38 … RF-42 |
| Guardar ítems | `PUT {apiBaseUrl}/panel/sales/{orderId}/items` | JSON con cantidades, ítems quitados y productos agregados | Detalle actualizado con ítems y `totalsByCurrency` recalculados por el backend; error | RF-43 … RF-55, RF-92 |
| Enviar pedido | `POST {apiBaseUrl}/panel/sales/{orderId}/ship` | Sin cuerpo | Detalle actualizado en `SHIPPED` y sin acciones; error | RF-56 … RF-62, RF-64 |
| Obtener specs | `GET {apiBaseUrl}/panel/shop/specs` | `withCredentials` | Objeto único `{id, shopId, whatsappPhone, contactEmail, contactMethod}`; error | RF-67, RF-68, RF-82, RF-83, RF-91 |
| Guardar specs | `PUT {apiBaseUrl}/panel/shop/specs` | JSON `{whatsappPhone, contactEmail, contactMethod}` | Objeto actualizado de `shop_specs` o confirmación; error | RF-78 … RF-81, RF-91 |
| Catálogo para agregar productos | `GET {apiBaseUrl}/panel/catalog/products?page=<n>&size=<n>` | Servicio existente `PanelCatalog` | Productos propiedad del vendedor para el selector de agregar | RF-50 |

- **Formato de errores:** se lee `error.error.message` con `resolveBackendErrorMessage` y fallback en español; 401 dispara `session.openAuthentication()` conservando la ruta actual y, en ventas, guarda la operación pendiente para reintentarla tras autenticarse.
- **Credenciales:** todas las solicitudes usan `withCredentials: true`; la cookie `fes_session` la gestiona `fes-panel-api`.
- **Prohibido:** llamar a `fes-order-api`, `fes-account-api`, `fes-catalog-api` o `fes-notifications-api` directamente; persistir ventas o `shop_specs` fuera de `fes-panel-api`; calcular totales por moneda en el panel; enviar WhatsApp; modificar campos de `shop_specs` distintos de `whatsappPhone`, `contactEmail` y `contactMethod`.

## Flujo de estados y mensajes

| Situación | Estado / condición | UI / mensaje | RF |
|-----------|--------------------|--------------|----|
| Sin sesión en ventas o configuración | `session.authenticated() === false` | Aviso en español y botón «Iniciar sesión»; sin datos ni formulario | RF-4, RF-5, RF-8, RF-9 |
| Listado cargando / con error / vacío | `loading` / `error` / `sales.length === 0` | «Cargando ventas…», error con «Reintentar», estado vacío | RF-14 … RF-17 |
| Listado con resultados | Dato de `GET /panel/sales` | Mini detalle de 6 campos, pill y paginación 20; clic abre `/ventas/:orderId` | RF-11 … RF-13, RF-18, RF-19 |
| Detalle cargando / con error / no encontrado | `loading` / `error` / 404 | Carga, error y reintento; mensaje en español | RF-27 … RF-30 |
| Detalle `PLACED` | `permissions` incluye aceptar | «Aceptar pedido» directo + banner de exclusividad; sin edición/envío | RF-35 … RF-39 |
| Aceptación en curso / fallida / exitosa | `accepting` | Bloqueo de duplicados; error conserva estado; éxito pasa a `PREPARING` | RF-40 … RF-42 |
| Detalle `PREPARING` editado | Cantidad inválida, último ítem, duplicado | Mensaje inline en español; «Guardar cambios» bloqueado si inválido | RF-43 … RF-50 |
| Guardar cambios | `savingItems` | `PUT /items`; éxito actualiza ítems y `totalsByCurrency`; error conserva borrador | RF-51 … RF-55 |
| Enviar pedido | Cambios sin guardar / confirmación | «Enviar pedido» deshabilitado; al activar abre `ConfirmDialog`; cancelar no llama; confirmar envía | RF-56 … RF-63 |
| Detalle `SHIPPED`/`RECEIVED` | Estado final | Sin acciones ni banner de operación | RF-64 |
| Operación de venta 401 | `HttpErrorResponse` 401 | Recuerda operación, abre `/auth` con ruta actual y reintenta al autenticarse | RF-65 |
| Configuración cargando / error | `loading` / `loadError` | Carga, error y «Reintentar» | RF-82 … RF-84 |
| Configuración con valores vacíos | `value` vacío/nulo | Formulario con email de cuenta, método `email` y WhatsApp vacío con placeholder; sin estado vacío | RF-85 |
| Configuración inválida | Email vacío/ inválido, WhatsApp no E.164, sin método | Mensajes en español; guardado bloqueado | RF-72, RF-74, RF-76, RF-77 |
| Guardar configuración | `saving` | `PUT` con `{whatsappPhone, contactEmail, contactMethod}`; éxito confirma; error conserva valores | RF-78 … RF-81 |

## Pruebas y verificación

| Archivo / verificación | Casos mínimos | RF |
|------------------------|---------------|----|
| `core/utils/sale-format.spec.ts` | `#xxxxxx`, fecha/hora, moneda y una línea formateada por moneda | RF-11, RF-21 |
| `core/utils/sale-items.spec.ts` | cantidad entera ≥ 1, pedido no vacío, quitar último, duplicados, precio no editable, ítems de monedas mixtas permitidos, payload de cambios, cambios sin guardar | RF-43 … RF-50, RF-52, RF-58 |
| `core/utils/shop-specs.spec.ts` | valores iniciales, email/WhatsApp/método, cuerpo `{whatsappPhone, contactEmail, contactMethod}` sin metadatos | RF-68 … RF-78, RF-85 |
| `core/services/sales/panel-sales.spec.ts` | listado con `page`/`size`, detalle con `permissions`/`timeline`, accept, updateItems, ship, `withCredentials` | RF-10, RF-20, RF-39, RF-52, RF-57, RF-86, RF-87, RF-92, RF-93 |
| `core/services/sales/sales-store.spec.ts` | orden descendente, página 1/tamaño 20, cambio de página, carga/error/reintento/vacío, 401 | RF-10 … RF-19, RF-65 |
| `core/services/sales/sale-detail-store.spec.ts` / `sales-recovery.spec.ts` | carga/error/reintento, acciones, duplicados, actualización de `totalsByCurrency`, errores conservan estado, 401 con reintento | RF-20, RF-27 … RF-30, RF-38 … RF-65 |
| `core/services/shop/panel-shop-specs.spec.ts` | GET objeto único, PUT `{whatsappPhone, contactEmail, contactMethod}`, `withCredentials` | RF-67, RF-78, RF-91 |
| `core/services/shop/shop-specs-store.spec.ts` | carga, error/reintento, guardado, confirmación, error conserva valores, duplicados | RF-67, RF-78 … RF-84 |
| `core/components/status-pill/status-pill.spec.ts` | tonos nuevos con clases de contraste fijo | RF-31 … RF-34 |
| `views/sales-list/sales-list.spec.ts` | sin sesión, carga/error/reintento/vacío, mini detalle con totales por moneda, orden, paginación 20, navegación | RF-1 … RF-19, RF-31 |
| `views/sales-detail/sale-detail.spec.ts` | contenido con totales por moneda, ítems de monedas mixtas, timeline 4 hitos, pills, banner, accept, editar/guardar/enviar, confirmación, reglas, finales | RF-3, RF-20 … RF-36, RF-38 … RF-64 |
| `views/shop-settings/shop-settings.spec.ts` | sin sesión, formulario fijo de 3 controles, help-hint predefinido, iniciales, validaciones, PUT de objeto, confirmación, error, duplicados | RF-6 … RF-9, RF-66 … RF-85 |
| `app.spec.ts` | menú y rutas nuevas, aviso sin sesión | RF-1 … RF-9 |
| `npm run verify` + demo manual | lint, cobertura ≥ 80 %, build; móvil 320–375 px y escritorio con teclado | RF-1 … RF-93 |

**Cobertura:** RF-1 … RF-93 (todos).

## Matriz de cobertura de RF

| RF | Secciones del plan | RF | Secciones del plan |
|----|--------------------|----|--------------------|
| RF-1 | §1, §4, §10 | RF-47 | §5, §6, §10 |
| RF-2 | §1, §3, §4, §10 | RF-48 | §5, §6, §10 |
| RF-3 | §1, §4, §6, §10 | RF-49 | §5, §6, §10 |
| RF-4 | §1, §3, §4, §10 | RF-50 | §5, §6, §10 |
| RF-5 | §1, §3, §4, §10 | RF-51 | §5, §6, §10 |
| RF-6 | §1, §8, §10 | RF-52 | §5, §6, §10 |
| RF-7 | §1, §8, §10 | RF-53 | §5, §6, §10 |
| RF-8 | §1, §7, §8, §10 | RF-54 | §5, §6, §10 |
| RF-9 | §1, §7, §8, §10 | RF-55 | §5, §6, §10 |
| RF-10 | §3, §4, §10 | RF-56 | §5, §6, §10 |
| RF-11 | §2, §4, §9, §10 | RF-57 | §5, §6, §10 |
| RF-12 | §3, §4, §10 | RF-58 | §5, §6, §10 |
| RF-13 | §3, §4, §10 | RF-59 | §5, §6, §10 |
| RF-14 | §3, §4, §10 | RF-60 | §5, §6, §10 |
| RF-15 | §3, §4, §10 | RF-61 | §5, §6, §10 |
| RF-16 | §3, §4, §10 | RF-62 | §5, §6, §10 |
| RF-17 | §3, §4, §10 | RF-63 | §5, §6, §10 |
| RF-18 | §4, §10 | RF-64 | §5, §6, §10 |
| RF-19 | §3, §4, §10 | RF-65 | §3, §5, §6, §10 |
| RF-20 | §5, §6, §10 | RF-66 | §8, §10 |
| RF-21 | §2, §6, §10 | RF-67 | §7, §8, §10 |
| RF-22 | §2, §6, §10 | RF-68 | §7, §8, §10 |
| RF-23 | §2, §6, §9, §10 | RF-69 | §7, §8, §10 |
| RF-24 | §2, §6, §9, §10 | RF-70 | §8, §9, §10 |
| RF-25 | §2, §6, §9, §10 | RF-71 | §7, §8, §10 |
| RF-26 | §2, §6, §10 | RF-72 | §7, §8, §10 |
| RF-27 | §5, §6, §10 | RF-73 | §7, §8, §10 |
| RF-28 | §5, §6, §10 | RF-74 | §7, §8, §10 |
| RF-29 | §5, §6, §10 | RF-75 | §7, §8, §10 |
| RF-30 | §5, §6, §10 | RF-76 | §7, §8, §10 |
| RF-31 | §2, §4, §6, §9, §10 | RF-77 | §7, §8, §9, §10 |
| RF-32 | §2, §6, §9, §10 | RF-78 | §7, §8, §10 |
| RF-33 | §2, §6, §9, §10 | RF-79 | §7, §8, §10 |
| RF-34 | §2, §4, §6, §9, §10 | RF-80 | §7, §8, §10 |
| RF-35 | §5, §6, §10 | RF-81 | §7, §8, §10 |
| RF-36 | §6, §9, §10 | RF-82 | §7, §8, §10 |
| RF-37 | §5, §6, §10 | RF-83 | §7, §8, §10 |
| RF-38 | §5, §6, §10 | RF-84 | §7, §8, §10 |
| RF-39 | §5, §6, §10 | RF-85 | §7, §8, §10 |
| RF-40 | §5, §6, §10 | RF-86 | §3, §5, §7, §8, §10 |
| RF-41 | §5, §6, §10 | RF-87 | §3, §5, §7, §8, §10 |
| RF-42 | §5, §6, §10 | RF-88 | §3, §5, §7, §8, §10 |
| RF-43 | §5, §6, §10 | RF-89 | §3, §5, §10 |
| RF-44 | §5, §6, §10 | RF-90 | §8, §10 |
| RF-45 | §5, §6, §10 | RF-91 | §7, §8, §10 |
| RF-46 | §5, §6, §10 | RF-92 | §3, §5, §10 |
| — | — | RF-93 | §2, §3, §5, §7, §10 |

**Cobertura:** RF-1 … RF-93 (todos). No quedan dudas abiertas.
