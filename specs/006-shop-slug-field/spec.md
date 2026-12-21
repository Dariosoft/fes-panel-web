# Spec 006 — Slug de tienda en el panel

## Contexto y objetivo
La pantalla «Mi tienda» ya permite gestionar el nombre, la descripción, la apariencia y el logo de la tienda del vendedor autenticado. Este corte incorpora el slug legible y el `publicId` de la tienda para que el vendedor controle el segmento legible de su URL pública y vea la dirección resultante con el formato `/shop/{slug}-{publicId}`. El slug se autogenera desde el nombre mientras el vendedor no lo edite, sigue siendo editable y se guarda junto con el resto de los datos de la tienda a través de `fes-panel-api`. El `publicId` lo genera `fes-account-api`, es inmutable y el panel solo lo muestra y lo devuelve en el guardado. Cambiar el slug no requiere advertencias porque la URL anterior seguirá resolviendo por `publicId` y el storefront redirigirá al slug vigente. El objetivo es que el vendedor administre la URL legible de su tienda sin acceder a las APIs de dominio ni asumir reglas que pertenecen a `fes-account-api`.

## Usuarios / actores
- Vendedor autenticado que ya tiene una tienda configurada y administra su slug y su URL pública.
- Vendedor autenticado que crea su tienda por primera vez y ve cómo se forma su URL pública.

## Historias de usuario
- H1: Como vendedor autenticado quiero ver el slug y el identificador público de mi tienda para conocer su dirección pública actual.
- H2: Como vendedor autenticado quiero que el slug se autogenere desde el nombre de mi tienda nueva para no escribirlo desde cero.
- H3: Como vendedor autenticado quiero editar el slug manualmente para elegir el segmento legible de mi URL pública.
- H4: Como vendedor autenticado quiero ver una vista previa de la URL pública `/shop/{slug}-{publicId}` mientras edito para saber cómo quedará mi tienda.
- H5: Como vendedor autenticado quiero guardar el slug junto con el resto de los datos de mi tienda para mantener mi URL actualizada.
- H6: Como vendedor autenticado quiero ver estados de carga, error y confirmación coherentes con el resto de la pantalla para saber qué ocurrió con mis cambios.

## Requisitos funcionales (criterios de aceptación en EARS)

### Acceso y visualización de datos públicos
- RF-1: MIENTRAS haya sesión, EL SISTEMA mostrará en la pantalla «Mi tienda» un campo de slug editable.
- RF-2: MIENTRAS no haya sesión, EL SISTEMA no mostrará el campo de slug ni la vista previa de la URL pública.
- RF-3: CUANDO el vendedor abre «Mi tienda» con una tienda existente, EL SISTEMA precargará el slug recibido desde `GET /panel/shop`.
- RF-4: CUANDO el vendedor abre «Mi tienda» con una tienda existente, EL SISTEMA mostrará el `publicId` recibido desde `GET /panel/shop` en modo de solo lectura.
- RF-5: EL SISTEMA impedirá editar el `publicId` desde el panel.
- RF-6: SI la tienda todavía no existe, ENTONCES EL SISTEMA mostrará el campo de slug vacío y sin `publicId`.

### Autogeneración y edición del slug
- RF-7: EL SISTEMA autogenerará el slug desde el nombre de la tienda en minúsculas y con guiones en lugar de espacios.
- RF-8: CUANDO el vendedor escribe o cambia el nombre de una tienda nueva, EL SISTEMA actualizará el slug autogenerado si el vendedor no lo editó manualmente.
- RF-9: MIENTRAS el vendedor no haya editado manualmente el slug de una tienda nueva, EL SISTEMA mantendrá el slug sincronizado con los cambios posteriores del nombre.
- RF-10: CUANDO el vendedor edita manualmente el slug, EL SISTEMA dejará de autogenerarlo a partir del nombre.
- RF-11: EL SISTEMA permitirá editar manualmente el slug antes de guardar.
- RF-12: CUANDO el vendedor cambia el nombre de una tienda existente, EL SISTEMA conservará el slug guardado sin reemplazarlo automáticamente.
- RF-13: CUANDO el vendedor modifica el slug de una tienda existente, EL SISTEMA no mostrará una advertencia de enlaces rotos.

### Vista previa de la URL pública
- RF-14: MIENTRAS la tienda tenga slug y `publicId`, EL SISTEMA mostrará la vista previa con el formato `/shop/{slug}-{publicId}`.
- RF-15: CUANDO el slug cambia por autogeneración o edición manual, EL SISTEMA actualizará la vista previa sin requerir guardar.
- RF-16: MIENTRAS la tienda todavía no tenga `publicId`, EL SISTEMA indicará en la vista previa que el identificador público se asignará al guardar la tienda.
- RF-17: SI el slug está vacío, ENTONCES EL SISTEMA no mostrará una URL pública completa en la vista previa.

### Guardado y contrato
- RF-18: CUANDO el vendedor confirma «Guardar», EL SISTEMA solicitará `PUT /panel/shop` a `fes-panel-api` incluyendo el slug ingresado junto con el resto de los datos de la tienda.
- RF-19: CUANDO la tienda tiene `publicId`, EL SISTEMA lo incluirá en la solicitud `PUT /panel/shop`.
- RF-20: CUANDO el guardado se completa, EL SISTEMA mostrará el slug y el `publicId` devueltos por la respuesta.
- RF-21: CUANDO el guardado de una tienda nueva se completa, EL SISTEMA mostrará el `publicId` generado por `fes-account-api`.
- RF-22: SI el guardado falla, ENTONCES el SISTEMA mostrará un error en español.
- RF-23: SI el guardado falla, ENTONCES el SISTEMA conservará el slug y los demás datos ingresados.
- RF-24: SI el servicio de cuentas rechaza el slug, ENTONCES el SISTEMA mostrará el rechazo como error al guardar en español.
- RF-25: EL SISTEMA consumirá `GET /panel/shop` y `PUT /panel/shop` de `fes-panel-api` como única frontera con el backend de la tienda.
- RF-26: EL SISTEMA no llamará directamente a `fes-account-api`.
- RF-27: EL SISTEMA no persistirá el slug ni aplicará reglas de dominio de unicidad o reservados sobre él.

### Cambios sin guardar y comportamiento existente
- RF-28: CUANDO el vendedor modifica el slug, EL SISTEMA considerará que hay cambios sin guardar.
- RF-29: SI el vendedor intenta salir con el slug modificado sin guardar, ENTONCES el SISTEMA pedirá confirmación para descartar los cambios.
- RF-30: CUANDO el vendedor descarta los cambios, EL SISTEMA restaurará el slug al valor guardado.
- RF-31: EL SISTEMA conservará el comportamiento existente de nombre, descripción, tema, logo, preview de apariencia, estados de carga, error, confirmación y guardado de la tienda.

## Requisitos no funcionales
- Textos de interfaz en español.
- Interfaz usable desde 320 px de ancho y operable con teclado.
- El campo de slug tiene etiqueta visible y ayuda asociada; el `publicId` se identifica como dato de solo lectura.
- La vista previa de la URL pública es perceptible sin depender solo del color y se actualiza en el cliente sin llamadas adicionales a APIs.
- Los estados de carga, error y confirmación son perceptibles sin depender solo del color.
- Se conserva el lenguaje visual existente del panel (Admin UI) y la navegación responsive en escritorio y móvil.
- La gestión de la tienda y del slug requiere sesión; no se añade autenticación nueva ni credenciales en el bundle.
- El anfitrión de API no se fija en la presentación; cambia con la configuración del entorno.

## Casos límite
- Sin sesión en «Mi tienda»: no se muestran campo de slug ni vista previa de URL (RF-2).
- Tienda existente al abrir la pantalla: se precargan slug y `publicId`; el `publicId` es de solo lectura (RF-3, RF-4, RF-5).
- Tienda nueva: slug vacío y sin `publicId`; el slug se autogenera al escribir el nombre (RF-6, RF-7, RF-8, RF-9).
- Vendedor edita manualmente el slug y luego cambia el nombre: el slug manual se conserva (RF-10, RF-11).
- Vendedor cambia el nombre de una tienda existente: el slug guardado no se reemplaza automáticamente (RF-12).
- Vendedor modifica el slug de una tienda existente: no se muestra advertencia de enlaces rotos (RF-13).
- Tienda con slug y `publicId`: la vista previa muestra `/shop/{slug}-{publicId}` y se actualiza al editar el slug sin guardar (RF-14, RF-15).
- Tienda nueva sin `publicId`: la vista previa indica que el identificador público se asignará al guardar (RF-16).
- Slug vacío: la vista previa no muestra una URL pública completa (RF-17).
- Guardado exitoso: se envían slug y, cuando existe, `publicId`; se muestran los valores devueltos, incluido el `publicId` de una tienda nueva (RF-18, RF-19, RF-20, RF-21).
- Fallo al guardar: se muestra error en español y se conservan slug y demás datos ingresados (RF-22, RF-23).
- Rechazo del slug por el servicio de cuentas: se muestra como error al guardar y se conservan los valores ingresados (RF-24).
- Slug modificado sin guardar: cuenta como cambio pendiente; al intentar salir se pide confirmación; al descartar se restaura el slug guardado (RF-28, RF-29, RF-30).
- Flujos existentes de nombre, descripción, tema, logo, preview de apariencia y guardado: se mantienen sin cambios salvo la incorporación del slug y el `publicId` (RF-31).

## Fuera de alcance
- Persistir el slug o el `publicId`; corresponde a `fes-account-api`.
- Generar el `publicId`, definir su formato o reintentar colisiones; corresponde a `fes-account-api`.
- Validar el formato, la unicidad o la lista de slugs reservados; corresponde a `fes-account-api`.
- Normalizar como autoridad el slug en el panel; cualquier normalización local es solo una ayuda de experiencia y el servicio de cuentas sigue siendo la autoridad.
- Construir rutas, resolver tiendas por `publicId` o redirigir slugs anteriores en el storefront; corresponde a `fes-client-web`.
- Modificar el proxy `fes-panel-api`.
- Gestionar slugs o `public_id` de productos; corresponde a `fes-catalog-api`.
- Mostrar una advertencia de enlaces rotos al cambiar el slug; explícitamente no se muestra.
- Cambiar los contratos de `GET/PUT /panel/shop` más allá de incorporar `slug` y `publicId`.
- Agregar rutas, pantallas o navegación nueva; la funcionalidad vive dentro de «Mi tienda».
- Rediseñar la pantalla «Mi tienda» o cambiar el lenguaje visual existente.
- Autenticación nueva; se reutiliza la sesión existente.

## Criterios de finalización
- Todos los RF verificables en demo manual con sesión: carga de slug y `publicId`, autogeneración en tienda nueva, edición manual del slug, conservación del slug guardado al renombrar una tienda existente, vista previa `/shop/{slug}-{publicId}`, guardado, confirmación y error.
- El campo de slug se muestra solo con sesión, es editable y deja de autogenerarse cuando el vendedor lo edita manualmente.
- El `publicId` se muestra en modo de solo lectura cuando existe y se envía en `PUT /panel/shop`; en una tienda nueva se muestra el asignado tras guardar.
- Cambiar el slug de una tienda existente no muestra advertencia de enlaces rotos.
- El guardado envía `slug` y, cuando existe, `publicId` a `fes-panel-api`; el panel no llama directamente a `fes-account-api` ni valida unicidad o reservados.
- El slug modificado cuenta como cambio sin guardar y respeta la confirmación de salida existente.
- Los textos de interfaz están en español, la interfaz es accesible con teclado desde 320 px y se conserva el lenguaje visual del panel.
- No quedan preguntas abiertas: las decisiones están reflejadas en los requisitos y los casos límite.

## Decisiones resueltas
- El slug se autogenera desde el nombre en una tienda nueva mientras el vendedor no lo edite manualmente; una vez editado, deja de seguir al nombre.
- En una tienda existente se precarga el slug guardado y no se reemplaza automáticamente al cambiar el nombre; solo cambia si el vendedor lo edita.
- El `publicId` es de solo lectura, lo genera `fes-account-api` y el panel lo muestra y lo envía en el guardado.
- La vista previa muestra `/shop/{slug}-{publicId}` cuando ambos existen y se actualiza en vivo; en una tienda nueva sin `publicId` se indica que el identificador se asignará al guardar.
- Cambiar el slug de una tienda existente no muestra advertencia de enlaces rotos: la URL anterior seguirá resolviendo por `publicId` y el storefront redirigirá al slug actual.
- El panel usa `fes-panel-api` como única frontera, no persiste el slug ni valida unicidad o reservados; los rechazos del servicio de cuentas se muestran como error al guardar.

## Dudas abiertas
Ninguna.
