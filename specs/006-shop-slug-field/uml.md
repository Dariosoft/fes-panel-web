# UML 006 — Slug de tienda en el panel

Diagramas alineados con `spec.md`, `plan.md` y `tasks.md` de la spec 006 para `panel-web` (Angular 21, SPA standalone, TypeScript estricto). La prosa y los textos visibles están en español; los identificadores conservan los nombres previstos en el plan (`Shop`, `ShopTheme`, `ServerShop`, `ShopSaveInput`, `PanelShop`, `ShopStore`, `ShopView`, `ShopSlug`, `shopUnsavedChangesGuard`, `ConfirmDialog`, `PageLayout`, rutas y variables de entorno).

La única frontera HTTP es `fes-panel-api`: `PanelShop` consume `{environment.apiBaseUrl}/panel/shop` con `withCredentials: true` y la cookie de sesión gestionada por `panel-api`. `fes-account-api` es la autoridad sobre `slug` y `publicId`, pero queda detrás de `fes-panel-api`; este repo no lo llama directamente. No hay rutas, navegación, shell ni autenticación nuevas: todo vive dentro de `views/shop/`.

## Contrato consumido

- `GET {apiBaseUrl}/panel/shop` → `200` con `{ "name": string, "description": string | null, "theme": ShopTheme, "logoUrl": string | null, "slug": string, "publicId": string | null }`. En `ServerShop` los campos `slug` y `publicId` son opcionales; `toShop()` tolera su ausencia con `slug: server.slug ?? ''` y `publicId: server.publicId ?? null`. `404` significa «todavía no hay tienda» y se traduce a `null` en `PanelShop`.
- `PUT {apiBaseUrl}/panel/shop` con `multipart/form-data`: `name`, `description`, `headerBackground`, `headerBorder`, `primary`, `accent`, `componentBorder`; `slug` siempre; `publicId` solo cuando la tienda ya tiene uno (no se envía si es `null`); `logo` solo con archivo pendiente; `removeLogo=true` solo al quitar el logo existente. `200` devuelve la tienda resultante con `slug` y `publicId`; un `404` en `GET` mantiene el estado de tienda nueva.
- `ShopSaveInput` transporta `name`, `description`, `theme`, `logoFile`, `removeLogo`, `slug: string` y `publicId: string | null`. `fes-account-api` genera el `publicId` (inmutable) y valida/normaliza el slug como autoridad; cualquier rechazo por slug inválido, duplicado o reservado llega como error de guardado y se muestra en español conservando los valores del formulario.
- Utilidad pura en `src/app/core/utils/shop-slug.ts`:
  - `slugifyShopName(name: string): string` normaliza a minúsculas, quita diacríticos, reemplaza secuencias no alfanuméricas por guiones, colapsa guiones repetidos, recorta guiones exteriores y devuelve `''` para un nombre vacío.
  - `shopPublicPath(slug: string, publicId: string | null): string | null` devuelve `null` si el slug está vacío, `/shop/${slug}` si aún no hay `publicId` y `/shop/${slug}-${publicId}` cuando ambos existen.
- La vista previa se calcula en el cliente (`slugPreview`, `publicUrlPreview`, `publicIdPending`) sin llamadas adicionales a APIs. No hay validación local de unicidad, reservados ni persistencia del slug, y no se muestra advertencia de enlaces rotos al cambiarlo.

## Diagrama de estructura

```mermaid
classDiagram
  direction LR

  class Shop {
    +string name
    +string|null description
    +ShopTheme theme
    +string|null logoUrl
    +string slug
    +string|null publicId
  }

  class ShopTheme {
    +string headerBackground
    +string headerBorder
    +string primary
    +string accent
    +string componentBorder
  }

  class ServerShop {
    +string name
    +string|null description
    +Partial~ShopTheme~|null theme
    +string|null logoUrl
    +string|null slug
    +string|null publicId
  }

  class ShopSaveInput {
    +string name
    +string|null description
    +ShopTheme theme
    +File|null logoFile
    +boolean removeLogo
    +string slug
    +string|null publicId
  }

  class ShopSlug {
    <<utility>>
    +slugifyShopName(name) string
    +shopPublicPath(slug, publicId) string|null
  }

  class PanelShop {
    -HttpClient http
    -string shopUrl
    +get() Observable~Shop|null~
    +save(input) Observable~Shop~
    -toShop(server) Shop
    -toTheme(server) ShopTheme
  }

  class ShopStore {
    +signal shop
    +signal loading
    +signal loadError
    +signal notFound
    +signal saving
    +signal saveError
    +signal saved
    +load() void
    +retry() void
    +save(input) Observable~Shop~
  }

  class ShopView {
    +FormGroup form
    +signal slugEdited
    +signal publicId
    +signal savedSnapshot
    +computed slugPreview
    +computed publicUrlPreview
    +computed publicIdPending
    +computed hasUnsavedChanges
    +markSlugEdited() void
    +save() void
    +confirmDiscard() boolean|Promise
    -applyShop(shop) void
  }

  class ShopUnsavedChangesGuard {
    <<CanDeactivateFn>>
    +canDeactivate(component) boolean|Promise
  }

  class PageLayout {
    +input footer
    +slot pageTitle
    +slot pageActions
    +slot default
    +slot pageFooter
  }

  class ConfirmDialog {
    +input open
    +input title
    +input message
    +input confirmLabel
    +input cancelLabel
    +input destructive
    +output confirmed
    +output cancelled
  }

  class Session {
    +authenticated() boolean
  }

  Shop --> ShopTheme : theme
  ShopView --> ShopStore : load · retry · save
  ShopView --> Session : authenticated()
  ShopView --> PageLayout : proyecta slots
  ShopView --> ConfirmDialog : confirmDiscard
  ShopView ..> ShopSlug : slugifyShopName · shopPublicPath
  ShopView ..> ShopSaveInput : construye
  ShopStore --> PanelShop : delega GET/PUT
  ShopStore ..> Shop : mantiene en signal
  PanelShop ..> ServerShop : contrato GET/PUT /panel/shop
  PanelShop ..> Shop : toShop con slug y publicId
  PanelShop ..> ShopSaveInput : FormData slug siempre · publicId si existe
  ShopUnsavedChangesGuard --> ShopView : consulta confirmDiscard
  ServerShop ..> ShopTheme : theme parcial
  ShopSaveInput --> ShopTheme

  note for Shop "src/app/core/models/shop.ts"
  note for ShopSlug "src/app/core/utils/shop-slug.ts"
  note for PanelShop "src/app/core/services/shop/panel-shop.ts · apiBaseUrl/panel/shop · withCredentials"
  note for ShopStore "src/app/core/services/shop/shop-store.ts · API sin cambios"
  note for ShopView "src/app/views/shop/shop.ts y shop.html · ShopPreview existente no se modifica"
  note for ShopUnsavedChangesGuard "src/app/views/shop/shop-unsaved-changes.guard.ts"
```

Relaciones omitidas a propósito para mantener legible la arquitectura: `ShopView` accede a `Shop` a través de `ShopStore`; `ShopStore` no se muestra dependiendo de `ShopSaveInput` porque solo lo reenvía a `PanelShop`; `PanelShop` es el único que serializa el `FormData` y mapea la respuesta; `ShopUnsavedChangesGuard` no conoce el formulario ni el `slug`, solo consulta `confirmDiscard()`. El `ShopPreview` de apariencia existente (`views/shop/components/shop-preview/`) no conoce `slug` ni la URL pública y no se modifica en este corte.

## Secuencia del flujo principal

```mermaid
sequenceDiagram
  actor User as Vendedor
  participant View as ShopView
  participant Session as Session
  participant Util as shop-slug.ts
  participant Store as ShopStore
  participant Panel as PanelShop
  participant API as fes-panel-api<br/>GET/PUT {apiBaseUrl}/panel/shop
  participant Guard as shopUnsavedChangesGuard
  participant Dialog as ConfirmDialog

  User->>View: abre /shop
  View->>Session: authenticated()
  alt sin sesión
    View-->>User: «Iniciá sesión para gestionar tu tienda.»
    Note over View,API: no se renderiza campo de slug, publicId ni vista previa; no se hace GET
  else con sesión
    View->>Store: load()
    Store->>Store: loading = true · loadError = null
    Store->>Panel: get()
    Panel->>API: GET /panel/shop<br/>withCredentials: true
    alt 200 tienda existente
      API-->>Panel: { name, description, theme, logoUrl, slug, publicId }
      Panel->>Panel: toShop() → slug = server.slug ?? ''<br/>publicId = server.publicId ?? null
      Panel-->>Store: Shop { ..., slug, publicId }
      Store->>Store: shop = Shop · notFound = false
      Store-->>View: shop actualizado
      View->>View: applyShop(shop): form.slug = slug<br/>slugEdited = true · publicId.set(publicId)
      View->>Util: shopPublicPath(slugPreview(), publicId())
      Util-->>View: /shop/{slug}-{publicId}
      View-->>User: slug editable · publicId solo lectura · vista previa
    else 404 tienda nueva
      API-->>Panel: 404
      Panel-->>Store: null
      Store->>Store: shop = null · notFound = true
      Store-->>View: tienda nueva
      View->>View: applyShop(null): form.slug = ''<br/>slugEdited = false · publicId.set(null)
      View-->>User: slug vacío · sin publicId · vista previa indica que falta el slug
    else otro error
      API-->>Panel: 5xx / red
      Panel-->>Store: error
      Store->>Store: loadError = «No pudimos cargar tu tienda. Intentá de nuevo.»
      Store-->>View: error en español
      View-->>User: «Reintentar» → retry()
    end
  end

  opt Tienda nueva: escribe el nombre
    User->>View: escribe en «Nombre»
    View->>View: form.controls.name.valueChanges
    opt !slugEdited()
      View->>Util: slugifyShopName(name)
      Util-->>View: slug normalizado
      View->>View: form.controls.slug.setValue(slug) (escritura programática)
      View->>Util: shopPublicPath(slugPreview(), publicId())
      Util-->>View: /shop/{slug}
      View-->>User: vista previa /shop/{slug} + aviso de publicId al guardar
    end
  end

  opt Edita el slug manualmente
    User->>View: escribe en «Slug» (evento input)
    View->>View: markSlugEdited() → slugEdited = true
    View->>Util: shopPublicPath(slugPreview(), publicId())
    Util-->>View: /shop/{slug} o /shop/{slug}-{publicId}
    View-->>User: vista previa actualizada sin guardar y sin advertencia de enlaces rotos
  end

  opt Renombra una tienda existente
    User->>View: cambia «Nombre»
    View->>View: slugEdited = true → conserva el slug guardado
  end

  User->>View: «Guardar» (pageActions en sm+ / pageFooter en sm:hidden)
  View->>View: valida el formulario · normaliza name, description y slug
  View->>Store: save(ShopSaveInput { name, description, theme, logoFile, removeLogo, slug, publicId })
  Store->>Store: saving = true · saveError = null · saved = false
  Store->>Panel: save(input)
  Panel->>API: PUT /panel/shop (multipart/form-data, withCredentials)<br/>name · description · 5 colores · slug<br/>publicId solo si no es null · logo? · removeLogo=true?
  Note over API: fes-account-api valida/genera slug y publicId detrás de fes-panel-api
  alt 200 guardado exitoso
    API-->>Panel: Shop resultante { ..., slug, publicId }
    Panel-->>Store: Shop
    Store->>Store: shop = Shop · saved = true · saving = false
    Store-->>View: shop actualizado
    View->>View: applyShop(shop): muestra slug y publicId devueltos<br/>(tienda nueva recibe su publicId)
    View-->>User: toast.success · vista previa /shop/{slug}-{publicId}
  else error o rechazo de slug
    API-->>Panel: 4xx / 5xx / red
    Panel-->>Store: error
    Store->>Store: saveError = «No pudimos guardar tu tienda. Intentá de nuevo.»
    Store-->>View: error
    View-->>User: toast.error en español · conserva slug, publicId y demás datos
  end

  opt Navega con cambio solo de slug sin guardar
    User->>Guard: intenta salir de /shop
    Guard->>View: confirmDiscard()
    View-->>User: ConfirmDialog «Descartar cambios»
    alt cancela
      User->>Dialog: Seguir editando
      Dialog-->>View: onDiscardCancelled()
      View-->>User: permanece en la pantalla con los cambios
    else confirma
      User->>Dialog: Descartar y salir
      Dialog-->>View: onDiscardConfirmed()
      View->>View: restaura formulario desde savedSnapshot (incluye slug)
      View-->>Guard: true
    end
  end
```

## Trazabilidad resumida

- Carga, sesión, precarga y tienda nueva: RF-1 … RF-6, RF-14 … RF-17, RF-25 … RF-27.
- Autogeneración, edición manual, renombre y vista previa: RF-7 … RF-17, RF-27.
- Guardado, `FormData`, respuesta y errores: RF-18 … RF-27, RF-31.
- Cambios sin guardar, confirmación y descarte: RF-28 … RF-31.
