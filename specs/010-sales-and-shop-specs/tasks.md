# Tasks 010 — Ventas realizadas, detalle editable y configuraciones de tienda

Ordenadas por dependencia. Cada tarea estima ~20–30 min. No implementar código fuera de este listado ni tocar archivos fuera de `panel-web`.

## Base de modelos, constantes y utilidades

- [x] **T1.** Crear `src/app/core/constants/sale-status.ts` (`SALE_STATUS`, `SALE_STATUS_LABELS`, `SALE_STATUS_TONES`, `SALE_STATUS_ORDER`, `SALE_ACTIONS`), `src/app/core/constants/sales-pagination.ts` (`SALES_DEFAULT_PAGE = 1`, `SALES_PAGE_SIZE = 20`), `src/app/core/constants/sales-storage-keys.ts`, `src/app/core/models/sale.ts` (`SaleTotalsByCurrency`, `SaleSummary`, `SalePage`, `SaleItem`, `SaleTimelineEvent`, `SaleDetail`, `SaleItemsUpdateRequest`, `SaleAction`; `SaleSummary` y `SaleDetail` con `totalsByCurrency: [{currency, total}]` en lugar de `total`/`currency`) y `src/app/core/utils/sale-format.ts` (`saleDisplayNumber`, `formatSaleDate`, `formatSaleMoney`, `formatSaleTotals`), con `sale-format.spec.ts`.
  **RFs:** RF-11, RF-12, RF-13, RF-21, RF-22, RF-23, RF-24, RF-25, RF-26, RF-31, RF-32, RF-33, RF-34, RF-93
  **Done when:** las pruebas de formato cubren `#xxxxxx`, fecha/hora, moneda y una línea formateada por moneda; los modelos y constantes de estados, hitos y acciones compilan sin errores, admiten ítems de monedas mixtas y no calculan totales de negocio.

- [x] **T2.** Crear `src/app/core/models/shop-spec.ts` (`ShopSpec` con `id`, `shopId`, `whatsappPhone`, `contactEmail`, `contactMethod`; `ShopSpecUpdate` con `whatsappPhone`, `contactEmail`, `contactMethod`) y `src/app/core/utils/shop-specs.ts` con `initialShopSpecForm`, `validateShopSpecForm`, `buildShopSpecUpdate`, `SHOP_CONTACT_METHODS`, `SHOP_SPEC_HELP_HINTS`, `E164_PATTERN`, `WHATSAPP_PLACEHOLDER` y patrones de email, con `shop-specs.spec.ts`.
  **RFs:** RF-68, RF-69, RF-71, RF-72, RF-73, RF-74, RF-75, RF-76, RF-77, RF-78, RF-85
  **Done when:** las pruebas cubren valores iniciales (email precargado desde `contactEmail`, método `email`, WhatsApp vacío con placeholder), email obligatorio/formato, WhatsApp opcional/E.164, método obligatorio con una sola opción entre WhatsApp y Email y cuerpo `{whatsappPhone, contactEmail, contactMethod}` sin metadatos ni parseo de extras.

- [x] **T3.** Crear `src/app/core/utils/sale-items.ts` (normalización de borrador, validación de cantidad entera ≥ 1, pedido no vacío, quitar último ítem, duplicados, precio no editable, ítems de monedas mixtas permitidos, `hasUnsavedChanges` y construcción de `SaleItemsUpdateRequest`) con `sale-items.spec.ts`.
  **RFs:** RF-43, RF-44, RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-52, RF-58
  **Done when:** las pruebas verifican cada regla de edición, que el precio nunca entra en el payload, que los ítems de monedas mixtas se conservan y que `hasUnsavedChanges` detecta altas, bajas y cambios de cantidad.

## Frontera HTTP y estado de ventas

- [x] **T4.** Crear `src/app/core/services/sales/panel-sales.ts` y `panel-sales.spec.ts`: `list({page, size})`, `get(orderId)`, `accept(orderId)`, `updateItems(orderId, input)` y `ship(orderId)` contra `${environment.apiBaseUrl}/panel/sales`, con `withCredentials: true`, query `page`/`size` en el listado, normalización de `permissions` y `timeline`, y sin construir URLs fuera del servicio.
  **RFs:** RF-10, RF-20, RF-39, RF-52, RF-57, RF-86, RF-87, RF-92, RF-93
  **Done when:** `panel-sales.spec.ts` verifica método, path, query, cuerpo, `withCredentials`, normalización de detalle y que el cliente solo referencia `{apiBaseUrl}/panel/sales`.

- [x] **T5.** Crear `src/app/core/services/sales/sales-store.ts` y `sales-store.spec.ts`: señales de listado, `load(page = 1)` con `size = 20`, ordenación estable por `createdAt` descendente, `selectPage`, `retry`, `reset`, estados de carga/error/vacío y manejo de 401 con `session.openAuthentication()`.
  **RFs:** RF-2, RF-4, RF-5, RF-10, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-19, RF-65, RF-86, RF-87, RF-88, RF-89, RF-92
  **Done when:** las pruebas cubren página inicial 1/tamaño 20, cambio de página, orden descendente, estados de carga/error/reintento/vacío y redirección de autenticación ante 401.

- [x] **T6.** Crear `src/app/core/services/sales/sales-recovery.ts`, `sale-detail-store.ts` y sus specs: carga/retry del detalle, `accept`, `saveItems`, `ship` con bloqueo de duplicados, actualización del detalle y `totalsByCurrency` desde respuestas, conservación del estado anterior ante errores, memoria de operación pendiente tras 401 y reanudación al autenticarse.
  **RFs:** RF-20, RF-27, RF-28, RF-29, RF-30, RF-35, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42, RF-51, RF-52, RF-53, RF-54, RF-55, RF-56, RF-57, RF-61, RF-62, RF-63, RF-64, RF-65, RF-86, RF-87, RF-88, RF-89, RF-92, RF-93
  **Done when:** las pruebas verifican carga exitosa/fallida/404, aceptación directa, guardado que reemplaza ítems y `totalsByCurrency`, envío a `SHIPPED`, errores que conservan detalle, 401 que recuerda y reanuda la operación y ausencia de cálculo de totales en el panel.

## Frontera HTTP y estado de `shop_specs`

- [x] **T7.** Crear `src/app/core/services/shop/panel-shop-specs.ts` (`GET` un objeto `{id, shopId, whatsappPhone, contactEmail, contactMethod}` y `PUT` con `{whatsappPhone, contactEmail, contactMethod}` contra `${environment.apiBaseUrl}/panel/shop/specs` con `withCredentials: true`), `src/app/core/services/shop/shop-specs-store.ts` (señales de carga/error/guardado/confirmación, `load`, `retry`, `save` con bloqueo de duplicados y manejo de 401) y sus specs.
  **RFs:** RF-7, RF-8, RF-9, RF-67, RF-78, RF-79, RF-80, RF-81, RF-82, RF-83, RF-84, RF-85, RF-86, RF-87, RF-88, RF-91
  **Done when:** las pruebas verifican GET/PUT del objeto único, método, path, cuerpo `{whatsappPhone, contactEmail, contactMethod}`, `withCredentials`, estados de carga/error/reintento, confirmación de guardado, conservación de valores ante error y bloqueo de envíos duplicados.

## Componente de pill y shell

- [x] **T8.** Extender `src/app/core/components/status-pill/status-pill.ts` / `.html` / `.spec.ts` con los tonos `sky`, `amber`, `green` y `black` con clases fijas de contraste ≥ 4.5:1, sin depender del tema de la tienda; conservar los tonos existentes.
  **RFs:** RF-31, RF-32, RF-33, RF-34
  **Done when:** las pruebas de `StatusPill` verifican los nuevos tonos y sus clases fijas, y los tonos existentes siguen funcionando.

- [x] **T9.** Registrar en `src/app/app.routes.ts` las rutas lazy `/ventas` (`SalesListView`), `/ventas/:orderId` (`SaleDetailView`) y `/shop-settings` (`ShopSettingsView`) antes del wildcard, con títulos en español. Agregar en `src/app/app.ts` / `app.html` las opciones «Ventas realizadas» y «Configuraciones de tienda» en el menú de escritorio y móvil dentro de `@if (session.authenticated())`, con iconos, `routerLink`, `routerLinkActive`, colapso y cierre de menú móvil; actualizar `app.spec.ts`.
  **RFs:** RF-1, RF-6, RF-7, RF-2, RF-3
  **Done when:** las rutas abren sus componentes, el menú muestra las opciones solo con sesión en escritorio y móvil, las rutas operativas conservan el shell Admin UI y las pruebas de rutas/menú pasan.

## Vista de listado de ventas

- [x] **T10.** Crear `src/app/views/sales-list/sales-list.ts` / `.html` / `.spec.ts` y el subcomponente `components/sale-summary-card/` (si se usa) con `PageLayout`, aviso sin sesión con botón «Iniciar sesión», carga, error con reintento, vacío, mini detalle de 6 campos (número `#xxxxxx`, fecha/hora, pill, `totalsByCurrency` como una línea formateada por moneda, cantidad de ítems, nombre del comprador), navegación a `/ventas/:orderId`, controles de página con `CatalogPagination` reutilizado a tamaño 20 y sin filtros.
  **RFs:** RF-1, RF-2, RF-3, RF-4, RF-5, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-19, RF-31, RF-33, RF-34
  **Done when:** los tests cubren todos los estados, el mini detalle completo, el orden/paginación de 20 y la navegación al detalle, y la vista no muestra filtros ni selector de tamaño.

## Vista de detalle de venta

- [x] **T11.** Crear `src/app/views/sales-detail/components/sale-timeline/` y `exclusivity-banner/` con sus specs: línea de tiempo de 4 hitos fijos («Pedido realizado», «En preparación», «Enviado», «Recibido»), alcanzados con fecha/hora y `actorRole`, pendientes atenuados y siempre visibles; banner con icono de candado/información y texto fijo «Solo el vendedor puede realizar esta acción», sin imagen externa.
  **RFs:** RF-22, RF-23, RF-24, RF-25, RF-26, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-93
  **Done when:** los tests verifican los 4 hitos con y sin eventos, textos/fechas/actores, pendientes atenuados, accesibilidad y banner con icono y texto sin `<img>` externo.

- [x] **T12.** Crear `src/app/views/sales-detail/components/sale-items-editor/` (o lógica equivalente si el template queda pequeño) y su spec: cantidades editables solo enteras ≥ 1 con mensaje inline en español, precio de solo lectura, ítems de monedas mixtas permitidos, botón «Quitar» deshabilitado cuando quedaría el pedido vacío, selector de productos del catálogo del vendedor con `PanelCatalog` filtrando propios/publicados, bloqueo de duplicados con mensaje, y emisión del borrador/payload sin precio.
  **RFs:** RF-43, RF-44, RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-52, RF-58
  **Done when:** los tests cubren cantidades inválidas, intento de quitar el último ítem, ítems de monedas mixtas permitidos, agregar solo productos del catálogo del vendedor, duplicados bloqueados y precio no editable.

- [x] **T13.** Crear `src/app/views/sales-detail/sale-detail.ts` / `.html` / `.spec.ts` con carga por `orderId`, estados de carga/error/reintento/no encontrada, render de número, fecha/hora, ítems, `totalsByCurrency` como una línea formateada por moneda, dirección, observaciones, pill, timeline, banner, acciones según `permissions` y estado, «Aceptar pedido» directo sin confirmación, bloqueo de duplicados y conservación del estado ante error.
  **RFs:** RF-3, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25, RF-26, RF-27, RF-28, RF-29, RF-30, RF-35, RF-36, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42, RF-64, RF-65
  **Done when:** los tests cubren todos los estados, el contenido del detalle, `PLACED` con aceptación directa, transición a `PREPARING`, errores que conservan estado y `SHIPPED`/`RECEIVED` sin acciones.

- [x] **T14.** Integrar la edición en `sale-detail`: borrador local desde `detail.items`, `hasUnsavedChanges`, «Guardar cambios」 separado que llama `saveItems` y actualiza ítems y `totalsByCurrency` desde la respuesta, mensajes de error conservando el borrador, «Enviar pedido」 deshabilitado con cambios sin guardar, confirmación previa con `ConfirmDialog` existente y cancelación sin llamada, envío con bloqueo de duplicados y transición a `SHIPPED`; completar `sale-detail.spec.ts`.
  **RFs:** RF-43, RF-44, RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-51, RF-52, RF-53, RF-54, RF-55, RF-56, RF-57, RF-58, RF-59, RF-60, RF-61, RF-62, RF-63, RF-65
  **Done when:** los tests verifican que «Guardar cambios」 y «Enviar pedido」 son acciones separadas, que `totalsByCurrency` se actualiza con la respuesta, que «Enviar pedido」 se deshabilita con cambios sin guardar, que el modal confirma/cancela correctamente y que los fallos conservan estado y ediciones.

## Vista de configuraciones de tienda

- [x] **T15.** Implementar en `src/app/views/shop-settings/` los tres controles fijos del formulario con sus specs: «Número WhatsApp» con `app-help-hint` cuya descripción es «Es el número al que el cliente enviará los pedidos», placeholder `WHATSAPP_PLACEHOLDER`, validación opcional/E.164; «Email de contacto» con `app-help-hint` predefinido, input `type="email"` obligatorio con formato y precargado desde `contactEmail`; «Método de contacto» con `app-help-hint` predefinido y grupo de selección simple (checkbox/radio) con opciones WhatsApp y Email y `email` por defecto; mensajes de validación en español con `role="alert"`/`aria-describedby`. No usar render dinámico por `label`/`type`/`description`/`extras` ni parsear `extras` JSON.
  **RFs:** RF-68, RF-69, RF-70, RF-71, RF-72, RF-73, RF-74, RF-75, RF-76, RF-77, RF-85
  **Done when:** los tests verifican el formulario fijo de tres controles, las etiquetas/tipos/ayudas predefinidas, el `help-hint` de WhatsApp con su descripción, las opciones WhatsApp/Email, los valores iniciales, las validaciones y que no se leen ni editan `label`/`type`/`description`/`extras`.

- [x] **T16.** Crear `src/app/views/shop-settings/shop-settings.ts` / `.html` / `.spec.ts` con ruta `/shop-settings`, `PageLayout`, título, aviso sin sesión, carga/error/reintento, formulario fijo sin estado vacío, valores iniciales (email precargado desde `contactEmail`, método `email`, WhatsApp vacío), acción propia «Guardar」 en `[pageActions]` y `[pageFooter]` móvil, envío con `PUT` de `{whatsappPhone, contactEmail, contactMethod}`, confirmación con `ToastService`, error conservando valores y bloqueo de envíos duplicados; verificar que «Mi tienda」 no muestra configuración de `shop_specs`.
  **RFs:** RF-6, RF-7, RF-8, RF-9, RF-66, RF-67, RF-68, RF-69, RF-70, RF-71, RF-72, RF-73, RF-74, RF-75, RF-76, RF-77, RF-78, RF-79, RF-80, RF-81, RF-82, RF-83, RF-84, RF-85
  **Done when:** los tests cubren todos los estados, el formulario fijo con valores iniciales, validaciones que bloquean el guardado, el cuerpo `{whatsappPhone, contactEmail, contactMethod}` enviado, la confirmación, el error que conserva valores y que `views/shop/*` no contiene la configuración.

## Presentación, regresión y cierre

- [x] **T17.** Revisar accesibilidad y responsive de `views/sales-list/`, `views/sales-detail/` y `views/shop-settings/` en 320 px y escritorio: etiquetas asociadas, `aria-label` en botones de icono, foco visible con `focus-visible:inset-ring-2 focus-visible:inset-ring-ring`, controles ≥ 44 px, mensajes con `role="status"`/`aria-live`/`role="alert"`, acciones en `[pageActions]`/`[pageFooter]`, CSS por componente con una declaración por línea y sin selectores de vista en `src/styles.css`; ampliar pruebas de plantilla y accesibilidad.
  **RFs:** RF-11, RF-23, RF-24, RF-25, RF-33, RF-36, RF-70, RF-77
  **Done when:** las tres vistas son operables con teclado desde 320 px, los estados no dependen solo del color, no hay estilos de vista en `src/styles.css` y las pruebas de plantilla pasan.

- [x] **T18.** Ejecutar regresión completa: ampliar `app.spec.ts` y las pruebas de rutas para opciones de menú, sesión/no sesión, `/ventas`, `/ventas/:orderId` y `/shop-settings`; barrer `src/app` para confirmar que las nuevas llamadas solo referencian `{apiBaseUrl}/panel/sales`, `{apiBaseUrl}/panel/shop/specs` y `{apiBaseUrl}/panel/catalog/products` mediante servicios, que no se llama a APIs de dominio ni se envía WhatsApp, que no se calculan totales por moneda y que `GET/PUT /panel/shop/specs` usan el objeto único.
  **RFs:** RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9, RF-65, RF-86, RF-87, RF-88, RF-89, RF-90, RF-91, RF-92, RF-93
  **Done when:** la regresión de rutas/sesión/frontera pasa y el barrido no encuentra llamadas directas a APIs Java ni persistencia fuera de `fes-panel-api`.

- [x] **T19.** Ejecutar `npm run verify` (lint, cobertura con umbral ≥ 80 % de líneas y build de producción) y corregir cualquier fallo; revisar que el bundle no incorpore hosts de API fuera de `environment`.
  **RFs:** RF-1 … RF-93
  **Done when:** `npm run verify` termina en verde con cobertura ≥ 80 % de líneas y el build de producción es correcto.

- [ ] **T20.** Demo manual completa en móvil (320–375 px) y escritorio con teclado: sin sesión y con sesión, «Ventas realizadas» con paginación de 20 y mini detalle con totales por moneda, detalle con timeline y pills, aceptar directo, editar/guardar cambios con `totalsByCurrency` actualizado, ítems de monedas mixtas, enviar con confirmación y con cambios sin guardar bloqueado, `SHIPPED`/`RECEIVED` sin acciones, banner de exclusividad, «Configuraciones de tienda» con formulario fijo de 3 controles y `help-hint`, valores iniciales sin datos, validaciones y guardado con `PUT` de objeto, errores/reintentos y 401 con reintento de operación pendiente.
  **RFs:** RF-1 … RF-93
  **Done when:** el checklist de la spec se cumple sin errores de consola y los estados de carga, vacío, error, confirmación y permisos son visibles y accesibles.

## Matriz RF → tareas

| RF | Tareas |
|----|--------|
| RF-1 | T9, T10, T18 |
| RF-2 | T5, T9, T10, T18 |
| RF-3 | T9, T10, T13, T18 |
| RF-4 | T5, T10, T18 |
| RF-5 | T5, T10, T18 |
| RF-6 | T9, T16, T18 |
| RF-7 | T7, T9, T16, T18 |
| RF-8 | T7, T16, T18 |
| RF-9 | T7, T16, T18 |
| RF-10 | T4, T5 |
| RF-11 | T1, T10, T17 |
| RF-12 | T1, T5, T10 |
| RF-13 | T1, T5, T10 |
| RF-14 | T5, T10 |
| RF-15 | T5, T10 |
| RF-16 | T5, T10 |
| RF-17 | T5, T10 |
| RF-18 | T10 |
| RF-19 | T5, T10 |
| RF-20 | T4, T6, T13 |
| RF-21 | T1, T13 |
| RF-22 | T1, T11, T13 |
| RF-23 | T1, T11, T13, T17 |
| RF-24 | T1, T11, T13, T17 |
| RF-25 | T1, T11, T13, T17 |
| RF-26 | T1, T11, T13 |
| RF-27 | T6, T13 |
| RF-28 | T6, T13 |
| RF-29 | T6, T13 |
| RF-30 | T6, T13 |
| RF-31 | T1, T8, T10, T11, T13 |
| RF-32 | T1, T8, T11, T13 |
| RF-33 | T1, T8, T10, T11, T13, T17 |
| RF-34 | T1, T8, T10, T11, T13 |
| RF-35 | T6, T11, T13 |
| RF-36 | T11, T13, T17 |
| RF-37 | T6, T13 |
| RF-38 | T6, T13 |
| RF-39 | T4, T6, T13 |
| RF-40 | T6, T13 |
| RF-41 | T6, T13 |
| RF-42 | T6, T13 |
| RF-43 | T3, T12, T14 |
| RF-44 | T3, T12, T14 |
| RF-45 | T3, T12, T14 |
| RF-46 | T3, T12, T14 |
| RF-47 | T3, T12, T14 |
| RF-48 | T3, T12, T14 |
| RF-49 | T3, T12, T14 |
| RF-50 | T3, T12, T14 |
| RF-51 | T6, T14 |
| RF-52 | T3, T4, T6, T12, T14 |
| RF-53 | T6, T14 |
| RF-54 | T6, T14 |
| RF-55 | T6, T14 |
| RF-56 | T6, T14 |
| RF-57 | T4, T6, T14 |
| RF-58 | T3, T12, T14 |
| RF-59 | T14 |
| RF-60 | T14 |
| RF-61 | T6, T14 |
| RF-62 | T6, T14 |
| RF-63 | T6, T14 |
| RF-64 | T6, T13 |
| RF-65 | T5, T6, T13, T14, T18 |
| RF-66 | T16 |
| RF-67 | T7, T16 |
| RF-68 | T2, T15, T16 |
| RF-69 | T2, T15, T16 |
| RF-70 | T15, T16, T17 |
| RF-71 | T2, T15, T16 |
| RF-72 | T2, T15, T16 |
| RF-73 | T2, T15, T16 |
| RF-74 | T2, T15, T16 |
| RF-75 | T2, T15, T16 |
| RF-76 | T2, T15, T16 |
| RF-77 | T2, T15, T16, T17 |
| RF-78 | T2, T7, T16 |
| RF-79 | T7, T16 |
| RF-80 | T7, T16 |
| RF-81 | T7, T16 |
| RF-82 | T7, T16 |
| RF-83 | T7, T16 |
| RF-84 | T7, T16 |
| RF-85 | T2, T7, T15, T16 |
| RF-86 | T4, T5, T6, T7, T18 |
| RF-87 | T4, T5, T6, T7, T18 |
| RF-88 | T5, T6, T7, T18 |
| RF-89 | T5, T6, T18 |
| RF-90 | T18 |
| RF-91 | T7, T18 |
| RF-92 | T4, T5, T6, T18 |
| RF-93 | T1, T4, T6, T11, T18 |

**Cobertura:** RF-1 … RF-93 (todos). No quedan dudas abiertas.
