# UML 004 — Configuración visual de «Mi tienda» con preview

Diagramas alineados con el plan y las tareas de esta spec para `panel-web` (Angular 21, SPA standalone). La prosa y los nombres visibles están en español; los identificadores de código conservan los nombres reales previstos (`Shop`, `ShopTheme`, `ShopSaveInput`, `PanelShop`, `ShopStore`, `ShopView`, `ShopPreview`, `ShopPreviewFrame`, `shopUnsavedChangesGuard`, rutas y variables de entorno).

Los diagramas priorizan relaciones arquitectónicas y de flujo; no reproducen cada import ni cada variable local. La frontera HTTP es la misma para todo el panel: `{environment.apiBaseUrl}` sin barra final, con `withCredentials: true` y cookie de sesión `fes_session` gestionada por `panel-api`.

## Contrato de tienda consumido

- `GET {apiBaseUrl}/panel/shop` → `200` con `{ name: string, description: string | null, colores?, logoUrl? }`; los colores/logo son opcionales en la lectura y se completan con `DEFAULT_SHOP_THEME`/`null`. `404` significa «todavía no hay tienda» y se traduce a `null` en `PanelShop`.
- `PUT {apiBaseUrl}/panel/shop` con `multipart/form-data`: `name`, `description`, `headerBackground`, `headerBorder`, `primary`, `accent`, `componentBorder`; `logo` (archivo) solo con selección pendiente; `removeLogo=true` solo al quitar el logo existente. `200` devuelve la tienda resultante.
- El logo se valida en el cliente antes de guardar: PNG/JPG/WebP y máximo **2 MB** (`SHOP_LOGO_MAX_BYTES = 2 * 1024 * 1024`). Un archivo mayor se rechaza sin guardarse.
- El preview se construye solo en el cliente con datos de ejemplo fijos: **no** se llaman APIs, no se sube a MinIO y no se llama directamente a `account-api` (RF-59/60/61).

## Estructura de componentes, servicios, modelos y rutas

```mermaid
flowchart TB
  subgraph bootstrap["Bootstrap y rutas"]
    main["main.ts<br/>bootstrapApplication(App, appConfig)"]
    config["app.config.ts<br/>provideRouter · provideHttpClient<br/>provideAppInitializer → Session.whenHydrated"]
    routes["app.routes.ts<br/>shop (lazy) · title «Mi tienda | Friendly E-Shop»<br/>canDeactivate: shopUnsavedChangesGuard"]
    env["environments/*<br/>apiBaseUrl"]
  end

  subgraph shell["Shell Admin UI"]
    app["App · app.ts / app.html<br/>nav móvil + aside · «Mi tienda» solo con sesión"]
    session["Session<br/>authenticated · enterWithGoogle() · logout()"]
    layout["PageLayout · app-page-layout<br/>pageTitle · pageActions · default · pageFooter"]
  end

  subgraph view["Vista routeada: Mi tienda"]
    shopView["ShopView<br/>views/shop/shop.ts · shop.html<br/>form name/description + grupo theme<br/>estado de logo · confirmDiscard()"]
    validators["shop-form.validators.ts<br/>hexColorValidator"]
    guard["shopUnsavedChangesGuard<br/>views/shop/shop-unsaved-changes.guard.ts<br/>CanDeactivateFn‹ShopView›"]
    dialog["ConfirmDialog<br/>core/components/confirm-dialog/<br/>role=dialog · Escape · foco atrapado"]
    logoField["ShopLogoField (opcional)<br/>views/shop/components/shop-logo-field/<br/>archivo · 2 MB · vista previa · quitar"]
  end

  subgraph preview["Preview en vivo"]
    shopPreview["ShopPreview<br/>views/shop/components/shop-preview/<br/>tabs: Catálogo · Detalle de producto"]
    frame["ShopPreviewFrame<br/>page: catalog | product-detail<br/>variant: desktop | mobile"]
    samples["shop-preview-samples.ts<br/>datos de ejemplo fijos"]
  end

  subgraph state["Estado"]
    store["ShopStore<br/>core/services/shop/shop-store.ts<br/>signals: shop · loading · loadError · notFound<br/>saving · saveError · saved<br/>load() · retry() · save(ShopSaveInput)"]
  end

  subgraph http["Frontera HTTP"]
    panelShop["PanelShop<br/>core/services/shop/panel-shop.ts<br/>GET/PUT {apiBaseUrl}/panel/shop<br/>withCredentials · 404→null · multipart"]
  end

  subgraph models["Modelos, constantes y utilidades"]
    shopModel["Shop<br/>core/models/shop.ts<br/>name · description · theme · logoUrl"]
    themeModel["ShopTheme<br/>headerBackground · headerBorder<br/>primary · accent · componentBorder"]
    themeConst["core/constants/shop-theme.ts<br/>DEFAULT_SHOP_THEME · SHOP_COLOR_KEYS · HEX_COLOR_PATTERN"]
    limits["core/constants/shop-limits.ts<br/>SHOP_NAME/ DESCRIPTION · SHOP_LOGO_ACCEPTED_TYPES<br/>SHOP_LOGO_MAX_BYTES = 2 MB"]
    contrast["core/utils/color-contrast.ts<br/>relativeLuminance · contrastRatio · pickReadableText"]
  end

  main --> config
  config --> app
  config --> routes
  app --> session
  routes --> shopView
  routes --> guard
  guard --> shopView
  shopView --> layout
  shopView --> dialog
  shopView --> logoField
  shopView --> validators
  shopView --> store
  shopView --> session
  shopView --> shopPreview
  shopView ..> shopModel
  shopView ..> themeConst
  shopPreview --> frame
  shopPreview ..> samples
  frame ..> contrast
  frame ..> themeModel
  store --> panelShop
  panelShop --> env
  panelShop ..> shopModel
  shopModel --> themeModel
  shopModel --> limits
  themeModel --> themeConst
```

## Secuencia: cargar la tienda y precargar apariencia

```mermaid
sequenceDiagram
  participant User as Vendedor
  participant View as ShopView
  participant Store as ShopStore
  participant Panel as PanelShop
  participant API as apiBaseUrl/panel/shop
  participant Preview as ShopPreview

  User->>View: abre /shop
  View->>View: Session.authenticated()
  alt sin sesión
    View-->>User: «Iniciá sesión para gestionar tu tienda.» + Entrar con Google
    Note over View,Panel: no se ejecuta ningún GET ni se renderiza «Apariencia»
  else con sesión
    View->>Store: load()
    Store->>Store: loading = true · loadError = null
    Store->>Panel: get()
    Panel->>API: GET /panel/shop<br/>(withCredentials, cookie fes_session)
    alt 200
      API-->>Panel: { name, description, colores?, logoUrl? }
      Panel->>Panel: theme = { ...DEFAULT_SHOP_THEME, ...colores }<br/>logoUrl ?? null
      Panel-->>Store: Shop
      Store->>Store: shop = Shop · notFound = false · loading = false
      Store-->>View: formulario precargado + savedSnapshot
      View-->>Preview: name · description · logoUrl · theme
    else 404 (todavía no hay tienda)
      API-->>Panel: 404
      Panel-->>Store: null
      Store->>Store: shop = null · notFound = true · loading = false
      Store-->>View: estado vacío con formulario y colores por defecto
      View-->>Preview: DEFAULT_SHOP_THEME · sin logo
    else otro error
      API-->>Panel: 5xx / red / 401 / 403
      Panel-->>Store: error
      Store->>Store: loadError = «No pudimos cargar tu tienda. Intentá de nuevo.»
      Store-->>View: error + botón Reintentar
    end
  end

  User->>View: Reintentar (si hubo error)
  View->>Store: retry()
  Store->>Panel: get()
```

## Secuencia: seleccionar logo (validación de tipo y tamaño)

```mermaid
sequenceDiagram
  participant User as Vendedor
  participant View as ShopView
  participant Field as ShopLogoField
  participant Preview as ShopPreview

  User->>Field: elige archivo
  Field->>Field: leer File (nombre, type, size)
  alt tipo no es image/png | image/jpeg | image/webp
    Field-->>User: mensaje en español (formato no admitido)
    Note over Field,Preview: no se guarda ni se muestra como logo
  else size > SHOP_LOGO_MAX_BYTES (2 MB)
    Field-->>User: «El logo no puede superar los 2 MB.»
    Note over Field,Preview: rechazado sin guardar; no queda selección pendiente
  else válido
    Field->>Field: FileReader → data URL (vista previa)
    Field->>Field: pendingLogoFile = File · logoPreviewUrl = dataURL<br/>removeLogoRequested = false
    Field-->>View: selección pendiente
    View-->>Preview: logoUrl = dataURL en todas las maquetas
  end
  User->>Field: Quitar logo
  Field->>Field: limpiar selección · removeLogoRequested = true
  View-->>Preview: logo ausente → marcador de posición
```

## Secuencia: guardar la tienda con apariencia (única acción)

```mermaid
sequenceDiagram
  participant User as Vendedor
  participant View as ShopView
  participant Store as ShopStore
  participant Panel as PanelShop
  participant API as apiBaseUrl/panel/shop

  User->>View: «Guardar» (header en sm+ / footer en móvil)
  View->>View: validar nombre/descripción (spec 003) y cinco colores hex
  alt formulario inválido
    View-->>User: mensajes en español junto al campo
    Note over View,API: no se envía la petición
  else válido
    View->>View: normalizar name.trim() y description.trim() || null
    View->>View: construir ShopSaveInput { name, description, theme,<br/>logoFile, removeLogo }
    View->>Store: save(input)
    Store->>Store: saving = true · saveError = null · saved = false
    Store->>Panel: save(input)
    Panel->>API: PUT /panel/shop<br/>multipart/form-data<br/>name · description · 5 colores<br/>logo? · removeLogo=true?
    alt 200
      API-->>Panel: Shop resultante
      Panel-->>Store: Shop
      Store->>Store: shop = Shop · saved = true · saving = false
      Store-->>View: éxito
      View->>View: savedSnapshot = Shop · limpiar selección/eliminación
      View-->>User: «Guardaste la apariencia de tu tienda.» (role=status)
    else error
      API-->>Panel: 5xx / red / 401 / 403
      Panel-->>Store: error
      Store->>Store: saveError = «No pudimos guardar tu tienda. Intentá de nuevo.»
      Store-->>View: error
      View-->>User: error; nombre, descripción, colores y logo se conservan
    end
  end
```

## Secuencia: preview con pestañas y actualización en vivo

```mermaid
sequenceDiagram
  participant User as Vendedor
  participant View as ShopView
  participant Preview as ShopPreview
  participant Frame as ShopPreviewFrame
  participant Contrast as color-contrast

  Note over Preview: al abrir «Apariencia», pestaña «Catálogo» activa (RF-20)
  User->>Preview: selecciona pestaña «Detalle de producto»
  Preview->>Preview: aria-selected → Detalle de producto
  Preview->>Frame: page = product-detail · variant desktop + mobile
  User->>View: cambia nombre / descripción / color / logo
  View-->>Preview: signals derivados (sin guardar)
  Preview->>Frame: mismos inputs a ambas maquetas de la pestaña activa
  Frame->>Contrast: contrastRatio(primary, headerBackground)
  Contrast-->>Frame: marca con primary (≥ 4.5:1) o texto derivado
  Frame-->>User: dos maquetas «Escritorio» y «Celular» actualizadas en vivo
  Note over Preview,Frame: datos de ejemplo fijos · sin HttpClient · sin APIs
```

## Diagrama de clases

```mermaid
classDiagram
  class Shop {
    +string name
    +string|null description
    +ShopTheme theme
    +string|null logoUrl
  }

  class ShopTheme {
    +string headerBackground
    +string headerBorder
    +string primary
    +string accent
    +string componentBorder
  }

  class ShopSaveInput {
    +string name
    +string|null description
    +ShopTheme theme
    +File|null logoFile
    +boolean removeLogo
  }

  class PanelShop {
    +get() Observable~Shop|null~
    +save(input) Observable~Shop~
  }

  class ShopStore {
    +signal shop
    +signal loading
    +signal loadError
    +signal notFound
    +signal saving
    +signal saveError
    +signal saved
    +load()
    +retry()
    +save(input) Observable~Shop~
  }

  class ShopView {
    +form: FormGroup
    +pendingLogoFile: File|null
    +logoPreviewUrl: string|null
    +removeLogoRequested: boolean
    +hasUnsavedChanges
    +savedSnapshot
    +restoreColors()
    +confirmDiscard() boolean|Promise
    +submit()
  }

  class ShopPreview {
    +signal activeTab: catalog|product-detail
    +input name
    +input description
    +input logoUrl
    +input theme
    +selectTab(tab)
  }

  class ShopPreviewFrame {
    +input page: catalog|product-detail
    +input variant: desktop|mobile
    +input name
    +input description
    +input logoUrl
    +input theme
  }

  class ColorContrast {
    <<utility>>
    +relativeLuminance(hex)
    +contrastRatio(hexA, hexB)
    +pickReadableText(backgroundHex)
  }

  class ConfirmDialog {
    +input open
    +input title
    +input message
    +output confirmed
    +output cancelled
  }

  class PageLayout {
    +input footer
    +slot pageTitle
    +slot pageActions
    +slot default
    +slot pageFooter
  }

  class ShopUnsavedChangesGuard {
    <<CanDeactivateFn>>
    +canDeactivate(component) boolean|Promise
  }

  Shop --> ShopTheme : theme
  ShopView --> ShopStore : load · save
  ShopView --> ShopPreview : inputs en vivo
  ShopView --> ConfirmDialog : confirmDiscard
  ShopView --> PageLayout : proyecta slots
  ShopView ..> ShopSaveInput : construye
  ShopView ..> ShopTheme : formulario theme
  ShopStore --> PanelShop : delega GET/PUT
  PanelShop ..> Shop : contrato /panel/shop
  PanelShop ..> ShopSaveInput : multipart
  ShopPreview --> ShopPreviewFrame : compone desktop + mobile
  ShopPreviewFrame ..> ColorContrast : textos derivados
  ShopPreviewFrame ..> ShopTheme : tokens de color
  ShopUnsavedChangesGuard --> ShopView : consulta confirmDiscard
```

## Estados de la pantalla Mi tienda y del preview

```mermaid
stateDiagram-v2
  [*] --> SinSesion: /shop sin authenticated
  SinSesion --> Cargando: inicia sesión / vuelve autenticado
  [*] --> Cargando: /shop con sesión
  Cargando --> Edicion: GET 200 con tienda + apariencia
  Cargando --> Vacio: GET 404 sin tienda
  Cargando --> ErrorCarga: otro error
  ErrorCarga --> Cargando: Reintentar
  Vacio --> Guardando: Guardar (PUT create)
  Edicion --> Guardando: Guardar (PUT replace)
  Guardando --> Edicion: PUT 200 → confirmación
  Guardando --> ErrorGuardado: PUT error
  ErrorGuardado --> Edicion: los valores se conservan
  Edicion --> ConfirmarSalida: navegar con cambios de color/logo
  Vacio --> ConfirmarSalida: navegar con cambios de color/logo
  ConfirmarSalida --> [*]: descartar y salir
  ConfirmarSalida --> Edicion: seguir editando
  ConfirmarSalida --> Vacio: seguir editando

  state Preview {
    [*] --> Catalogo
    Catalogo --> Detalle: selecciona «Detalle de producto»
    Detalle --> Catalogo: selecciona «Catálogo»
    note right of Catalogo
      por defecto (RF-20); dos maquetas
      «Escritorio» y «Celular» (RF-22/23)
    end note
    note right of Detalle
      mismo contenido, datos de ejemplo
      y actualización en vivo (RF-24…RF-31)
    end note
  }

  note right of Vacio
    el 404 no es error: se explica que
    todavía no hay tienda y se ofrece crearla
  end note
  note right of ErrorGuardado
    se conserva lo ingresado (RF-55)
  end note
```
