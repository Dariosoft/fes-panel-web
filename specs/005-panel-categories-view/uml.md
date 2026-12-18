# UML 005 — Gestión de categorías y selector en productos

Diagramas alineados con el plan y las tareas de esta spec para `panel-web` (Angular 21, SPA standalone). La prosa y los textos visibles están en español; los identificadores de código conservan los nombres reales previstos (`Category`, `EditableProduct`, `PanelCategories`, `PanelCatalog`, `CategoryRecovery`, `CategoriesStore`, `CategoriesView`, `CategorySelector`, `CatalogFormView`, rutas y variables de entorno).

La frontera HTTP es la misma para todo el panel: `{environment.apiBaseUrl}` sin barra final, con `withCredentials: true` y la cookie de sesión `fes_session` gestionada por `panel-api`. El panel no persiste categorías, no implementa reglas de dominio y no llama directamente a `fes-catalog-api`.

## Contrato consumido

- `GET {apiBaseUrl}/panel/categories` → `200` con `[{ "id": string, "name": string }]`. Lista vacía si la cuenta aún no tiene categorías.
- `POST {apiBaseUrl}/panel/categories` con JSON `{ "name": string }` → `201/200` con `{ "id": string, "name": string }`; si el nombre ya existe en la cuenta ignorando mayúsculas, `catalog-api` devuelve la categoría existente sin duplicar.
- `PUT {apiBaseUrl}/panel/categories/{id}` con JSON `{ "name": string }` → `200` con `{ "id": string, "name": string }`; puede responder `4xx` si el nombre duplicado o es inválido.
- `DELETE {apiBaseUrl}/panel/categories/{id}` → `204/200`; al eliminar, los productos asociados quedan sin categoría según el dominio.
- `POST/PUT {apiBaseUrl}/panel/catalog/products[/{id}]` con `multipart/form-data`: `categoryId` si se seleccionó una categoría existente, `categoryName` si se escribió una nueva, ninguno si el selector está vacío. La respuesta trae `category: { "id": string, "name": string } | null`.
- Validación de UX en el nombre: recorte de espacios exteriores, rechazo de vacío/solo espacios y máximo **30 caracteres** (`CATEGORY_NAME_MAX_LENGTH = 30`) tras el recorte. La autoridad final es el dominio.
- `401` en una operación con sesión: se recuerda la intención y se navega a `{apiBaseUrl}/panel/identity/login/google?return_to=<ruta>`; al volver autenticado se reintenta una sola vez.

## Estructura de componentes, servicios, modelos y rutas

```mermaid
flowchart TB
  subgraph bootstrap["Bootstrap, rutas y entorno"]
    main["main.ts<br/>bootstrapApplication(App, appConfig)"]
    config["app.config.ts<br/>provideRouter · provideHttpClient<br/>provideAppInitializer → Session.whenHydrated"]
    routes["app.routes.ts<br/>categories (lazy) · title «Categorías | Friendly E-Shop»"]
    env["environments/*<br/>apiBaseUrl"]
  end

  subgraph shell["Shell Admin UI"]
    app["App · app.ts / app.html<br/>menú móvil + aside<br/>«Categorías» solo con session.authenticated()"]
    session["Session<br/>authenticated · enterWithGoogle() · logout()"]
    layout["PageLayout · app-page-layout<br/>pageTitle · pageActions · default · pageFooter"]
    floating["FloatingMenu · app-floating-menu<br/>acción «Nueva categoría» en móvil"]
  end

  subgraph categoriesView["Vista routeada: Categorías"]
    catView["CategoriesView<br/>views/categories/categories.ts · .html<br/>compuerta de sesión · estados · grupos colapsables<br/>crear · editar · eliminar"]
    dialog["ConfirmDialog<br/>core/components/confirm-dialog/<br/>advertencia productos sin categoría"]
  end

  subgraph productForm["Vista routeada: Formulario de producto"]
    catalogForm["CatalogFormView<br/>views/catalog-form/catalog-form.ts · .html<br/>name · price · currency · stock · description · imágenes"]
    selector["CategorySelector<br/>views/catalog-form/components/category-selector/<br/>combobox accesible · sugerencias · limpiar"]
    editFlow["PanelCatalog<br/>core/services/catalog/panel-catalog.ts<br/>/panel/catalog/products · FormData"]
  end

  subgraph state["Estado y recuperación"]
    store["CategoriesStore<br/>core/services/categories/categories-store.ts<br/>categories · sortedCategories · loading · loadError<br/>creating · updatingId · deletingId<br/>load() · retry() · create() · rename() · remove() · upsert()"]
    recovery["CategoryRecovery<br/>core/services/categories/category-recovery.ts<br/>sessionStorage fes.categories.pending-operation"]
    catRecovery["CatalogRecovery<br/>core/services/catalog/catalog-recovery.ts<br/>sessionStorage fes.catalog.pending-operation"]
  end

  subgraph http["Frontera HTTP"]
    panelCategories["PanelCategories<br/>core/services/categories/panel-categories.ts<br/>GET/POST/PUT/DELETE {apiBaseUrl}/panel/categories<br/>withCredentials"]
    panelCatalog["PanelCatalog<br/>core/services/catalog/panel-catalog.ts<br/>POST/PUT {apiBaseUrl}/panel/catalog/products<br/>categoryId · categoryName · response.category"]
  end

  subgraph domain["Modelos, constantes y utilidades"]
    catModel["Category<br/>core/models/category.ts<br/>id · name"]
    productModel["CatalogProduct / EditableProduct / ServerProduct<br/>core/models/catalog-product.ts<br/>category · categoryId · categoryName"]
    pendingCat["PendingCategoryOperation<br/>core/models/pending-category-operation.ts<br/>kind · categoryId · name"]
    limits["core/constants/category-limits.ts<br/>CATEGORY_NAME_MAX_LENGTH = 30"]
    storage["core/constants/category-storage-keys.ts<br/>fes.categories.pending-operation"]
    utils["core/utils/category-name.ts<br/>normalize · blank · tooLong · matches · equal · sort"]
  end

  main --> config
  config --> app
  config --> routes
  app --> session
  routes --> catView
  routes --> catalogForm
  catView --> layout
  catView --> floating
  catView --> dialog
  catView --> store
  catView --> session
  catView ..> utils
  catView ..> catModel
  catalogForm --> selector
  catalogForm --> editFlow
  catalogForm --> layout
  catalogForm --> store
  catalogForm --> session
  selector ..> catModel
  selector ..> utils
  store --> panelCategories
  store --> recovery
  store ..> catModel
  store ..> pendingCat
  store ..> utils
  recovery ..> pendingCat
  recovery ..> storage
  editFlow ..> productModel
  panelCategories --> env
  panelCategories ..> catModel
  panelCatalog --> env
  panelCatalog ..> productModel
  catRecovery ..> session
  store --> session
  recovery --> session
  productModel --> catModel
  utils --> catModel
  utils --> limits
```

## Secuencia: gestionar categorías en `/categories`

```mermaid
sequenceDiagram
  participant User as Vendedor
  participant App as App
  participant View as CategoriesView
  participant Store as CategoriesStore
  participant Panel as PanelCategories
  participant API as apiBaseUrl/panel/categories
  participant Dialog as ConfirmDialog

  User->>App: navega a /categories
  App->>View: activa ruta lazy
  View->>View: session.authenticated()
  alt sin sesión
    View-->>User: «Iniciá sesión para gestionar tus categorías.» + Entrar con Google
    Note over View,Panel: no se llama a la API ni se renderiza la gestión
  else con sesión
    View->>Store: load()
    Store->>Store: loading = true · loadError = null
    Store->>Panel: list()
    Panel->>API: GET /panel/categories (withCredentials, cookie fes_session)
    alt 200
      API-->>Panel: [{ id, name }]
      Panel-->>Store: Category[]
      Store->>Store: categories = lista · loading = false
      Store-->>View: sortedCategories (A-Z ignorando mayúsculas)
      View-->>User: grupos colapsables abiertos por defecto
    else error
      API-->>Panel: 5xx / red / 401
      Panel-->>Store: error
      Store->>Store: loadError = «No pudimos cargar tus categorías. Intentá de nuevo.»
      Store-->>View: error en español
      View-->>User: «Reintentar» → Store.retry()
    end
  end

  User->>View: crea categoría con nombre
  View->>View: trim · rechazar vacío/solo espacios/más de 30
  alt nombre inválido
    View-->>User: mensaje de validación en español
  else válido
    View->>Store: create(nombreRecortado)
    Store->>Store: creating = true (bloquea duplicados)
    Store->>Panel: create(nombreRecortado)
    Panel->>API: POST /panel/categories { name }
    alt 200/201
      API-->>Panel: { id, name } (nueva o existente reutilizada)
      Panel-->>Store: Category
      Store->>Store: upsert por id · sin duplicado por nombre
      Store->>Store: creating = false
      Store-->>View: lista ordenada actualizada
      View-->>User: confirmación en español role=status
    else error
      API-->>Panel: 4xx/5xx/red/401
      Panel-->>Store: error
      Store->>Store: creating = false
      Store-->>View: error
      View-->>User: mensaje role=alert · conserva el nombre ingresado
    end
  end

  User->>View: edita nombre de una categoría
  View->>View: validar trim/vacío/máximo y conflicto ignorando mayúsculas
  alt duplicado local
    View-->>User: error en español sin enviar solicitud
  else válido
    View->>Store: rename(id, nombreRecortado)
    Store->>Store: updatingId = id
    Store->>Panel: rename(id, nombreRecortado)
    Panel->>API: PUT /panel/categories/{id} { name }
    alt 200
      API-->>Panel: { id, name }
      Panel-->>Store: Category
      Store->>Store: reemplaza por id · updatingId = null
      Store-->>View: lista reordenada
      View-->>User: confirmación en español
    else error
      Store->>Store: updatingId = null
      Store-->>View: error
      View-->>User: mensaje en español · conserva el nombre ingresado
    end
  end

  User->>View: solicita eliminar categoría
  View->>Dialog: abrir confirmación
  Dialog-->>User: advierte que los productos pueden quedar sin categoría
  alt cancela
    User->>Dialog: Cancelar / Escape
    Dialog-->>View: cancelled
    Note over View,API: no se envía DELETE ni cambia el listado
  else confirma
    User->>Dialog: Eliminar
    Dialog-->>View: confirmed
    View->>Store: remove(id)
    Store->>Store: deletingId = id (impide repetición)
    Store->>Panel: remove(id)
    Panel->>API: DELETE /panel/categories/{id}
    alt 200/204
      API-->>Panel: sin cuerpo
      Panel-->>Store: ok
      Store->>Store: quita por id · deletingId = null
      Store-->>View: lista actualizada
      View-->>User: confirmación en español
    else error
      Store->>Store: deletingId = null
      Store-->>View: error · conserva la categoría
      View-->>User: mensaje en español
    end
  end
```

## Secuencia: selector de categoría en alta y edición de producto

```mermaid
sequenceDiagram
  participant User as Vendedor
  participant Form as CatalogFormView
  participant Selector as CategorySelector
  participant Store as CategoriesStore
  participant PanelCat as PanelCategories
  participant API as apiBaseUrl/panel/categories
  participant Catalog as PanelCatalog
  participant Products as apiBaseUrl/panel/catalog/products

  Form->>Form: calcular selectorVisible = authenticated() && !localProduct()
  alt sin sesión o producto local sin dueño
    Note over Form,Selector: no se renderiza CategorySelector; formulario actual intacto
  else con sesión y producto del servidor o alta
    Form->>Store: load()
    Store->>PanelCat: list()
    PanelCat->>API: GET /panel/categories (withCredentials)
    alt 200
      API-->>PanelCat: [{ id, name }]
      PanelCat-->>Store: Category[]
      Store-->>Form: sortedCategories (A-Z ignorando mayúsculas)
      Form-->>Selector: categories · loading=false · error=null
    else error
      Store-->>Form: loadError
      Form-->>Selector: error en español + Reintentar
      User->>Selector: Reintentar
      Selector->>Form: retry
      Form->>Store: retry()
      Store->>PanelCat: list()
    end

    alt edición de producto con category
      Form->>Form: selectedCategory = product.category<br/>query = product.category.name
      Form-->>Selector: precarga visible
    end

    User->>Selector: escribe texto
    Selector->>Selector: filtro contains ignorando mayúsculas y espacios exteriores
    Selector-->>User: listbox de sugerencias ordenadas A-Z
    User->>Selector: flechas / Enter o click
    alt selecciona sugerencia
      Selector->>Form: categorySelected(Category)
      Form->>Form: selectedCategory = Category · query = name
    else escribe nombre no seleccionado
      Selector->>Form: queryChange(texto)
      Form->>Form: query = texto · selectedCategory = null
    else limpia
      Selector->>Form: selectionCleared()
      Form->>Form: selectedCategory = null · query = ''
    end

    User->>Form: «Guardar»
    Form->>Form: construir EditableProduct
    alt selectedCategory existe
      Form->>Form: categoryId = selectedCategory.id
    else query.trim() no vacío
      Form->>Form: categoryName = query.trim()
    else selector vacío
      Note over Form: no agrega categoryId ni categoryName
    end
    Form->>Catalog: save(product)
    Catalog->>Catalog: PanelCatalog.create/update(product)
    Catalog->>Catalog: toFormData agrega categoryId o categoryName según estado
    Catalog->>Products: POST/PUT /panel/catalog/products (multipart, withCredentials)
    alt 200/201
      Products-->>Catalog: producto con category { id, name } | null
      Catalog-->>Form: CatalogProduct guardado
      Form->>Store: upsert(saved.category) si existe
      Form->>Form: actualizar selectedCategory/query a la categoría resultante
      Form-->>User: navegación existente a /catalog?guardado=producto
    else error
      Products-->>Catalog: error
      Catalog-->>Form: error
      Form-->>User: mensaje en español · conserva el formulario
    end
  end
```

## Secuencia: recuperación ante 401 y reintento

```mermaid
sequenceDiagram
  participant User as Vendedor
  participant Store as CategoriesStore
  participant Panel as PanelCategories
  participant API as fes-panel-api
  participant Recovery as CategoryRecovery
  participant Session as Session
  participant Login as apiBaseUrl/panel/identity/login/google
  participant CatRecovery as CatalogRecovery
  participant Catalog as Catalog

  alt operación de categoría con 401
    Store->>Panel: create/rename/remove(...)
    Panel->>API: POST/PUT/DELETE /panel/categories
    API-->>Panel: 401 { error: "no_autenticado", message }
    Panel-->>Store: HttpErrorResponse 401
    Store->>Recovery: remember({ kind, categoryId?, name? })
    Recovery->>Recovery: sessionStorage set fes.categories.pending-operation
    Store->>Session: enterWithGoogle()
    Session->>Login: navegación completa con return_to=/categories
    Note over Session: al volver, app.config espera Session.whenHydrated
    Session-->>Store: authenticated() = true
    Store->>Recovery: resumeIfPending(replay)
    Recovery->>Panel: replay operation
    Panel->>API: reintento único
    alt éxito del reintento
      API-->>Panel: 200/201/204
      Recovery->>Recovery: clear pending operation
      Store->>Panel: list()
    else fallo del reintento
      Recovery->>Recovery: clear pending operation
    end
  else guardado de producto con 401
    Catalog->>API: POST/PUT /panel/catalog/products (multipart con categoryId/categoryName)
    API-->>Catalog: 401
    Catalog->>CatRecovery: remember({ kind: 'save', payload: EditableProduct })
    Catalog->>Session: enterWithGoogle()
    Session->>Login: navegación completa con return_to=ruta actual
    Note over CatRecovery: al volver con sesión, Catalog.resumePending reintenta el guardado<br/>con categoryId/categoryName incluidos
  end
```

## Diagrama de clases

```mermaid
classDiagram
  class Category {
    +string id
    +string name
  }

  class CatalogProduct {
    +string id
    +string name
    +Category|null category
    +ProductOrigin origin
    +boolean owned
  }

  class EditableProduct {
    +string id
    +string name
    +string|null description
    +string|null categoryId
    +string|null categoryName
  }

  class ServerProduct {
    +string id
    +string name
    +Category|null category
  }

  class PendingCategoryOperation {
    +string kind
    +string categoryId
    +string name
  }

  class PanelCategories {
    +list() Observable~Category[]~
    +create(name) Observable~Category~
    +rename(id, name) Observable~Category~
    +remove(id) Observable~void~
  }

  class PanelCatalog {
    +list(name) Observable~CatalogProduct[]~
    +create(product) Observable~CatalogProduct~
    +update(product) Observable~CatalogProduct~
    +delete(id) Observable~void~
    -toFormData(product) FormData
  }

  class CategoriesStore {
    +signal categories
    +computed sortedCategories
    +signal loading
    +signal loadError
    +signal creating
    +signal updatingId
    +signal deletingId
    +load()
    +retry()
    +create(name) Observable~Category~
    +rename(id, name) Observable~Category~
    +remove(id) Observable~void~
    +upsert(category)
  }

  class CategoryRecovery {
    +remember(operation) void
    +resumeIfPending(replay) void
    +clear() void
  }

  class CategoriesView {
    +collapsedIds: signal~ReadonlySet~
    +form: FormGroup
    +pendingDelete: signal~Category|null~
    +load() void
    +toggleCategory(id) void
    +submitCreate() void
    +requestEdit(category) void
    +cancelEdit() void
    +confirmDelete() void
  }

  class CategorySelector {
    +input categories: readonly Category[]
    +input query: string
    +input selectedCategory: Category|null
    +input loading: boolean
    +input error: string|null
    +output queryChange
    +output categorySelected
    +output selectionCleared
    +output retry
  }

  class CatalogFormView {
    +form: FormGroup
    +selectedCategory: signal~Category|null~
    +categoryQuery: signal~string~
    +selectorVisible: computed~boolean~
    +submit() void
  }

  class ConfirmDialog {
    +input open: boolean
    +input title: string
    +input message: string
    +input destructive: boolean
    +output confirmed
    +output cancelled
  }

  class PageLayout {
    +input footer: boolean
    +slot pageTitle
    +slot pageActions
    +slot default
    +slot pageFooter
  }

  class CategoryNameUtil {
    <<utility>>
    +normalizeCategoryName(name) string
    +isBlankCategoryName(name) boolean
    +isCategoryNameTooLong(name) boolean
    +matchesCategoryName(name, term) boolean
    +categoryNamesEqual(a, b) boolean
    +sortCategoriesByName(categories) Category[]
  }

  Category <-- CatalogProduct : category
  Category <-- ServerProduct : category
  PanelCatalog ..> ServerProduct : mapea respuesta
  PanelCatalog ..> CatalogProduct : devuelve / mapea
  PanelCatalog ..> EditableProduct : FormData categoryId/categoryName
  CategoriesStore --> PanelCategories : delega GET/POST/PUT/DELETE
  CategoriesStore --> CategoryRecovery : recuerda ante 401
  CategoriesStore ..> Category : mantiene lista ordenada
  CategoryRecovery ..> PendingCategoryOperation : persiste intención
  CategoriesView --> CategoriesStore : load · create · rename · remove
  CategoriesView --> ConfirmDialog : confirma eliminación
  CategoriesView --> PageLayout : proyecta contenido
  CategoriesView ..> Category : grupos colapsables
  CategoriesView ..> CategoryNameUtil : valida nombres
  CatalogFormView --> CategorySelector : compone selector
  CatalogFormView --> CategoriesStore : load · upsert
  CatalogFormView --> PanelCatalog : guarda producto
  CategorySelector ..> Category : muestra selección y sugerencias
  CategorySelector ..> CategoryNameUtil : filtra y ordena
  EditableProduct ..> Category : categoryId/categoryName
```

## Estados de la vista Categorías y del selector

```mermaid
stateDiagram-v2
  [*] --> SinSesion: /categories sin authenticated
  SinSesion --> Cargando: vuelve con sesión autenticada
  [*] --> Cargando: /categories con sesión
  Cargando --> Lista: GET 200 con categorías
  Cargando --> Vacio: GET 200 con lista vacía
  Cargando --> ErrorCarga: GET error
  ErrorCarga --> Cargando: Reintentar
  Lista --> Creando: confirma crear
  Vacio --> Creando: confirma crear
  Creando --> Lista: POST éxito (nueva o existente)
  Creando --> Lista: POST error (conserva nombre)
  Lista --> Editando: elige editar en grupo
  Editando --> Lista: PUT éxito (actualiza y reordena)
  Editando --> Lista: PUT error (conserva nombre)
  Editando --> Lista: Cancelar (sin petición)
  Lista --> ConfirmarEliminar: elige eliminar
  ConfirmarEliminar --> Lista: Cancelar / Escape
  ConfirmarEliminar --> Eliminando: confirma
  Eliminando --> Lista: DELETE éxito (quita categoría)
  Eliminando --> Lista: DELETE error (conserva categoría)

  state Grupos {
    [*] --> Expandido
    Expandido --> Colapsado: activa control (click/Enter/Espacio)
    Colapsado --> Expandido: activa control (click/Enter/Espacio)
    note right of Expandido
      estado por defecto al cargar (RF-64)
      aria-expanded=true · panel visible
    end note
  }

  state SelectorProducto {
    [*] --> Oculto: sin sesión o local sin dueño
    [*] --> CargandoCategorias: con sesión y producto servidor/alta
    CargandoCategorias --> Sugerencias: GET 200
    CargandoCategorias --> ErrorCategorias: GET error
    ErrorCategorias --> CargandoCategorias: Reintentar
    Sugerencias --> Seleccionada: elige sugerencia (categoryId)
    Sugerencias --> NuevaEscrita: escribe texto no seleccionado (categoryName)
    Seleccionada --> NuevaEscrita: modifica texto
    Seleccionada --> VacioSelector: limpia
    NuevaEscrita --> VacioSelector: limpia
    Seleccionada --> Precargada: edición con product.category
    Precargada --> Seleccionada: sin modificar (conserva categoryId)
    note right of VacioSelector
      al guardar no envía categoryId
      ni categoryName (RF-52)
    end note
  }
```

## Trazabilidad resumida

- Flujo de categorías (listar, crear, editar, eliminar, estados, confirmación y grupos colapsables): RF-1 … RF-44, RF-64, RF-65.
- Flujo del selector y guardado de producto: RF-45 … RF-57, RF-61, RF-63.
- Frontera, sesión y recuperación 401: RF-58 … RF-60, RF-62.
