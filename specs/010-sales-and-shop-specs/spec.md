# Spec 010 — Ventas realizadas, detalle editable y configuraciones de tienda

## Contexto y objetivo
El panel de administración necesita que el vendedor consulte las ventas realizadas de su tienda, vea el detalle de cada pedido y opere su preparación y envío sin salir del panel. En la sección «Ventas realizadas» el vendedor ve el listado paginado con un mini detalle y el estado de cada venta; en el detalle ve número de pedido, fecha y hora, ítems con cantidades, totales por moneda (una línea formateada por moneda), dirección de entrega con observaciones, línea de tiempo completa y pills de estado. Desde el detalle solo el vendedor opera el pedido: acepta un pedido en `PLACED` directamente, edita cantidades y productos en `PREPARING` mediante una acción separada de guardado y luego lo envía con confirmación previa; en `SHIPPED` y `RECEIVED` no tiene acciones. Además, se agrega en el menú una nueva sección «Configuraciones de tienda» con ruta propia que renderiza un formulario fijo con tres controles (email de contacto, número de WhatsApp y método de contacto) sobre la única fila de `shop_specs` de la tienda y los guarda con `PUT /panel/shop/specs`. Todo consume únicamente `fes-panel-api` como frontera; el recálculo de totales, los estados y la persistencia quedan del lado del backend.

## Usuarios / actores
- Vendedor autenticado que consulta sus ventas realizadas y opera el detalle de cada pedido.
- Vendedor autenticado que configura la fila de `shop_specs` de su tienda en la sección «Configuraciones de tienda».

## Historias de usuario
- H1: Como vendedor autenticado quiero ver «Ventas realizadas» en el menú para acceder rápidamente a los pedidos de mi tienda.
- H2: Como vendedor autenticado quiero ver el listado paginado de ventas con un mini detalle y el estado de cada una para identificar pedidos pendientes de operar.
- H3: Como vendedor autenticado quiero ver el detalle completo de una venta para conocer ítems, totales por moneda, entrega, línea de tiempo y evolución del pedido.
- H4: Como vendedor quiero aceptar un pedido realizado para pasar a prepararlo sin confirmación adicional.
- H5: Como vendedor quiero editar cantidades y productos de un pedido en preparación y guardar esos cambios por separado para ajustarlo antes de enviarlo.
- H6: Como vendedor quiero enviar un pedido en preparación con confirmación previa para marcarlo como enviado y dejar de operarlo.
- H7: Como vendedor quiero distinguir cada estado con etiquetas y pills legibles aunque haya personalizado los colores de mi tienda.
- H8: Como vendedor quiero configurar el email de contacto, el número de WhatsApp y el método de contacto de mi tienda en una sección propia para que los compradores tengan esos datos.
- H9: Como vendedor quiero estados de carga, vacío, error, confirmación y reintento claros para saber qué ocurrió con mis ventas y mi configuración.

## Requisitos funcionales (criterios de aceptación en EARS)

### Navegación y acceso
- RF-1: EL SISTEMA mostrará en el menú del panel una opción llamada «Ventas realizadas» que abre el listado de ventas.
- RF-2: CUANDO el vendedor navega a `/ventas`, EL SISTEMA mostrará el listado de ventas realizadas.
- RF-3: CUANDO el vendedor navega a `/ventas/:orderId`, EL SISTEMA mostrará el detalle de la venta correspondiente a ese identificador.
- RF-4: MIENTRAS haya sesión, EL SISTEMA permitirá ver el listado y el detalle de ventas.
- RF-5: SI no hay sesión, ENTONCES EL SISTEMA no mostrará el listado ni el detalle de ventas e indicará que se requiere iniciar sesión.
- RF-6: EL SISTEMA mostrará en el menú del panel una opción llamada «Configuraciones de tienda» que abre la ruta propia `/shop-settings`.
- RF-7: CUANDO el vendedor navega a `/shop-settings`, EL SISTEMA mostrará el formulario fijo de configuración de `shop_specs` de su tienda.
- RF-8: MIENTRAS haya sesión, EL SISTEMA permitirá ver y guardar la sección «Configuraciones de tienda».
- RF-9: SI no hay sesión, ENTONCES EL SISTEMA no mostrará el formulario de «Configuraciones de tienda» e indicará que se requiere iniciar sesión.

### Listado de ventas
- RF-10: CUANDO el vendedor abre `/ventas`, EL SISTEMA solicitará `GET /panel/sales` a `fes-panel-api` con `page` y `size`, usando `page=1` y `size=20` por defecto.
- RF-11: EL SISTEMA mostrará en cada venta del listado un mini detalle con número (#xxxxxx), fecha y hora, pill de estado, totales por moneda como una línea formateada por moneda, cantidad de ítems y nombre del comprador.
- RF-12: EL SISTEMA mostrará el listado de ventas ordenado por `createdAt` descendente.
- RF-13: EL SISTEMA mostrará controles de página para el listado de ventas con tamaño de página de 20, usando `page` y `size` enviados a `fes-panel-api`, cuyo proxy reenvía los query params.
- RF-14: MIENTRAS el listado de ventas se carga, EL SISTEMA mostrará un estado de carga.
- RF-15: SI la carga del listado de ventas falla, ENTONCES EL SISTEMA mostrará un error.
- RF-16: CUANDO el vendedor elige reintentar después de un error de carga del listado, EL SISTEMA volverá a solicitar las ventas.
- RF-17: SI no hay ventas, ENTONCES EL SISTEMA mostrará un estado vacío.
- RF-18: CUANDO el vendedor selecciona una venta del listado, EL SISTEMA abrirá el detalle de esa venta en `/ventas/:orderId`.
- RF-19: EL SISTEMA no mostrará filtros ni búsqueda en el listado de ventas en este corte.

### Detalle de venta
- RF-20: CUANDO el vendedor abre el detalle de una venta, EL SISTEMA solicitará `GET /panel/sales/{orderId}` a `fes-panel-api`.
- RF-21: EL SISTEMA mostrará en el detalle el número de pedido, la fecha y hora de la venta, los ítems con sus cantidades, los totales por moneda como una línea formateada por moneda, la dirección de entrega y las observaciones.
- RF-22: EL SISTEMA mostrará en el detalle el estado de la venta como pill.
- RF-23: EL SISTEMA mostrará en el detalle una línea de tiempo con los cuatro hitos «Pedido realizado», «En preparación», «Enviado» y «Recibido».
- RF-24: EL SISTEMA mostrará los hitos alcanzados de la línea de tiempo con su fecha y hora y el actor que los realizó.
- RF-25: EL SISTEMA mostrará los hitos pendientes de la línea de tiempo atenuados.
- RF-26: EL SISTEMA mostrará la línea de tiempo completa con los cuatro hitos, sin ocultar los hitos pendientes.
- RF-27: MIENTRAS el detalle de la venta se carga, EL SISTEMA mostrará un estado de carga.
- RF-28: SI la carga del detalle de la venta falla, ENTONCES EL SISTEMA mostrará un error.
- RF-29: CUANDO el vendedor elige reintentar después de un error de carga del detalle, EL SISTEMA volverá a solicitar la venta.
- RF-30: SI la venta no existe o no puede ser consultada por el vendedor, ENTONCES EL SISTEMA mostrará un error.

### Estados y pills
- RF-31: EL SISTEMA mostrará el pill de estado con la etiqueta «Pedido realizado» para `PLACED`, «En preparación» para `PREPARING`, «Enviado» para `SHIPPED` y «Recibido» para `RECEIVED`.
- RF-32: EL SISTEMA usará color celeste para el pill `PLACED`, amarillo para `PREPARING`, verde para `SHIPPED` y negro para `RECEIVED`.
- RF-33: EL SISTEMA garantizará en el pill una relación de contraste de al menos 4.5:1 entre texto y fondo, independiente de los colores configurados por el vendedor.
- RF-34: EL SISTEMA no aplicará los colores configurados por el vendedor al pill de estado.

### Acciones del vendedor y edición
- RF-35: EL SISTEMA mostrará en el detalle las acciones de operación solo cuando el vendedor pueda operar la venta según la lista `permissions` devuelta por `fes-panel-api`.
- RF-36: EL SISTEMA mostrará junto a las acciones de operación un banner o franja visible con icono de candado o de información y el texto fijo «Solo el vendedor puede realizar esta acción», sin imagen externa.
- RF-37: DONDE la venta esté en estado `PLACED`, EL SISTEMA mostrará la acción «Aceptar pedido» y no mostrará acciones de edición de ítems ni «Enviar pedido».
- RF-38: CUANDO el vendedor activa «Aceptar pedido», EL SISTEMA ejecutará la acción directamente sin confirmación previa.
- RF-39: CUANDO el vendedor activa «Aceptar pedido», EL SISTEMA solicitará `POST /panel/sales/{orderId}/accept` a `fes-panel-api`.
- RF-40: CUANDO la aceptación se completa, EL SISTEMA actualizará el estado de la venta a `PREPARING` y mostrará las acciones correspondientes a ese estado.
- RF-41: MIENTRAS la aceptación está en curso, EL SISTEMA mostrará un estado de carga e impedirá envíos duplicados.
- RF-42: SI la aceptación falla, ENTONCES EL SISTEMA mostrará un error y conservará el estado anterior de la venta.
- RF-43: DONDE la venta esté en estado `PREPARING`, EL SISTEMA permitirá modificar cantidades, quitar ítems y agregar productos del catálogo del vendedor.
- RF-44: EL SISTEMA no permitirá editar el precio de los ítems del pedido.
- RF-45: EL SISTEMA permitirá editar la cantidad de un ítem únicamente como número entero mayor o igual a 1.
- RF-46: SI la cantidad de un ítem no es un número entero o es menor que 1, ENTONCES EL SISTEMA impedirá guardar los cambios y mostrará un mensaje de validación en español.
- RF-47: EL SISTEMA permitirá quitar un ítem únicamente si queda al menos otro ítem en el pedido.
- RF-48: EL SISTEMA impedirá dejar el pedido sin ítems en `PREPARING`.
- RF-49: EL SISTEMA impedirá agregar productos duplicados al pedido y mostrará un mensaje en español cuando corresponda.
- RF-50: EL SISTEMA permitirá agregar únicamente productos del catálogo del vendedor.
- RF-51: EL SISTEMA mostrará en `PREPARING` una acción separada llamada «Guardar cambios».
- RF-52: CUANDO el vendedor activa «Guardar cambios», EL SISTEMA solicitará `PUT /panel/sales/{orderId}/items` a `fes-panel-api` con las cantidades, los ítems quitados y los productos agregados.
- RF-53: CUANDO los cambios de ítems se guardan correctamente, EL SISTEMA actualizará los ítems y `totalsByCurrency` con la respuesta de `fes-panel-api`.
- RF-54: MIENTRAS el guardado de cambios de ítems está en curso, EL SISTEMA mostrará un estado de carga e impedirá envíos duplicados.
- RF-55: SI el guardado de cambios de ítems falla, ENTONCES EL SISTEMA mostrará un error y conservará los valores editados por el vendedor.
- RF-56: DONDE la venta esté en estado `PREPARING`, EL SISTEMA mostrará la acción «Enviar pedido».
- RF-57: CUANDO el vendedor activa «Enviar pedido», EL SISTEMA solicitará únicamente `POST /panel/sales/{orderId}/ship` a `fes-panel-api`.
- RF-58: MIENTRAS existan cambios de ítems sin guardar, EL SISTEMA deshabilitará la acción «Enviar pedido».
- RF-59: CUANDO el vendedor activa «Enviar pedido», EL SISTEMA pedirá confirmación previa con el modal o confirmación existente del panel porque la acción cierra la edición del vendedor.
- RF-60: SI el vendedor cancela la confirmación de «Enviar pedido», ENTONCES EL SISTEMA no solicitará `POST /panel/sales/{orderId}/ship` y conservará las ediciones.
- RF-61: MIENTRAS el envío está en curso, EL SISTEMA mostrará un estado de carga e impedirá envíos duplicados.
- RF-62: CUANDO el envío se completa, EL SISTEMA actualizará el estado de la venta a `SHIPPED` y dejará de mostrar acciones de operación.
- RF-63: SI el envío falla, ENTONCES EL SISTEMA mostrará un error y conservará el estado `PREPARING` y las ediciones del vendedor.
- RF-64: MIENTRAS la venta esté en estado `SHIPPED` o `RECEIVED`, EL SISTEMA no mostrará acciones de operación en el detalle.
- RF-65: SI una operación de ventas responde 401, ENTONCES EL SISTEMA llevará a la pantalla de autenticación conservando la ruta actual y reintentará la operación pendiente cuando la sesión esté disponible.

### Configuraciones de tienda (`shop_specs`)
- RF-66: EL SISTEMA no mostrará la configuración de `shop_specs` dentro de la pantalla «Mi tienda».
- RF-67: CUANDO el vendedor abre `/shop-settings`, EL SISTEMA solicitará `GET /panel/shop/specs` a `fes-panel-api` y recibirá un único objeto `{id, shopId, whatsappPhone, contactEmail, contactMethod}`.
- RF-68: EL SISTEMA renderizará en «Configuraciones de tienda» un formulario fijo con tres controles (Número WhatsApp, Email de contacto y Método de contacto), con etiquetas, tipos de input y ayudas `help-hint` predefinidos en el frontend; no renderizará dinámicamente por `label`, `type`, `description` ni `extras` ni parseará `extras` JSON.
- RF-69: EL SISTEMA permitirá editar únicamente `whatsappPhone`, `contactEmail` y `contactMethod` de la fila de `shop_specs` y no creará, eliminará ni modificará otros campos.
- RF-70: EL SISTEMA mostrará al lado de cada etiqueta del formulario fijo el icono `help-hint` existente del panel con la descripción predefinida en frontend; para «Número WhatsApp» la ayuda será «Es el número al que el cliente enviará los pedidos».
- RF-71: EL SISTEMA renderizará el control fijo «Número WhatsApp» con su placeholder predefinido en frontend.
- RF-72: EL SISTEMA hará opcional el campo «Número WhatsApp» y, si tiene valor, validará el formato E.164 antes de guardar.
- RF-73: EL SISTEMA renderizará el control fijo «Email de contacto» como input de tipo email.
- RF-74: EL SISTEMA exigirá el campo «Email de contacto» con formato de email válido y lo precargará con `contactEmail` recibido de `fes-panel-api`.
- RF-75: EL SISTEMA renderizará el control fijo «Método de contacto» como grupo de selección simple (checkbox/radio) con las opciones WhatsApp y Email.
- RF-76: EL SISTEMA exigirá el campo «Método de contacto» con una sola opción seleccionada y marcará `email` por defecto.
- RF-77: EL SISTEMA mostrará los mensajes de validación de «Configuraciones de tienda» en español e impedirá el guardado mientras haya valores inválidos.
- RF-78: EL SISTEMA mostrará en «Configuraciones de tienda» una acción de guardado propia que solicitará `PUT /panel/shop/specs` a `fes-panel-api` con el cuerpo `{whatsappPhone, contactEmail, contactMethod}`.
- RF-79: CUANDO el guardado de `shop_specs` se completa, EL SISTEMA mostrará una confirmación.
- RF-80: SI el guardado de `shop_specs` falla, ENTONCES EL SISTEMA mostrará un error y conservará los valores ingresados.
- RF-81: MIENTRAS el guardado de `shop_specs` está en curso, EL SISTEMA mostrará un estado de carga e impedirá envíos duplicados.
- RF-82: MIENTRAS la carga de `shop_specs` está en curso, EL SISTEMA mostrará un estado de carga.
- RF-83: SI la carga de `shop_specs` falla, ENTONCES EL SISTEMA mostrará un error.
- RF-84: CUANDO el vendedor elige reintentar después de un error de carga de `shop_specs`, EL SISTEMA volverá a solicitar `GET /panel/shop/specs`.
- RF-85: SI la tienda no tiene valores guardados en `shop_specs`, ENTONCES EL SISTEMA mostrará el formulario fijo con los valores iniciales (email precargado desde `contactEmail`, método de contacto `email` seleccionado y WhatsApp vacío con placeholder), sin mostrar un estado vacío.

### Frontera y contrato
- RF-86: EL SISTEMA usará `fes-panel-api` como única frontera para ventas y configuración de `shop_specs`.
- RF-87: EL SISTEMA no llamará directamente a `fes-order-api`, `fes-account-api`, `fes-catalog-api` ni `fes-notifications-api`.
- RF-88: EL SISTEMA no persistirá ventas ni configuración de `shop_specs` fuera de `fes-panel-api`.
- RF-89: EL SISTEMA no aplicará reglas de negocio de ventas ni recálculo de totales; delegará en `fes-panel-api`.
- RF-90: EL SISTEMA no enviará mensajes de WhatsApp.
- RF-91: EL SISTEMA consumirá `GET /panel/shop/specs` para obtener el objeto `{id, shopId, whatsappPhone, contactEmail, contactMethod}` y `PUT /panel/shop/specs` con `{whatsappPhone, contactEmail, contactMethod}` según el contrato de `fes-panel-api`.
- RF-92: EL SISTEMA consumirá `GET /panel/sales`, las acciones de detalle y `PUT /panel/sales/{orderId}/items` a través de `fes-panel-api`, que reenvía los query params `page` y `size`.
- RF-93: EL SISTEMA consumirá en el detalle la lista `permissions` de acciones, la línea de tiempo con la forma `timeline: [{eventType, occurredAt, actorRole}]` y los totales por moneda con la forma `totalsByCurrency: [{currency, total}]` expuestos por `fes-panel-api`.

## Requisitos no funcionales
- Textos de interfaz en español, incluidos estados, validaciones y errores.
- Interfaz usable desde 320 px de ancho y operable con teclado.
- Se conserva el lenguaje visual existente del panel (Admin UI) y no se rediseña la experiencia.
- Los estados de carga, vacío, error, confirmación y éxito son perceptibles sin depender solo del color.
- Las pills de estado mantienen contraste de al menos 4.5:1 entre texto y fondo, con independencia de los colores configurados por el vendedor.
- Las acciones del detalle corresponden al estado de la venta y a la lista `permissions` devuelta por `fes-panel-api`.
- Los totales por moneda de la venta y las reglas de negocio se delegan en `fes-panel-api`; el panel no los calcula ni los persiste.
- La sesión y el tratamiento de 401 conservan el comportamiento existente del panel.
- La sección «Configuraciones de tienda» requiere sesión, igual que el resto de las secciones operativas del panel.
- El formulario de «Configuraciones de tienda» es fijo: etiquetas, tipos de input y descripciones `help-hint` están predefinidos en el frontend y solo se editan los valores `whatsappPhone`, `contactEmail` y `contactMethod` de la fila de `shop_specs`.
- El banner de exclusividad usa icono y texto del panel, sin imagen externa.
- El listado de ventas no incluye filtros en este corte.

## Casos límite
- Sin sesión: no se muestra el listado ni el detalle de ventas y se indica que se requiere iniciar sesión (RF-4, RF-5); no se muestra el formulario de «Configuraciones de tienda» (RF-8, RF-9).
- Listado de ventas vacío: se muestra un estado vacío (RF-17).
- Carga del listado en curso o fallida: se muestra carga, error y opción de reintentar (RF-14, RF-15, RF-16).
- Listado con más de 20 ventas: se muestran controles de página y se solicita `page`/`size` al backend (RF-10, RF-13).
- Venta inexistente o no consultable por el vendedor: se muestra un error (RF-30).
- Venta en `PLACED`: solo se muestra «Aceptar pedido»; se ejecuta directo y al completarse pasa a `PREPARING` con las acciones de ese estado (RF-37, RF-38, RF-39, RF-40).
- Fallo al aceptar un pedido: se muestra error y se conserva el estado anterior (RF-42).
- Venta en `PREPARING`: se pueden editar cantidades, quitar ítems, agregar productos del catálogo del vendedor y guardar cambios por separado (RF-43, RF-51, RF-52).
- Cantidad no entera, menor que 1 o con valor inválido: impide guardar con mensaje en español (RF-45, RF-46).
- Intento de quitar el último ítem o dejar el pedido vacío: se impide (RF-47, RF-48).
- Intento de agregar un producto duplicado o un producto ajeno al catálogo del vendedor: se impide con mensaje en español cuando corresponde (RF-49, RF-50).
- Precio de un ítem: no es editable en el detalle (RF-44).
- Fallo al guardar cambios de ítems: se muestra error y se conservan los valores editados (RF-55).
- Cambios sin guardar en `PREPARING`: «Enviar pedido» queda deshabilitado (RF-58).
- Confirmación de envío cancelada: no se llama a `ship` y se conservan las ediciones (RF-60).
- Fallo al enviar el pedido: se muestra error y se conserva el estado `PREPARING` y las ediciones (RF-63).
- Venta en `SHIPPED` o `RECEIVED`: no se muestran acciones de operación (RF-64).
- Línea de tiempo con hitos alcanzados y pendientes: ambos se muestran, los alcanzados con fecha/hora y actor y los pendientes atenuados (RF-23, RF-24, RF-25, RF-26).
- Respuesta de detalle sin acciones en `permissions`: no se muestran acciones de operación (RF-35, RF-64).
- Pill de estado con el tema del vendedor configurado: mantiene sus colores y el contraste mínimo de 4.5:1 (RF-32, RF-33, RF-34).
- Configuración de `shop_specs` en carga o con error de carga: se muestra carga, error y opción de reintentar (RF-82, RF-83, RF-84).
- Fallo al guardar `shop_specs`: se muestra error y se conservan los valores ingresados (RF-80).
- Venta con ítems en múltiples monedas: se permite y se muestran los totales de `totalsByCurrency` como una línea formateada por moneda; los precios de los ítems siguen sin ser editables (RF-11, RF-21, RF-44, RF-53, RF-93).
- Email de contacto ausente o con formato inválido: se impide guardar con mensaje en español (RF-74, RF-77).
- Número de WhatsApp ausente: se permite guardar; si tiene valor y no cumple E.164, se impide guardar con mensaje en español (RF-72, RF-77).
- Método de contacto sin selección o con más de una opción: se impide guardar con mensaje en español (RF-75, RF-76, RF-77).
- Tienda sin valores guardados en `shop_specs`: se muestra el formulario fijo con email precargado desde `contactEmail`, método `email` seleccionado y WhatsApp vacío con placeholder, sin estado vacío (RF-85).
- Operación de ventas con 401: se conserva la ruta actual y se reintenta tras autenticarse (RF-65).

## Fuera de alcance
- Compras del comprador y la pantalla compartida de compra en `fes-client-web`; el texto «Solo el comprador puede confirmar la recepción» corresponde al contrato compartido si aplica a esa pantalla.
- Calcular reglas de negocio, totales o persistir ventas y `shop_specs` en `fes-order-api`, `fes-account-api` o cualquier servicio de dominio.
- Crear, eliminar o modificar campos distintos de `whatsappPhone`, `contactEmail` y `contactMethod` de la fila de `shop_specs` desde el panel; la fila la administra `fes-account-api`.
- Enviar WhatsApp ni notificaciones mediante `fes-notifications-api`.
- Consumir APIs Java directamente; todo pasa por `fes-panel-api`.
- Implementar o modificar la autenticación del panel; se reutiliza la sesión y el flujo existentes.
- Operar pedidos en estados `SHIPPED` o `RECEIVED`, o ejecutar transiciones distintas de `PLACED` → `PREPARING` y `PREPARING` → `SHIPPED`.
- Agregar filtros o búsqueda al listado de ventas.
- Confirmar «Aceptar pedido» con un modal adicional.
- Configurar datos de tienda distintos de `whatsappPhone`, `contactEmail` y `contactMethod` de `shop_specs`.
- Rediseñar el panel o cambiar el lenguaje visual existente.
- Calcular los totales por moneda de la venta en el panel.
- Usar imágenes externas para el banner de exclusividad.

## Criterios de finalización
- Todos los RF verificables en demo manual con sesión y sin sesión: navegación a ventas, listado paginado, detalle, pills, línea de tiempo, aceptar, editar ítems, guardar cambios, enviar, confirmación y estados de error y reintento.
- La opción «Ventas realizadas» del menú abre `/ventas`, cada venta abre `/ventas/:orderId`, el listado se ordena por `createdAt` descendente y pagina de 20 en 20 con `page`/`size`.
- El mini detalle muestra número (#xxxxxx), fecha y hora, pill de estado, totales por moneda como una línea formateada por moneda, cantidad de ítems y nombre del comprador.
- El detalle muestra los cuatro hitos de la línea de tiempo con fechas, actores y pendientes atenuados, y las pills con las etiquetas y colores definidos y contraste mínimo de 4.5:1.
- Las operaciones del detalle respetan estado y `permissions`: en `PLACED` «Aceptar pedido» directo; en `PREPARING` «Guardar cambios» separado que actualiza `totalsByCurrency` y «Enviar pedido» con confirmación y deshabilitado si hay cambios sin guardar; en `SHIPPED`/`RECEIVED` sin acciones.
- Las reglas de edición se cumplen: cantidad entera ≥ 1, no dejar pedido vacío, precio no editable, sin productos duplicados y solo productos del catálogo del vendedor.
- La sección «Configuraciones de tienda» existe en el menú con ruta propia `/shop-settings`, no vive dentro de «Mi tienda», renderiza un formulario fijo de tres controles con `help-hint` predefinido, valida email obligatorio, WhatsApp opcional E.164 y método de contacto de selección simple con `email` por defecto, y guarda con `PUT /panel/shop/specs` enviando `{whatsappPhone, contactEmail, contactMethod}`.
- Sin valores guardados en `shop_specs` se muestra el formulario fijo con valores iniciales y sin estado vacío.
- Todas las llamadas usan `fes-panel-api` y ninguna llama directamente a APIs Java ni envía WhatsApp.
- Textos de interfaz en español, uso desde 320 px y con teclado, y lenguaje visual del panel conservado.
- No quedan preguntas abiertas sin resolver ni `concerns.md`.

## Decisiones resueltas
- En `PREPARING`, «Guardar cambios» es una acción separada que llama a `PUT /panel/sales/{orderId}/items` y actualiza ítems y `totalsByCurrency` con la respuesta; «Enviar pedido» solo ejecuta `POST /panel/sales/{orderId}/ship` y se deshabilita si hay cambios sin guardar.
- La edición exige cantidad entera ≥ 1, permite quitar un ítem solo si queda al menos otro, no permite pedido vacío, no permite editar precio ni productos duplicados y solo agrega productos del catálogo del vendedor; el backend recalcula los totales por moneda.
- Una venta puede contener ítems en múltiples monedas; `SaleSummary` y `SaleDetail` exponen `totalsByCurrency: [{currency, total}]`, y el listado (mini detalle) y el detalle muestran una línea formateada por moneda.
- El «flyer» de exclusividad es un banner o franja visible junto a las acciones con icono de candado/información y texto fijo «Solo el vendedor puede realizar esta acción», sin imagen externa; en la pantalla del comprador, si aplica al contrato compartido, el texto es «Solo el comprador puede confirmar la recepción».
- El mini detalle de venta muestra número (#xxxxxx), fecha y hora, pill de estado, `totalsByCurrency` como una línea formateada por moneda, cantidad de ítems y nombre del comprador.
- La línea de tiempo muestra los cuatro hitos «Pedido realizado», «En preparación», «Enviado» y «Recibido»; los alcanzados con fecha/hora y actor, los pendientes atenuados y la línea completa para ambos roles. El contrato de `fes-order-api`/`fes-panel-api` expone `timeline: [{eventType, occurredAt, actorRole}]` y `permissions` como lista de acciones.
- La configuración de tienda no va dentro de «Mi tienda»: se agrega una sección propia en el menú llamada «Configuraciones de tienda», con ruta `/shop-settings` y acción de guardado propia, que muestra un formulario fijo de tres controles sobre la única fila de `shop_specs` de la tienda y guarda con `PUT /panel/shop/specs` enviando `{whatsappPhone, contactEmail, contactMethod}`.
- `shop_specs` es una sola fila por tienda con columnas fijas `id`, `shop_id`, `whatsapp_phone`, `contact_email`, `contact_method`; `GET /panel/shop/specs` devuelve un objeto `{id, shopId, whatsappPhone, contactEmail, contactMethod}`. El formulario fijo tiene tres controles con etiquetas, tipos y ayudas `help-hint` predefinidos en el frontend (sin render dinámico por `label`/`type`/`description`/`extras`, sin parsear `extras` JSON): «Número WhatsApp» (opcional, E.164 si tiene valor, placeholder, ayuda «Es el número al que el cliente enviará los pedidos»), «Email de contacto» (obligatorio, email válido, precargado desde `contactEmail`) y «Método de contacto» (obligatorio, selección simple con opciones WhatsApp y Email, `email` por defecto). Solo se editan `whatsappPhone`, `contactEmail` y `contactMethod`.
- Sin datos guardados se muestra el formulario fijo con valores iniciales (email precargado desde `contactEmail`, método `email` seleccionado y WhatsApp vacío con placeholder), sin estado vacío.
- El listado «Ventas realizadas» se ordena por `createdAt` descendente, pagina de 20 en 20 con controles de página usando `page`/`size` del backend (el proxy reenvía los query params) y no tiene filtros en este corte.
- «Aceptar pedido» se ejecuta directo; «Enviar pedido» pide confirmación previa con el modal/confirm existente porque cierra la edición del vendedor.
- Contratos correlacionados: `fes-panel-api` expone `GET/PUT /panel/shop/specs` con un objeto `{id, shopId, whatsappPhone, contactEmail, contactMethod}` y cuerpo `PUT {whatsappPhone, contactEmail, contactMethod}`, `GET/POST/PUT /panel/sales` como proxy reenviando query, y el detalle con `permissions` como lista de acciones, `timeline` con `{eventType, occurredAt, actorRole}` y `totalsByCurrency: [{currency, total}]`; `fes-account-api` tiene `shop_specs` como una fila por tienda con columnas `id, shop_id, whatsapp_phone, contact_email, contact_method` y crea al crear la tienda la fila con `contact_email` (precargado con el email del vendedor), `contact_method` (`email` por defecto) y `whatsapp_phone` (vacío); `fes-order-api` maneja estados `PLACED/PREPARING/SHIPPED/RECEIVED`, ventas paginadas (incluidos ítems en múltiples monedas y `totalsByCurrency`) y acciones aceptar/editar/enviar.

## Dudas abiertas
- Ninguna.
