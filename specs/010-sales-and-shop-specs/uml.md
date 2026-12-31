# UML 010 — Ventas realizadas, detalle editable y configuraciones de tienda

Diagramas alineados con `specs/010-sales-and-shop-specs/spec.md`, `plan.md` y `tasks.md` para `panel-web` (Angular 21, SPA standalone, TypeScript estricto). La prosa y los textos visibles están en español; los identificadores de código conservan los nombres previstos en el plan (`SalesListView`, `SaleDetailView`, `ShopSettingsView`, `PanelSales`, `SalesStore`, `SaleDetailStore`, `SalesRecovery`, `PanelShopSpecs`, `ShopSpecsStore`, `PanelCatalog`, `Session`, `CatalogPagination`, `StatusPill`, `HelpHint`, `ConfirmDialog`). `ShopSettingsView` renderiza un formulario fijo de tres controles sobre la única fila de `shop_specs` y las ventas exponen `totalsByCurrency` (una línea formateada por moneda, con ítems de monedas mixtas permitidos).

La frontera HTTP es `${environment.apiBaseUrl}` con `withCredentials: true`. La cookie `fes_session` la fija `fes-panel-api`; el panel no la manipula. Ventas y `shop_specs` pasan solo por `fes-panel-api`; los productos para agregar a un pedido usan el servicio existente `PanelCatalog` (`GET /panel/catalog/products`).

**Contratos consumidos:**

- `GET /panel/sales?page=<n>&size=20` → página con `items`, `page`, `size`, `totalItems`, `totalPages`; cada venta con número, `createdAt`, estado, `totalsByCurrency: [{ currency, total }]`, cantidad de ítems y comprador.
- `GET /panel/sales/{orderId}` → detalle con ítems (pueden ser de múltiples monedas), `totalsByCurrency: [{ currency, total }]`, dirección, observaciones, estado, `permissions: SaleAction[]` y `timeline: [{ eventType, occurredAt, actorRole }]`.
- `POST /panel/sales/{orderId}/accept` → detalle actualizado en `PREPARING`.
- `PUT /panel/sales/{orderId}/items` con `{ quantities: [{ itemId, quantity }], removedItemIds: string[], addedItems: [{ productId, quantity }] }` → detalle actualizado con ítems y `totalsByCurrency` recalculados por el backend.
- `POST /panel/sales/{orderId}/ship` → detalle actualizado en `SHIPPED` sin acciones.
- `GET /panel/shop/specs` → objeto único `ShopSpec` con `{ id, shopId, whatsappPhone, contactEmail, contactMethod }`.
- `PUT /panel/shop/specs` con `{ whatsappPhone, contactEmail, contactMethod }` → objeto `ShopSpec` actualizado o confirmación.
- `GET /panel/catalog/products?page=<n>&size=<n>` → productos del catálogo del vendedor (filtrado a `owned` y publicados).

## Estructura de componentes, servicios, modelos y rutas

```mermaid
flowchart TB
  subgraph shell["Bootstrap, rutas y shell Admin UI"]
    main["main.ts<br/>bootstrapApplication(App, appConfig)"]
    config["app.config.ts<br/>provideRouter · provideHttpClient<br/>provideAppInitializer → Session.hydrate"]
    routes["app.routes.ts<br/>/ventas · /ventas/:orderId · /shop-settings<br/>sin fullScreen"]
    env["environments/*<br/>apiBaseUrl · storefrontBaseUrl"]
    app["App · app.ts / app.html<br/>menú escritorio y móvil<br/>«Ventas realizadas» · «Configuraciones de tienda»<br/>solo con sesión"]
  end

  subgraph views["Vistas routeadas"]
    salesList["SalesListView<br/>views/sales-list/sales-list.ts · .html<br/>PageLayout · CatalogPagination<br/>sin filtros · tamaño 20"]
    summary["SaleSummaryCard<br/>views/sales-list/components/sale-summary-card/<br/>#xxxxxx · fecha · pill · totales por moneda · ítems · comprador"]
    saleDetail["SaleDetailView<br/>views/sales-detail/sale-detail.ts · .html<br/>detalle · acciones · borrador · confirmación"]
    timeline["SaleTimeline<br/>views/sales-detail/components/sale-timeline/<br/>4 hitos alcanzados/pendientes"]
    banner["ExclusivityBanner<br/>views/sales-detail/components/exclusivity-banner/<br/>icono candado/info + texto fijo"]
    itemsEditor["SaleItemsEditor<br/>views/sales-detail/components/sale-items-editor/<br/>cantidades · quitar · agregar productos"]
    shopSettings["ShopSettingsView<br/>views/shop-settings/shop-settings.ts · .html<br/>PageLayout · formulario fijo de 3 controles<br/>guardado propio"]
  end

  subgraph shared["Componentes reutilizables existentes"]
    pageLayout["PageLayout<br/>core/layouts/page-layout/"]
    pagination["CatalogPagination<br/>views/catalog-list/components/catalog-pagination/"]
    statusPill["StatusPill<br/>core/components/status-pill/<br/>tones accent · muted · destructive ·<br/>sky · amber · green · black"]
    helpHint["HelpHint<br/>core/components/help-hint/"]
    confirm["ConfirmDialog<br/>core/components/confirm-dialog/"]
    toast["ToastService / ToastOutlet<br/>avisos en español"]
  end

  subgraph state["Estado raíz y sesión"]
    session["Session<br/>core/services/session/session.ts<br/>authenticated · profile · openAuthentication"]
    authReturn["AuthReturnRoute<br/>core/services/auth/auth-return-route.ts"]
    salesStore["SalesStore<br/>core/services/sales/sales-store.ts<br/>listado · page · size=20 · loading/error"]
    detailStore["SaleDetailStore<br/>core/services/sales/sale-detail-store.ts<br/>detalle · accept · saveItems · ship"]
    recovery["SalesRecovery<br/>core/services/sales/sales-recovery.ts<br/>sessionStorage: salesPendingOperation"]
    specsStore["ShopSpecsStore<br/>core/services/shop/shop-specs-store.ts<br/>spec · loading/error · saving · saved"]
  end

  subgraph http["Frontera HTTP"]
    panelSales["PanelSales<br/>core/services/sales/panel-sales.ts<br/>GET /panel/sales<br/>GET /panel/sales/{orderId}<br/>POST accept · PUT items · POST ship"]
    panelSpecs["PanelShopSpecs<br/>core/services/shop/panel-shop-specs.ts<br/>GET/PUT /panel/shop/specs"]
    panelCatalog["PanelCatalog<br/>core/services/catalog/panel-catalog.ts<br/>GET /panel/catalog/products"]
    catalog["Catalog / LocalCatalog<br/>productos locales y de cuenta"]
  end

  subgraph domain["Modelos, constantes y utilidades"]
    saleModels["core/models/sale.ts<br/>SaleTotalsByCurrency · SaleSummary · SalePage · SaleItem<br/>SaleDetail · SaleTimelineEvent<br/>SaleItemsUpdateRequest · SaleAction"]
    saleConstants["core/constants/sale-status.ts<br/>SALE_STATUS · LABELS · TONES · ORDER · ACTIONS"]
    salePagination["core/constants/sales-pagination.ts<br/>SALES_DEFAULT_PAGE=1 · SALES_PAGE_SIZE=20"]
    saleFormat["core/utils/sale-format.ts<br/>saleDisplayNumber · formatSaleDate · formatSaleMoney · formatSaleTotals"]
    saleItemsUtil["core/utils/sale-items.ts<br/>borrador · validaciones · payload · hasUnsavedChanges"]
    specModels["core/models/shop-spec.ts<br/>ShopSpec · ShopSpecUpdate"]
    specsUtil["core/utils/shop-specs.ts<br/>initialShopSpecForm · validateShopSpecForm<br/>buildShopSpecUpdate · SHOP_SPEC_HELP_HINTS"]
    errorUtil["core/utils/backend-error-message.ts"]
  end

  main --> config
  config --> app
  config --> routes
  config --> session
  routes --> salesList
  routes --> saleDetail
  routes --> shopSettings
  app --> session
  app --> toast
  app --> salesList
  app --> saleDetail
  app --> shopSettings
  salesList --> pageLayout
  salesList --> pagination
  salesList --> summary
  salesList --> salesStore
  salesList --> session
  summary --> statusPill
  saleDetail --> pageLayout
  saleDetail --> timeline
  saleDetail --> banner
  saleDetail --> itemsEditor
  saleDetail --> statusPill
  saleDetail --> confirm
  saleDetail --> detailStore
  saleDetail --> session
  itemsEditor --> panelCatalog
  itemsEditor ..> saleItemsUtil
  shopSettings --> pageLayout
  shopSettings --> helpHint
  shopSettings --> specsStore
  shopSettings --> session
  shopSettings --> toast
  shopSettings ..> specsUtil
  salesStore --> panelSales
  salesStore --> session
  salesStore ..> saleModels
  salesStore ..> salePagination
  salesStore ..> saleFormat
  detailStore --> panelSales
  detailStore --> recovery
  detailStore --> session
  detailStore --> toast
  detailStore ..> saleModels
  detailStore ..> saleItemsUtil
  recovery --> panelSales
  recovery --> session
  specsStore --> panelSpecs
  specsStore --> session
  specsStore ..> specModels
  specsStore ..> specsUtil
  panelSales ..> env
  panelSales ..> saleModels
  panelSales ..> errorUtil
  panelSpecs ..> env
  panelSpecs ..> specModels
  panelCatalog ..> env
  catalog --> panelCatalog
  saleFormat ..> saleConstants
  saleItemsUtil ..> saleModels
  specsUtil ..> specModels
```

## Estructura de clases y responsabilidades

```mermaid
classDiagram
  direction LR

  class SalesListView {
    +store: SalesStore
    +session: Session
    +ngOnInit()
    +retry()
    +selectPage(page)
  }

  class SalesStore {
    +sales: Signal~SaleSummary[]~
    +page: Signal~number~
    +size: Signal~number~
    +totalItems: Signal~number~
    +totalPages: Signal~number~
    +loading: Signal~boolean~
    +error: Signal~string|null~
    +load(page)
    +retry()
    +selectPage(page)
    +reset()
  }

  class SaleDetailView {
    +route: ActivatedRoute
    +store: SaleDetailStore
    +session: Session
    +draft: Signal~SaleDraftItem[]~
    +hasUnsavedChanges: Signal~boolean~
    +ngOnInit()
    +retry()
    +accept()
    +saveItems()
    +requestShip()
    +confirmShip()
    +cancelShip()
  }

  class SaleDetailStore {
    +detail: Signal~SaleDetail|null~
    +loading: Signal~boolean~
    +error: Signal~string|null~
    +accepting: Signal~boolean~
    +savingItems: Signal~boolean~
    +shipping: Signal~boolean~
    +load(orderId)
    +retry()
    +accept()
    +saveItems(input: SaleItemsUpdateRequest)
    +ship()
    +reset()
  }

  class SalesRecovery {
    +remember(operation: PendingSaleOperation)
    +resumeIfPending(replay)
    +clear()
  }

  class PanelSales {
    +list(query: SaleListQuery) Observable~SalePage~
    +get(orderId) Observable~SaleDetail~
    +accept(orderId) Observable~SaleDetail~
    +updateItems(orderId, input: SaleItemsUpdateRequest) Observable~SaleDetail~
    +ship(orderId) Observable~SaleDetail~
  }

  class ShopSettingsView {
    +store: ShopSpecsStore
    +session: Session
    +form: FormGroup
    +ngOnInit()
    +retry()
    +save()
  }

  class ShopSpecsStore {
    +spec: Signal~ShopSpec|null~
    +loading: Signal~boolean~
    +loadError: Signal~string|null~
    +saving: Signal~boolean~
    +saveError: Signal~string|null~
    +saved: Signal~boolean~
    +load()
    +retry()
    +save(input: ShopSpecUpdate)
  }

  class PanelShopSpecs {
    +get() Observable~ShopSpec~
    +save(input: ShopSpecUpdate) Observable~ShopSpec~
  }

  class SaleTotalsByCurrency {
    +currency: string
    +total: number
  }

  class SaleSummary {
    +orderId: string
    +number: string
    +createdAt: string
    +status: SaleStatus
    +totalsByCurrency: SaleTotalsByCurrency[]
    +itemCount: number
    +buyerName: string
  }

  class SaleDetail {
    +orderId: string
    +number: string
    +createdAt: string
    +status: SaleStatus
    +items: SaleItem[]
    +totalsByCurrency: SaleTotalsByCurrency[]
    +deliveryAddress: string
    +deliveryNotes: string|null
    +permissions: SaleAction[]
    +timeline: SaleTimelineEvent[]
  }

  class SaleTimelineEvent {
    +eventType: string
    +occurredAt: string
    +actorRole: string
  }

  class ShopSpec {
    +id: string
    +shopId: string
    +whatsappPhone: string|null
    +contactEmail: string|null
    +contactMethod: string|null
  }

  SalesListView --> SalesStore
  SalesListView --> SaleSummary
  SalesListView ..> StatusPill
  SalesListView ..> CatalogPagination

  SalesStore --> PanelSales
  SalesStore ..> SaleSummary

  SaleDetailView --> SaleDetailStore
  SaleDetailView ..> ConfirmDialog
  SaleDetailView ..> SaleTimeline
  SaleDetailView ..> ExclusivityBanner
  SaleDetailView ..> SaleItemsEditor
  SaleDetailView ..> StatusPill

  SaleDetailStore --> PanelSales
  SaleDetailStore --> SalesRecovery
  SaleDetailStore ..> SaleDetail
  SaleDetailStore ..> SaleItemsUpdateRequest

  SalesRecovery ..> PanelSales

  PanelSales ..> SaleSummary
  PanelSales ..> SaleDetail
  SaleDetail *-- SaleItem
  SaleDetail *-- SaleTimelineEvent
  SaleDetail *-- SaleTotalsByCurrency
  SaleSummary *-- SaleTotalsByCurrency

  ShopSettingsView --> ShopSpecsStore
  ShopSettingsView ..> HelpHint
  ShopSettingsView ..> ToastService

  ShopSpecsStore --> PanelShopSpecs
  ShopSpecsStore ..> ShopSpec
  ShopSpecsStore ..> ShopSpecUpdate

  PanelShopSpecs ..> ShopSpec
```

## Secuencia principal: listado, detalle, aceptar, editar y enviar

```mermaid
sequenceDiagram
  actor User as Vendedor
  participant App as App / menú
  participant Router as Router
  participant List as SalesListView / SalesStore
  participant Detail as SaleDetailView / SaleDetailStore
  participant Rec as SalesRecovery
  participant PS as PanelSales
  participant Catalog as PanelCatalog
  participant API as apiBaseUrl/panel
  participant UI as ToastService / diálogos

  User->>App: clic «Ventas realizadas»
  App->>Router: navega a /ventas
  Router->>List: activa SalesListView
  List->>List: load(1)
  List->>PS: list({ page: 1, size: 20 })
  PS->>API: GET /panel/sales?page=1&size=20 (withCredentials)
  API-->>PS: { items, page, size, totalItems, totalPages }
  PS-->>List: SalePage ordenada por createdAt desc en la página
  List->>List: render mini detalle con totalsByCurrency + StatusPill + CatalogPagination
  User->>List: clic en una venta
  List->>Router: navega a /ventas/:orderId
  Router->>Detail: activa SaleDetailView
  Detail->>Detail: load(orderId)
  Detail->>PS: get(orderId)
  PS->>API: GET /panel/sales/{orderId} (withCredentials)
  API-->>PS: SaleDetail con items, totalsByCurrency, permisos y timeline
  PS-->>Detail: SaleDetail normalizado
  Detail->>Detail: render ítems, totalsByCurrency, entrega, pill, timeline y banner

  alt estado PLACED y permissions incluye accept
    User->>Detail: clic «Aceptar pedido» (sin confirmación)
    Detail->>Detail: accept()
    Detail->>PS: accept(orderId)
    PS->>API: POST /panel/sales/{orderId}/accept
    alt éxito
      API-->>PS: SaleDetail en PREPARING + nuevas permissions/timeline
      PS-->>Detail: detalle actualizado
      Detail->>UI: estado PREPARING y acciones de edición/envío
    else error
      API-->>PS: error
      PS-->>Detail: error
      Detail->>UI: toast de error; conserva estado anterior
    end
  else estado PREPARING y permissions incluye edit/ship
    Detail->>Catalog: list({ page, size: CATALOG_MAX_PAGE_SIZE })
    Catalog->>API: GET /panel/catalog/products?page=1&size=100
    API-->>Catalog: productos del catálogo
    Catalog-->>Detail: productos propios publicados para agregar
    User->>Detail: edita cantidad / quita ítem / agrega producto
    Detail->>Detail: valida cantidad entera ≥ 1, no vacío, sin duplicados, precio solo lectura
    User->>Detail: clic «Guardar cambios»
    Detail->>Detail: saveItems()
    Detail->>PS: updateItems(orderId, { quantities, removedItemIds, addedItems })
    PS->>API: PUT /panel/sales/{orderId}/items (JSON)
    alt guardado exitoso
      API-->>PS: SaleDetail con ítems y totalsByCurrency recalculados
      PS-->>Detail: detalle actualizado
      Detail->>Detail: resetea borrador; hasUnsavedChanges = false
      Detail->>UI: toast de confirmación
    else guardado fallido
      API-->>PS: error
      PS-->>Detail: error
      Detail->>Detail: conserva borrador editado
      Detail->>UI: toast de error
    end
    alt hay cambios sin guardar
      Detail->>Detail: «Enviar pedido» deshabilitado
    else sin cambios
      User->>Detail: clic «Enviar pedido»
      Detail->>UI: abre ConfirmDialog existente
      alt cancela
        UI-->>Detail: cancelled
        Detail->>Detail: no llama a ship; conserva ediciones
      else confirma
        UI-->>Detail: confirmed
        Detail->>Detail: ship()
        Detail->>PS: ship(orderId)
        PS->>API: POST /panel/sales/{orderId}/ship
        alt envío exitoso
          API-->>PS: SaleDetail en SHIPPED sin acciones
          PS-->>Detail: detalle actualizado
          Detail->>Detail: oculta acciones y banner
          Detail->>UI: toast de confirmación
        else envío fallido
          API-->>PS: error
          PS-->>Detail: error
          Detail->>Detail: conserva PREPARING y ediciones
          Detail->>UI: toast de error
        end
      end
    end
  else estado SHIPPED o RECEIVED o sin permisos
    Detail->>Detail: sin acciones de operación ni banner
  end
```

## Secuencia: 401 con operación pendiente y reintento al autenticarse

```mermaid
sequenceDiagram
  actor User as Vendedor
  participant Detail as SaleDetailView / SaleDetailStore
  participant Rec as SalesRecovery
  participant S as Session
  participant RR as AuthReturnRoute
  participant Router as Router
  participant Auth as AuthView
  participant PS as PanelSales
  participant API as apiBaseUrl/panel/sales

  User->>Detail: ejecuta accept / saveItems / ship
  Detail->>PS: solicitud de operación
  PS->>API: POST/PUT con cookie fes_session vencida
  API-->>PS: 401
  PS-->>Detail: HttpErrorResponse 401
  Detail->>Rec: remember({ kind, orderId, input? })
  Detail->>S: openAuthentication()
  S->>RR: remember(router.url) // /ventas/:orderId
  S->>Router: navigate(['/auth'])
  Router->>Auth: activa pantalla de autenticación
  User->>Auth: completa inicio de sesión
  Auth->>S: refresh() / sesión autenticada
  S-->>Router: vuelve a AuthReturnRoute.current() (/ventas/:orderId)
  Router->>Detail: activa SaleDetailView
  Detail->>PS: get(orderId)
  PS->>API: GET /panel/sales/{orderId}
  Note over Rec: effect sobre session.authenticated() detecta pendiente
  Rec->>Rec: resumeIfPending(replay)
  Rec->>PS: replay accept / updateItems / ship
  PS->>API: repite operación pendiente (withCredentials)
  alt éxito
    API-->>PS: resultado actualizado
    Rec->>Rec: clear()
  else fallo
    API-->>PS: error
    Rec->>Rec: clear() + toast de error en español
  end
```

## Secuencia: «Configuraciones de tienda» con formulario fijo y guardado con `PUT`

```mermaid
sequenceDiagram
  actor User as Vendedor
  participant App as App / menú
  participant Router as Router
  participant View as ShopSettingsView / ShopSpecsStore
  participant PS as PanelShopSpecs
  participant API as apiBaseUrl/panel/shop/specs
  participant UI as ToastService

  User->>App: clic «Configuraciones de tienda»
  App->>Router: navega a /shop-settings
  Router->>View: activa ShopSettingsView
  alt sin sesión
    View->>View: muestra aviso y botón «Iniciar sesión»
    View->>View: no llama a GET /panel/shop/specs
  else con sesión
    View->>View: load()
    View->>PS: get()
    PS->>API: GET /panel/shop/specs (withCredentials)
    alt carga exitosa
      API-->>PS: { id, shopId, whatsappPhone, contactEmail, contactMethod }
      PS-->>View: ShopSpec
      View->>View: inicializa formulario fijo de 3 controles
      View->>View: WhatsApp vacío si es nulo con placeholder y HelpHint «Es el número al que el cliente enviará los pedidos»
      View->>View: Email de contacto precargado desde contactEmail, obligatorio y tipo email con HelpHint predefinido
      View->>View: Método de contacto selección simple WhatsApp/Email con email por defecto y HelpHint predefinido
    else carga fallida
      API-->>PS: error
      PS-->>View: loadError
      View->>View: muestra error + «Reintentar»
    end

    User->>View: completa/edita valores
    View->>View: validateShopSpecForm
    alt valores inválidos
      View->>View: mensajes inline en español; «Guardar» deshabilitado
    else valores válidos
      User->>View: clic «Guardar» (pageActions escritorio / pageFooter móvil)
      View->>View: buildShopSpecUpdate → { whatsappPhone, contactEmail, contactMethod }
      View->>PS: save({ whatsappPhone, contactEmail, contactMethod })
      PS->>API: PUT /panel/shop/specs { whatsappPhone, contactEmail, contactMethod } (withCredentials)
      alt guardado exitoso
        API-->>PS: ShopSpec actualizado / confirmación
        PS-->>View: spec actualizado
        View->>UI: toast de confirmación en español
      else guardado fallido
        API-->>PS: error
        PS-->>View: saveError
        View->>View: conserva valores ingresados
        View->>UI: toast de error en español
      end
    end
  end
```

## Secuencia: edición de ítems y agregado desde catálogo del vendedor

```mermaid
sequenceDiagram
  participant User as Vendedor
  participant Editor as SaleItemsEditor
  participant Util as core/utils/sale-items.ts
  participant Catalog as PanelCatalog
  participant API as apiBaseUrl/panel/catalog/products

  User->>Editor: abre detalle en PREPARING
  Editor->>Editor: inicializa borrador desde SaleDetail.items
  Editor->>Catalog: list({ page, size: CATALOG_MAX_PAGE_SIZE })
  Catalog->>API: GET /panel/catalog/products (withCredentials)
  API-->>Catalog: productos
  Catalog-->>Editor: productos filtrados owned && published
  Editor->>Editor: excluye productId ya presentes en el borrador
  User->>Editor: cambia cantidad (input entero min=1)
  Editor->>Util: validateDraft(borrador)
  alt cantidad inválida
    Util-->>Editor: error en español; bloquea «Guardar cambios»
  else válida
    Util-->>Editor: borrador válido
  end
  User->>Editor: clic «Quitar» en un ítem
  alt quedaría pedido vacío
    Editor->>Editor: botón deshabilitado / no permite quitar
  else quedan otros ítems
    Editor->>Editor: elimina del borrador
  end
  User->>Editor: agrega producto del catálogo
  alt producto duplicado
    Editor->>Util: validateDraft detecta duplicado
    Util-->>Editor: mensaje en español; no agrega
  else producto nuevo
    Editor->>Editor: agrega con cantidad 1; precio solo lectura
  end
  Editor->>Util: hasUnsavedChanges(borrador, detalle)
  Util-->>Editor: true/false → controla «Enviar pedido» y «Guardar cambios»
  Editor->>Util: toUpdateRequest(borrador, detalle)
  Util-->>Editor: { quantities, removedItemIds, addedItems }
```

**Prohibido:** llamar directamente a `fes-order-api`, `fes-account-api`, `fes-catalog-api` o `fes-notifications-api`; calcular totales por moneda en el panel; persistir ventas o `shop_specs` fuera de `fes-panel-api`; enviar WhatsApp; modificar campos de `shop_specs` distintos de `whatsappPhone`, `contactEmail` y `contactMethod`.
