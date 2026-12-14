# Spec 004 — Configuración visual de «Mi tienda» con preview

## Contexto y objetivo
La pantalla «Mi tienda» de la spec 003 ya permite ver y guardar el nombre y la descripción públicos de la tienda del vendedor autenticado. Este corte amplía esa misma pantalla con la personalización visual: cinco colores de tema con valores por defecto y opción de restaurarlos, un logo propio con vista previa y opción de quitarlo, y un preview en vivo de las dos páginas de la tienda (catálogo y detalle de producto) organizado en dos pestañas, donde cada pestaña muestra dos maquetas del mismo contenido: una para pantalla de escritorio y otra para pantalla de celular. Toda la configuración visual se guarda junto con el nombre y la descripción mediante la única acción «Guardar». El objetivo es que el vendedor vea de antemano cómo quedará su tienda en escritorio y en celular sin salir del panel y sin depender de la aplicación pública.

## Usuarios / actores
- Vendedor autenticado que gestiona los datos públicos y la apariencia de su tienda.
- Vendedor que espera una confirmación clara de que su configuración visual se guardó correctamente.

## Historias de usuario
- H1: Como vendedor autenticado quiero elegir los cinco colores de mi tienda para ajustar su apariencia a mi identidad.
- H2: Como vendedor quiero restaurar los cinco colores por defecto de una sola vez para volver rápido al aspecto original sin ajustar uno por uno.
- H3: Como vendedor quiero subir un logo con vista previa y poder quitarlo para controlar la imagen de mi tienda.
- H4: Como vendedor quiero alternar entre una pestaña de catálogo y una de detalle de producto, y en cada una ver cómo se verá en escritorio y en celular, para saber cómo quedará mi tienda antes de guardar.
- H5: Como vendedor quiero guardar nombre, descripción, colores y logo con una sola acción para no repetir pasos.
- H6: Como vendedor quiero ver estados de carga, error y confirmación para saber qué ocurrió con mis cambios.

## Requisitos funcionales (criterios de aceptación en EARS)

### Acceso a la configuración visual
- RF-1: MIENTRAS haya sesión, EL SISTEMA mostrará en la pantalla «Mi tienda» una sección de configuración visual de la tienda.
- RF-2: MIENTRAS no haya sesión, EL SISTEMA no mostrará la sección de configuración visual de la tienda.

### Colores del tema
- RF-3: EL SISTEMA ofrecerá cinco selectores de color para `headerBackground`, `headerBorder`, `primary`, `accent` y `componentBorder`.
- RF-4: EL SISTEMA aplicará como valores por defecto `headerBackground` #f8f6f3, `headerBorder` #3f3a35, `primary` #5b544e, `accent` #bd7228 y `componentBorder` #d9d3cd.
- RF-5: CUANDO el vendedor elige restaurar los colores por defecto, EL SISTEMA repondrá los cinco valores por defecto del tema a la vez con una única acción.
- RF-6: EL SISTEMA permitirá capturar cada color en formato hexadecimal.
- RF-7: SI un valor de color no es hexadecimal válido, ENTONCES EL SISTEMA impedirá el guardado y mostrará un mensaje de validación en español.
- RF-8: MIENTRAS los cinco colores sean válidos, EL SISTEMA los incluirá en el guardado de la tienda.

### Logo de la tienda
- RF-9: EL SISTEMA ofrecerá un control para seleccionar un archivo de logo de la tienda.
- RF-10: EL SISTEMA aceptará archivos de logo en formato PNG, JPG o WebP.
- RF-11: EL SISTEMA aceptará archivos de logo de hasta 2 MB.
- RF-12: CUANDO el vendedor selecciona un logo válido, EL SISTEMA mostrará su vista previa antes de guardar.
- RF-13: MIENTRAS la tienda no tenga logo ni selección pendiente, EL SISTEMA mostrará un marcador de posición en lugar del logo.
- RF-14: CUANDO la tienda tenga logo, EL SISTEMA mostrará una opción para quitarlo.
- RF-15: CUANDO el vendedor elige quitar el logo, EL SISTEMA dejará de mostrarlo en el preview en vivo.
- RF-16: SI el vendedor selecciona un logo nuevo después de pedir quitarlo, ENTONCES EL SISTEMA cancelará la eliminación pendiente.
- RF-17: SI el archivo de logo no es PNG, JPG o WebP, ENTONCES EL SISTEMA lo rechazará y mostrará un mensaje en español.
- RF-18: SI el archivo de logo supera 2 MB, ENTONCES EL SISTEMA lo rechazará sin guardarlo e informará el límite de 2 MB en español.

### Preview en vivo
- RF-19: EL SISTEMA mostrará el preview en vivo dentro de dos pestañas: «Catálogo» y «Detalle de producto».
- RF-20: EL SISTEMA mostrará la pestaña «Catálogo» activa al abrir la sección de configuración visual.
- RF-21: CUANDO el vendedor selecciona una pestaña, EL SISTEMA mostrará el contenido de esa pestaña y marcará cuál está activa.
- RF-22: EL SISTEMA mostrará en cada pestaña dos maquetas del mismo contenido: una para pantalla de escritorio (PC) y otra para pantalla de celular.
- RF-23: EL SISTEMA etiquetará en español cada maqueta para distinguir la de escritorio y la de celular.
- RF-24: EL SISTEMA mostrará la maqueta de catálogo con datos de ejemplo en la pestaña «Catálogo».
- RF-25: EL SISTEMA mostrará la maqueta de detalle de producto con datos de ejemplo en la pestaña «Detalle de producto».
- RF-26: EL SISTEMA usará datos de ejemplo fijos en el preview.
- RF-27: EL SISTEMA no llamará a APIs para construir el preview.
- RF-28: CUANDO el vendedor cambia el nombre de la tienda, EL SISTEMA actualizará el nombre en todas las maquetas del preview en vivo.
- RF-29: CUANDO el vendedor cambia la descripción de la tienda, EL SISTEMA actualizará la descripción en todas las maquetas del preview en vivo.
- RF-30: CUANDO el vendedor cambia el logo, EL SISTEMA actualizará el logo en todas las maquetas del preview en vivo.
- RF-31: CUANDO el vendedor cambia un color, EL SISTEMA actualizará el color correspondiente en todas las maquetas del preview en vivo.
- RF-32: EL SISTEMA aplicará `headerBackground` al fondo del header del preview.
- RF-33: EL SISTEMA aplicará `headerBorder` al borde inferior del header del preview.
- RF-34: EL SISTEMA aplicará `primary` a la marca y los acentos primarios del preview.
- RF-35: EL SISTEMA aplicará `accent` a los botones y al checkbox del preview.
- RF-36: EL SISTEMA aplicará `componentBorder` a los bordes de tarjetas, inputs y botones del preview.
- RF-37: EL SISTEMA derivará los colores de texto del preview por contraste WCAG.
- RF-38: EL SISTEMA usará la misma regla de contraste WCAG que client-web para los textos derivados.
- RF-39: EL SISTEMA usará `primary` para la marca cuando su contraste sobre `headerBackground` alcance 4.5:1.
- RF-40: SI `primary` no alcanza 4.5:1 sobre `headerBackground`, ENTONCES EL SISTEMA usará el color de texto derivado para la marca.
- RF-41: EL SISTEMA mostrará la descripción de la tienda al pie del catálogo del preview.
- RF-42: EL SISTEMA actualizará el preview en vivo sin requerir guardar.

### Carga, guardado y contrato
- RF-43: CUANDO el vendedor abre «Mi tienda», EL SISTEMA solicitará `GET /panel/shop`.
- RF-44: EL SISTEMA precargará nombre, descripción, los cinco colores y el logo desde la respuesta de la tienda.
- RF-45: SI la respuesta de la tienda no incluye colores, ENTONCES EL SISTEMA mostrará los valores por defecto.
- RF-46: CUANDO el vendedor confirma «Guardar», EL SISTEMA solicitará `PUT /panel/shop` con `multipart/form-data`.
- RF-47: EL SISTEMA enviará `name` y `description` en el guardado de la tienda.
- RF-48: EL SISTEMA enviará los cinco colores como valores hexadecimales en el guardado de la tienda.
- RF-49: EL SISTEMA enviará el archivo `logo` solo cuando exista una selección pendiente.
- RF-50: EL SISTEMA enviará `removeLogo=true` cuando el logo existente se haya quitado.
- RF-51: EL SISTEMA mantendrá una única acción «Guardar» que incluye nombre, descripción, colores y logo.
- RF-52: EL SISTEMA mantendrá las reglas de validación de nombre y descripción de la spec 003.
- RF-53: CUANDO el guardado de la tienda se completa, EL SISTEMA mostrará una confirmación.
- RF-54: SI el guardado de la tienda falla, ENTONCES EL SISTEMA mostrará un error.
- RF-55: SI el guardado de la tienda falla, ENTONCES EL SISTEMA conservará los valores ingresados de nombre, descripción, colores y logo.
- RF-56: MIENTRAS el guardado de la tienda está en curso, EL SISTEMA mostrará un estado de carga.
- RF-57: SI la carga de la tienda falla, ENTONCES EL SISTEMA mostrará un error.
- RF-58: CUANDO el vendedor elige reintentar después de un error de carga, EL SISTEMA volverá a cargar los datos de su tienda.
- RF-59: EL SISTEMA usará las rutas `/panel/shop` de panel-api como frontera de la tienda.
- RF-60: EL SISTEMA no llamará directamente a account-api.
- RF-61: EL SISTEMA no subirá imágenes a MinIO.

### Cambios sin guardar
- RF-62: SI el vendedor intenta salir con cambios sin guardar en colores o logo, ENTONCES EL SISTEMA pedirá confirmación para descartarlos.

## Requisitos no funcionales
- Textos de interfaz en español.
- Interfaz usable desde 320 px de ancho y operable con teclado.
- Las dos pestañas del preview se anuncian como pestañas, indican cuál está activa y se operan con teclado (flechas, Inicio, Fin, Enter/Espacio).
- Cada maqueta del preview se etiqueta de forma visible en español (escritorio y celular) y no depende solo del color para distinguirse.
- Los selectores de color, la vista previa del logo y la opción de quitarlo son accesibles con HTML semántico y navegación por teclado.
- Los estados de carga, error y confirmación son perceptibles sin depender solo del color.
- El preview se construye íntegramente en el cliente con datos de ejemplo y sin llamadas a APIs.
- La regla de contraste WCAG de los textos derivados es la misma que usa client-web.
- Se conserva el lenguaje visual existente del panel (Admin UI) y no se rediseña la pantalla más allá de la sección de configuración visual.
- La gestión de la tienda y su configuración visual requieren sesión, igual que en la spec 003.

## Casos límite
- Logo de hasta 2 MB se acepta; un logo mayor se rechaza sin guardarse y se informa el límite de 2 MB (RF-11, RF-18).
- Tienda sin logo configurado: se muestra un marcador de posición en todas las maquetas y el preview refleja la ausencia de logo (RF-13, RF-30).
- Logo existente que el vendedor decide quitar: el preview deja de mostrarlo y, al guardar, se envía `removeLogo=true` (RF-15, RF-50).
- Selección de un logo nuevo después de pedir quitar el existente: se cancela la eliminación pendiente y se envía el archivo nuevo (RF-16, RF-49).
- Archivo de logo en formato distinto de PNG, JPG o WebP: se rechaza con un mensaje en español (RF-17).
- Archivo de logo que supera 2 MB: se rechaza sin guardarse y se informa el límite (RF-18).
- Valor de color que no es hexadecimal válido: se impide el guardado con un mensaje de validación (RF-7).
- Restauración de colores por defecto: una única acción repone los cinco valores por defecto y el preview pasa a mostrarlos sin guardar (RF-5, RF-42).
- Pestaña activa al abrir la sección: se muestra «Catálogo» (RF-20).
- Cambio de pestaña con valores en vivo: todas las maquetas, activas o no, reflejan el nombre, la descripción, el logo y los colores vigentes (RF-21, RF-28 … RF-31).
- Respuesta de tienda sin colores: se muestran los valores por defecto (RF-45).
- Preview sin datos de tienda: se muestran los datos de ejemplo fijos (RF-26).
- Carga de la tienda en curso: se muestra un estado de carga (RF-43, RF-56).
- Fallo de carga de la tienda: se muestra un error y se puede reintentar (RF-57, RF-58).
- Fallo al guardar la tienda: se muestra un error y se conservan nombre, descripción, colores y logo ingresados (RF-54, RF-55).
- Salida con cambios sin guardar en colores o logo: se pide confirmación para descartarlos (RF-62).

## Fuera de alcance
- Implementar el almacenamiento de colores o del logo en la tienda; corresponde a account-api.
- Subir imágenes a MinIO o gestionar el bucket de imágenes; corresponde a infraestructura.
- Aplicar el tema, el logo o la descripción en el storefront público; corresponde a client-web.
- Modificar APIs, contratos o el proxy existente.
- Persistir los colores de texto derivados; no se guardan y solo se calculan para el preview y la aplicación del tema.
- Agregar botones separados de alta y edición o un guardado independiente para la apariencia; se mantiene la única acción «Guardar» de la spec 003.
- Rediseñar la pantalla «Mi tienda» o cambiar el lenguaje visual existente del panel.
- Autenticación nueva; se reutiliza la sesión existente.
- Preview de otras páginas de la tienda distintas del catálogo y el detalle de producto.
- Más de dos maquetas por pestaña o vistas adicionales más allá de escritorio y celular.

## Criterios de finalización
- Todos los RF verificables en demo manual con sesión: carga de la tienda, edición de los cinco colores, restauración de los cinco valores por defecto con una única acción, selección, vista previa y eliminación de logo con límite de 2 MB, y guardado conjunto con confirmación.
- El preview en vivo se organiza en dos pestañas, «Catálogo» y «Detalle de producto», y cada pestaña muestra dos maquetas del mismo contenido (escritorio y celular) actualizadas en vivo con nombre, descripción, logo y colores sin guardar y sin llamadas a APIs.
- El logo acepta PNG, JPG o WebP de hasta 2 MB; un archivo mayor se rechaza sin guardarse y se informa el límite.
- La acción de restaurar colores repone los cinco valores por defecto a la vez con una única acción.
- El guardado envía `name`, `description`, los cinco colores hexadecimales y, cuando aplique, `logo` o `removeLogo=true` mediante `PUT /panel/shop` con `multipart/form-data`.
- Los estados de carga, error y confirmación funcionan para la carga y el guardado, y ante error se conservan los valores ingresados.
- Textos de interfaz en español, uso desde 320 px y con teclado, y lenguaje visual del panel conservado.

## Decisiones resueltas
- El preview usa dos pestañas: «Catálogo» y «Detalle de producto». En cada pestaña se muestran dos maquetas del mismo contenido: una para pantalla de escritorio (PC) y otra para pantalla de celular. El contenido se actualiza en vivo con nombre, logo, colores y descripción.
- La acción de restaurar colores repone los cinco valores por defecto a la vez con una única acción.
- El archivo de logo acepta como máximo 2 MB; un archivo mayor se rechaza sin guardarlo y se informa el rechazo.
- Se usan los cinco colores de tema con los estilos actuales como valores por defecto.
- Los colores de texto se derivan automáticamente por contraste WCAG con la misma regla que client-web; no se persisten.
- El logo se carga como archivo PNG, JPG o WebP y se puede quitar.
- El preview es una representación con datos de ejemplo de las dos páginas (catálogo y detalle de producto) que se actualiza en vivo con nombre, logo, colores y descripción.
- Se mantiene el flujo de guardado único de la spec 003; la apariencia se guarda junto con nombre y descripción.

## Dudas abiertas
Ninguna.
