# Spec 005 — Gestión de categorías y selector en productos

## Contexto y objetivo
El panel necesita una vista autenticada de Categorías para que el vendedor cree, edite y elimine las categorías de sus productos, y un selector con autocomplete en el alta y la edición de productos que le permita elegir una categoría existente o escribir una nueva. Las categorías pertenecen al vendedor y las persiste `fes-catalog-api`; el panel solo las consume a través de `fes-panel-api` y no define reglas de dominio. Al eliminar una categoría, sus productos quedan sin categoría, por lo que la eliminación exige una confirmación que lo advierta. El objetivo es que el vendedor organice su catálogo desde el panel sin acceder a las APIs de dominio ni depender del catálogo público.

## Usuarios / actores
- Vendedor autenticado que administra las categorías de su cuenta.
- Vendedor autenticado que crea o edita productos y asigna una categoría existente o nueva.

## Historias de usuario
- H1: Como vendedor autenticado quiero ver la lista de mis categorías para conocer cómo está organizado mi catálogo.
- H2: Como vendedor autenticado quiero crear una categoría para agrupar productos bajo un nombre nuevo.
- H3: Como vendedor autenticado quiero renombrar una categoría existente para mantenerla actualizada.
- H4: Como vendedor autenticado quiero eliminar una categoría con una confirmación clara de que sus productos pueden quedar sin categoría para evitar pérdidas accidentales de organización.
- H5: Como vendedor autenticado quiero elegir una categoría existente desde un selector con autocomplete al crear o editar un producto para asociarlo sin escribir el nombre completo.
- H6: Como vendedor autenticado quiero escribir el nombre de una categoría nueva desde el selector del producto para crearla sin salir del formulario.
- H7: Como vendedor quiero poder dejar un producto sin categoría para mantener la categoría como opcional.
- H8: Como vendedor autenticado quiero ver estados de carga, vacío, error y confirmación en la gestión de categorías para saber qué ocurrió con mis acciones.

## Requisitos funcionales (criterios de aceptación en EARS)

### Acceso y navegación
- RF-1: EL SISTEMA incluirá en la navegación del panel una opción visible llamada «Categorías» que abre la ruta `/categories`.
- RF-2: MIENTRAS haya sesión, EL SISTEMA mostrará la vista de gestión de categorías en `/categories`.
- RF-3: MIENTRAS no haya sesión, EL SISTEMA ocultará la opción «Categorías» de la navegación.
- RF-4: SI no hay sesión, ENTONCES EL SISTEMA no mostrará la vista de gestión de categorías.
- RF-5: SI no hay sesión, ENTONCES EL SISTEMA indicará que se requiere iniciar sesión para gestionar categorías.

### Listado de categorías
- RF-6: CUANDO el vendedor autenticado abre `/categories`, EL SISTEMA solicitará `GET /panel/categories` con credenciales de sesión a `fes-panel-api`.
- RF-7: CUANDO la solicitud de categorías se completa, EL SISTEMA mostrará las categorías del vendedor.
- RF-8: EL SISTEMA mostrará cada categoría por su nombre.
- RF-9: EL SISTEMA mostrará las categorías en la vista y en las sugerencias del selector en orden alfabético ascendente ignorando mayúsculas.
- RF-10: MIENTRAS las categorías se cargan, EL SISTEMA mostrará un estado de carga.
- RF-11: SI la carga de categorías falla, ENTONCES EL SISTEMA mostrará un error en español.
- RF-12: CUANDO el vendedor elige reintentar después de un error de carga, EL SISTEMA volverá a solicitar las categorías.
- RF-13: MIENTRAS el vendedor no tenga categorías, EL SISTEMA mostrará un estado vacío que explique que aún no hay categorías y ofrezca crearlas.

### Crear categoría
- RF-14: EL SISTEMA ofrecerá en la vista de categorías la creación de una categoría con un nombre.
- RF-15: EL SISTEMA exigirá que el nombre de la categoría no esté vacío.
- RF-16: SI el nombre de la categoría está vacío o compuesto solo por espacios, ENTONCES EL SISTEMA impedirá crearla y mostrará un mensaje de validación en español.
- RF-17: EL SISTEMA recortará los espacios exteriores del nombre, rechazará nombres vacíos o compuestos solo por espacios y rechazará nombres de más de 30 caracteres.
- RF-18: CUANDO el vendedor confirma la creación de una categoría, EL SISTEMA solicitará `POST /panel/categories` con el nombre ingresado y credenciales de sesión.
- RF-19: MIENTRAS la creación de una categoría está en curso, EL SISTEMA impedirá envíos duplicados.
- RF-20: CUANDO la creación se completa, EL SISTEMA mostrará la nueva categoría en el listado.
- RF-21: CUANDO la creación se completa, EL SISTEMA mostrará una confirmación en español.
- RF-22: CUANDO el vendedor crea una categoría con un nombre que ya existe para su cuenta ignorando mayúsculas, EL SISTEMA no creará un duplicado.
- RF-23: CUANDO el vendedor crea una categoría con un nombre que ya existe para su cuenta ignorando mayúsculas, EL SISTEMA mostrará la categoría existente en el listado.
- RF-24: SI la creación de la categoría falla, ENTONCES EL SISTEMA mostrará un error en español.
- RF-25: SI la creación de la categoría falla, ENTONCES EL SISTEMA conservará el nombre ingresado.

### Editar categoría
- RF-26: EL SISTEMA permitirá editar el nombre de una categoría existente desde la vista de categorías.
- RF-27: CUANDO el vendedor confirma el nuevo nombre de una categoría, EL SISTEMA solicitará `PUT /panel/categories/{id}` con el nombre nuevo y credenciales de sesión.
- RF-28: CUANDO la edición se completa, EL SISTEMA actualizará el nombre de la categoría en el listado.
- RF-29: CUANDO la edición se completa, EL SISTEMA mostrará una confirmación en español.
- RF-30: SI la edición de la categoría falla, ENTONCES EL SISTEMA mostrará un error en español.
- RF-31: SI la edición de la categoría falla, ENTONCES EL SISTEMA conservará el nombre ingresado.
- RF-32: SI el nombre nuevo coincide con otra categoría existente del vendedor ignorando mayúsculas, ENTONCES EL SISTEMA no aplicará el cambio y mostrará un error en español.
- RF-33: CUANDO el vendedor cancela la edición de una categoría, EL SISTEMA descartará el cambio sin enviar la solicitud.
- RF-34: MIENTRAS la edición de una categoría está en curso, EL SISTEMA impedirá envíos duplicados.

### Eliminar categoría
- RF-35: EL SISTEMA ofrecerá eliminar cada categoría desde la vista de categorías.
- RF-36: CUANDO el vendedor elige eliminar una categoría, EL SISTEMA mostrará una confirmación antes de ejecutar la acción.
- RF-37: EL SISTEMA advertirá en la confirmación de eliminación que los productos de esa categoría pueden quedar sin categoría.
- RF-38: CUANDO el vendedor cancela la confirmación de eliminación, EL SISTEMA cerrará la confirmación sin eliminar la categoría.
- RF-39: CUANDO el vendedor confirma la eliminación, EL SISTEMA solicitará `DELETE /panel/categories/{id}` con credenciales de sesión.
- RF-40: CUANDO la eliminación se completa, EL SISTEMA quitará la categoría del listado.
- RF-41: CUANDO la eliminación se completa, EL SISTEMA mostrará una confirmación en español.
- RF-42: SI la eliminación falla, ENTONCES EL SISTEMA mostrará un error en español.
- RF-43: SI la eliminación falla, ENTONCES EL SISTEMA conservará la categoría en el listado.
- RF-44: MIENTRAS la eliminación de una categoría está en curso, EL SISTEMA impedirá ejecutarla más de una vez.

### Selector de categoría en el producto
- RF-45: MIENTRAS haya sesión, EL SISTEMA mostrará en el alta y la edición de producto un selector de categoría con autocomplete.
- RF-46: CUANDO el vendedor escribe en el selector, EL SISTEMA mostrará sugerencias de categorías existentes cuyo nombre contenga el texto ingresado, ignorando mayúsculas y espacios exteriores.
- RF-47: CUANDO el vendedor selecciona una sugerencia, EL SISTEMA marcará esa categoría existente como seleccionada.
- RF-48: CUANDO el vendedor escribe un nombre que no selecciona de las sugerencias, EL SISTEMA permitirá usarlo como categoría nueva.
- RF-49: EL SISTEMA ofrecerá limpiar la categoría seleccionada en el selector.
- RF-50: CUANDO el vendedor guarda un producto con una categoría existente seleccionada, EL SISTEMA enviará `categoryId` en la solicitud a `/panel/catalog/products` con credenciales de sesión.
- RF-51: CUANDO el vendedor guarda un producto con una categoría nueva escrita, EL SISTEMA enviará `categoryName` en la solicitud a `/panel/catalog/products` con credenciales de sesión.
- RF-52: CUANDO el vendedor guarda un producto con el selector de categoría vacío, EL SISTEMA no enviará `categoryId` ni `categoryName`.
- RF-53: CUANDO el vendedor edita un producto que ya tiene categoría, EL SISTEMA precargará esa categoría en el selector.
- RF-54: CUANDO el vendedor guarda un producto sin modificar la categoría precargada, EL SISTEMA conservará esa categoría en el guardado.
- RF-55: SI la carga de categorías para el selector falla, ENTONCES EL SISTEMA mostrará un error en español.
- RF-56: CUANDO el vendedor elige reintentar después de un error de carga de categorías en el formulario, EL SISTEMA volverá a solicitar las categorías.
- RF-57: CUANDO el guardado del producto se completa con una categoría nueva, EL SISTEMA reflejará la categoría resultante como existente en el selector.

### Frontera y sesión
- RF-58: EL SISTEMA consumirá `/panel/categories` y `/panel/catalog/products` de `fes-panel-api` con credenciales de sesión.
- RF-59: EL SISTEMA no llamará directamente a `fes-catalog-api`.
- RF-60: SI una operación con sesión de categorías o de guardado de producto responde 401, ENTONCES EL SISTEMA iniciará el inicio de sesión y reintentará la operación cuando la sesión esté disponible.
- RF-61: EL SISTEMA mantendrá el comportamiento existente de alta y edición de productos con y sin sesión, salvo lo contemplado en RF-45.
- RF-62: EL SISTEMA no persistirá categorías ni implementará reglas de dominio sobre ellas.
- RF-63: SI no hay sesión o el producto es local sin dueño, ENTONCES EL SISTEMA no mostrará el selector de categoría y conservará el formulario actual.
- RF-64: EL SISTEMA mostrará cada categoría en la vista de Categorías como un grupo colapsable abierto por defecto.
- RF-65: CUANDO el vendedor active el control de una categoría, EL SISTEMA alternará ese grupo entre expandido y colapsado.

## Requisitos no funcionales
- Textos de interfaz en español.
- Interfaz usable desde 320 px de ancho y operable con teclado.
- Los controles solo-icono de las acciones de categorías exponen `aria-label` y `title`.
- El selector con autocomplete se anuncia como combinable, permite recorrer sugerencias con flechas, confirmar con Enter y cerrar con Escape.
- Los estados de carga, vacío, error y confirmación son perceptibles sin depender solo del color.
- Las confirmaciones de eliminación pueden cancelarse sin ejecutar la acción.
- Se conserva el lenguaje visual existente del panel (Admin UI) y la navegación responsive en escritorio y móvil.
- La gestión de categorías requiere sesión; no se añade autenticación nueva ni credenciales en el bundle.
- El anfitrión de API no se fija en la presentación; cambia con la configuración del entorno.

## Casos límite
- Sin sesión en `/categories`: no se muestra la gestión y se indica que se requiere iniciar sesión; la opción «Categorías» no aparece en la navegación (RF-3, RF-4, RF-5).
- Categorías cargando: se muestra estado de carga (RF-10).
- Fallo al cargar categorías: se muestra error y se puede reintentar (RF-11, RF-12).
- Vendedor sin categorías: se muestra estado vacío con opción de crear la primera (RF-13).
- Nombre de categoría vacío: no se crea y se muestra validación en español (RF-15, RF-16).
- Nombre de categoría con espacios exteriores: se recortan; vacío, compuesto solo por espacios o de más de 30 caracteres: no se crea y se muestra validación en español (RF-15, RF-16, RF-17).
- Categoría en la vista: se muestra como grupo colapsable abierto por defecto y se puede expandir o colapsar (RF-64, RF-65).
- Crear una categoría con un nombre ya existente ignorando mayúsculas: no se duplica y se muestra la existente (RF-22, RF-23).
- Creación en curso: no se envían solicitudes duplicadas (RF-19).
- Fallo al crear: se muestra error y se conserva el nombre ingresado (RF-24, RF-25).
- Renombrar una categoría a un nombre ya existente ignorando mayúsculas: no se aplica el cambio y se muestra error (RF-32).
- Cancelar edición de categoría: no se envía solicitud (RF-33).
- Fallo al editar: se muestra error y se conserva el nombre ingresado (RF-30, RF-31).
- Eliminar categoría: se pide confirmación advirtiendo que los productos pueden quedar sin categoría; cancelar no elimina; confirmar la elimina (RF-36, RF-37, RF-38, RF-39).
- Fallo al eliminar: se muestra error y la categoría sigue en el listado (RF-42, RF-43).
- Eliminación en curso: no se ejecuta más de una vez (RF-44).
- Selector sin categoría seleccionada: el producto se guarda sin `categoryId` ni `categoryName` (RF-52).
- Selector con categoría existente seleccionada: se envía `categoryId` (RF-50).
- Selector con nombre nuevo escrito: se envía `categoryName` (RF-51).
- Producto existente con categoría: se precarga en el selector y se conserva si no se modifica (RF-53, RF-54).
- Guardado con categoría nueva completado: la categoría queda reflejada como existente en el selector (RF-57).
- Fallo al cargar categorías en el formulario: se muestra error y se puede reintentar (RF-55, RF-56).
- 401 en operaciones con sesión: se inicia sesión y se reintenta la operación (RF-60).
- Alta o edición sin sesión o producto local sin dueño: no se muestra el selector de categoría y se conserva el formulario actual (RF-63).

## Fuera de alcance
- Persistir categorías o implementar reglas de dominio sobre ellas; corresponde a `fes-catalog-api`.
- Reasignar productos al eliminar una categoría; el dominio los deja sin categoría y el panel solo advierte en la confirmación.
- Llamar directamente a `fes-catalog-api` desde el panel.
- Agrupar productos por categoría o mostrar pills de categoría en el catálogo público o en las vistas de la tienda; corresponde a `fes-client-web`.
- Mostrar la categoría en las tarjetas del listado de productos del panel.
- Asignar o quitar categorías de forma masiva.
- Agregar atributos de categoría distintos del nombre (descripción, imagen, color, icono).
- Cambiar los contratos existentes de `/panel/catalog/products` más allá de reenviar `categoryId` o `categoryName` y recibir la categoría.
- Autenticación nueva; se reutiliza la sesión existente.
- Rediseñar el panel o cambiar el lenguaje visual existente.

## Criterios de finalización
- Todos los RF verificables en demo manual con sesión: listado, creación, renombrado, eliminación con confirmación de que los productos pueden quedar sin categoría, estados de carga/vacío/error y reintento.
- La ruta `/categories` está en el shell y en los menús de escritorio y móvil, y la gestión requiere sesión.
- El selector en alta y edición de productos permite elegir una categoría existente o escribir una nueva, y envía `categoryId`, `categoryName` o ninguno según corresponda.
- La precarga y conservación de la categoría en la edición funcionan; los errores conservan los datos ingresados y el 401 reintenta tras iniciar sesión.
- Los textos de interfaz están en español, la interfaz es accesible con teclado desde 320 px y se conserva el lenguaje visual del panel.
- La vista de Categorías muestra cada categoría como grupo colapsable abierto por defecto, con nombres de hasta 30 caracteres, y el selector se muestra solo con sesión.

## Decisiones resueltas
- El selector de categoría se muestra solo con sesión; sin sesión o en productos locales sin dueño se conserva el formulario actual sin selector.
- El nombre de categoría recorta espacios exteriores, rechaza vacío o solo espacios y un máximo de 30 caracteres.
- El autocomplete busca coincidencias por contención, ignorando mayúsculas y espacios exteriores.
- Las categorías se ordenan alfabéticamente A-Z ignorando mayúsculas en la vista y en las sugerencias.
- Cada categoría en la vista de Categorías es un grupo colapsable abierto por defecto, con expandir/colapsar accesible por teclado.

## Dudas abiertas
Ninguna.
