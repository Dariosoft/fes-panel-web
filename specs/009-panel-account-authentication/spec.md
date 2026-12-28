# Spec 009 — Autenticación manual de la cuenta del panel

## Contexto y objetivo
El panel de administración de Friendly E-Shop hoy ofrece únicamente un botón que redirige directo al login con Google y mantiene el uso sin sesión. Este corte reemplaza ese acceso por una pantalla de autenticación del panel con pestañas «Iniciar sesión» y «Crear cuenta», con registro manual completo, inicio de sesión con email y contraseña, acceso con Google y recuperación de contraseña. La cuenta se crea de inmediato en estado no verificado y el inicio de sesión queda bloqueado hasta verificar el email, con posibilidad de reenviar la verificación. Un email existente, creado manualmente o con Google, es la misma cuenta; una cuenta creada con Google puede fijar contraseña mediante la recuperación. Los enlaces de los correos abren pantallas web con token en el panel, que llaman a `fes-panel-api`; verificar y restablecer contraseña abren sesión y vuelven al retorno conservado. El panel valida mínimo 8 caracteres de contraseña con confirmación en registro y restablecimiento, acepta teléfono opcional de hasta 30 caracteres y delega la validación final en el backend; la recuperación distingue explícitamente el correo no registrado (404) del existente (202), y el envío de correos es asíncrono mediante RabbitMQ y outbox en el backend. Todo el flujo consume solo la frontera `/panel/identity/...` de `fes-panel-api`, sin llamar directamente a `fes-account-api` ni a `fes-notifications-api`, sin guardar cuentas o tokens y sin generar ni enviar correos. El panel conserva la ruta actual para volver tras autenticarse o cancelar y mantiene el resto de sus funcionalidades sin cambios.

## Usuarios / actores
- Visitante o vendedor que usa el panel sin sesión y decide iniciar sesión, crear una cuenta o recuperar su contraseña.
- Vendedor con cuenta manual o creada con Google que verifica su email o restablece su contraseña desde un enlace recibido por correo.
- Usuario autenticado que opera el panel y cierra sesión cuando lo necesita.

## Historias de usuario
- H1: Como visitante del panel quiero abrir una pantalla con «Iniciar sesión» y «Crear cuenta» para autenticarme sin salir del panel.
- H2: Como vendedor quiero iniciar sesión con mi email y contraseña para acceder a las funciones que requieren sesión.
- H3: Como vendedor nuevo quiero crear una cuenta con email, contraseña, nombre, apellido y teléfono opcional para usar el panel con mi identidad.
- H4: Como vendedor que acaba de registrarse quiero recibir y reenviar el email de verificación para activar el inicio de sesión de mi cuenta.
- H5: Como vendedor quiero continuar con Google desde la pantalla de autenticación para usar la misma cuenta asociada a mi email.
- H6: Como vendedor que olvidó su contraseña, o que creó su cuenta con Google, quiero solicitar la recuperación para fijar o restablecer una contraseña.
- H7: Como vendedor quiero abrir el enlace del correo en una pantalla del panel para verificar mi email o restablecer mi contraseña y volver a donde estaba.
- H8: Como vendedor quiero cancelar la autenticación y volver a la ruta del panel donde estaba para no perder mi contexto.
- H9: Como vendedor quiero ver mensajes claros en español ante cuentas no verificadas, credenciales inválidas, cuentas existentes o enlaces inválidos o expirados para saber cómo continuar.

## Requisitos funcionales (criterios de aceptación en EARS)

### Entrada y pantalla de autenticación
- RF-1: EL SISTEMA reemplazará el control «Entrar con Google» del panel por un control «Iniciar sesión» que abre la pantalla de autenticación.
- RF-2: EL SISTEMA mantendrá el panel usable sin sesión.
- RF-3: EL SISTEMA ofrecerá en la pantalla de autenticación las pestañas «Iniciar sesión» y «Crear cuenta».
- RF-4: EL SISTEMA mostrará la pestaña «Iniciar sesión» activa al abrir la pantalla de autenticación.
- RF-5: CUANDO el usuario selecciona una pestaña, EL SISTEMA mostrará su formulario e indicará cuál está activa.
- RF-6: CUANDO el usuario llega a la pantalla de autenticación desde una ruta del panel, EL SISTEMA conservará esa ruta relativa como retorno local.
- RF-7: CUANDO el usuario activa «Cancelar» en la pantalla de autenticación, EL SISTEMA volverá a la ruta del panel conservada.
- RF-8: SI no existe una ruta del panel conservada, ENTONCES EL SISTEMA usará la ruta raíz del panel como retorno.
- RF-9: CUANDO la pantalla de autenticación se abre con una sesión ya activa, EL SISTEMA redirigirá a la ruta de retorno conservada o a la raíz del panel sin mostrar formularios.
- RF-10: EL SISTEMA ofrecerá en la pantalla de autenticación un botón para continuar con Google.
- RF-11: CUANDO el usuario elige continuar con Google, EL SISTEMA navegará a `GET {API}/panel/identity/login/google` con la ruta relativa segura como `return_to` en la URL.

### Inicio de sesión manual
- RF-12: EL SISTEMA ofrecerá en la pestaña «Iniciar sesión» los campos email y contraseña.
- RF-13: EL SISTEMA exigirá email y contraseña para iniciar sesión.
- RF-14: SI el email no tiene formato válido o falta un campo obligatorio, ENTONCES EL SISTEMA impedirá el envío y mostrará un mensaje de validación en español.
- RF-15: CUANDO el usuario confirma el inicio de sesión, EL SISTEMA solicitará `POST /panel/identity/login` a `fes-panel-api` con el email y la contraseña.
- RF-16: EL SISTEMA no enviará `return_to` en el inicio de sesión manual.
- RF-17: MIENTRAS el inicio de sesión está en curso, EL SISTEMA mostrará un estado de carga e impedirá envíos duplicados.
- RF-18: CUANDO el inicio de sesión se completa, EL SISTEMA actualizará el estado de sesión del panel.
- RF-19: CUANDO el inicio de sesión se completa, EL SISTEMA volverá a la ruta del panel conservada.
- RF-20: SI el inicio de sesión responde `INVALID_CREDENTIALS`, ENTONCES EL SISTEMA mostrará un mensaje en español de email o contraseña incorrectos.
- RF-21: SI el inicio de sesión responde `EMAIL_NOT_VERIFIED`, ENTONCES EL SISTEMA mantendrá el inicio de sesión bloqueado y mostrará un mensaje en español de que falta verificar el email.
- RF-22: CUANDO el inicio de sesión responde `EMAIL_NOT_VERIFIED`, EL SISTEMA ofrecerá reenviar el email de verificación.
- RF-23: CUANDO el usuario solicita reenviar la verificación, EL SISTEMA solicitará `POST /panel/identity/verify-email/resend` a `fes-panel-api` con el email de la cuenta y la ruta relativa segura como `return_to` en el cuerpo JSON.
- RF-24: CUANDO el reenvío de verificación se completa, EL SISTEMA mostrará una confirmación en español.
- RF-25: SI el reenvío de verificación falla, ENTONCES EL SISTEMA mostrará un error en español.
- RF-26: SI el inicio de sesión falla, ENTONCES EL SISTEMA conservará el email ingresado en el formulario.
- RF-27: SI el inicio de sesión falla por un motivo distinto de credenciales inválidas o cuenta no verificada, ENTONCES EL SISTEMA mostrará un error en español.

### Registro de cuenta
- RF-28: EL SISTEMA ofrecerá en la pestaña «Crear cuenta» los campos email, contraseña, repetir contraseña, nombre, apellido y teléfono opcional.
- RF-29: EL SISTEMA exigirá email, contraseña, repetir contraseña, nombre y apellido como campos obligatorios del registro.
- RF-30: EL SISTEMA permitirá completar el registro sin teléfono.
- RF-31: SI la contraseña del registro tiene menos de 8 caracteres, ENTONCES EL SISTEMA impedirá el envío y mostrará un mensaje de validación en español.
- RF-32: SI el campo «repetir contraseña» no coincide con la contraseña en el registro, ENTONCES EL SISTEMA impedirá el envío y mostrará un mensaje de validación en español.
- RF-33: EL SISTEMA aceptará en el teléfono opcional un valor compuesto por dígitos, espacios, `+`, `-` y paréntesis.
- RF-34: SI el teléfono del registro supera 30 caracteres, ENTONCES EL SISTEMA impedirá el envío y mostrará un mensaje de validación en español.
- RF-35: SI el email no tiene formato válido o falta un campo obligatorio del registro, ENTONCES EL SISTEMA impedirá el envío y mostrará un mensaje de validación en español.
- RF-36: CUANDO el usuario confirma la creación de cuenta, EL SISTEMA solicitará `POST /panel/identity/register` a `fes-panel-api` con los datos ingresados y la ruta relativa segura como `return_to` en el cuerpo JSON.
- RF-37: MIENTRAS el registro está en curso, EL SISTEMA mostrará un estado de carga e impedirá envíos duplicados.
- RF-38: CUANDO el registro se completa, EL SISTEMA mantendrá la sesión cerrada.
- RF-39: CUANDO el registro se completa, EL SISTEMA mostrará un mensaje en español de que la cuenta quedó creada y debe verificarse el email antes de iniciar sesión.
- RF-40: CUANDO el registro se completa, EL SISTEMA ofrecerá reenviar el email de verificación con el email registrado y la ruta relativa segura como `return_to`.
- RF-41: SI el registro responde `EMAIL_ALREADY_EXISTS`, ENTONCES EL SISTEMA mostrará un mensaje en español de que ya existe una cuenta con ese email, creada manualmente o con Google.
- RF-42: CUANDO el registro responde `EMAIL_ALREADY_EXISTS`, EL SISTEMA ofrecerá iniciar sesión o recuperar la contraseña.
- RF-43: SI el registro falla, ENTONCES EL SISTEMA conservará los datos ingresados en el formulario.
- RF-44: SI el registro falla por un motivo distinto de email existente, ENTONCES EL SISTEMA mostrará un error en español.

### Recuperación de contraseña
- RF-45: EL SISTEMA ofrecerá en la pestaña «Iniciar sesión» la acción «Recuperar contraseña».
- RF-46: CUANDO el usuario elige «Recuperar contraseña», EL SISTEMA mostrará un formulario con el campo email.
- RF-47: EL SISTEMA permitirá solicitar la recuperación para cualquier email, incluido el de una cuenta creada con Google.
- RF-48: SI el email no tiene formato válido, ENTONCES EL SISTEMA impedirá la solicitud de recuperación y mostrará un mensaje de validación en español.
- RF-49: CUANDO el usuario confirma la recuperación de contraseña, EL SISTEMA solicitará `POST /panel/identity/password/forgot` a `fes-panel-api` con el email y la ruta relativa segura como `return_to` en el cuerpo JSON.
- RF-50: MIENTRAS la solicitud de recuperación está en curso, EL SISTEMA mostrará un estado de carga e impedirá envíos duplicados.
- RF-51: CUANDO la solicitud de recuperación responde 202 para un correo existente, EL SISTEMA mostrará una confirmación en español de que se enviaron las instrucciones para restablecer la contraseña.
- RF-52: CUANDO la solicitud de recuperación responde 404 porque el correo no existe, EL SISTEMA mostrará un mensaje explícito en español de que no existe una cuenta con ese correo y conservará el email ingresado.
- RF-53: SI la solicitud de recuperación falla por un motivo distinto de correo no registrado, ENTONCES EL SISTEMA mostrará un error en español.
- RF-54: SI la solicitud de recuperación falla, ENTONCES EL SISTEMA conservará el email ingresado.
- RF-55: CUANDO el usuario lo solicita, EL SISTEMA permitirá volver a la pestaña «Iniciar sesión» desde la recuperación de contraseña.

### Verificación de email
- RF-56: EL SISTEMA expondrá la ruta `/auth/verify-email?token=...` para abrir el enlace de verificación del email.
- RF-57: CUANDO el usuario abre `/auth/verify-email` con un token, EL SISTEMA solicitará automáticamente `POST /panel/identity/verify-email` a `fes-panel-api` con el token.
- RF-58: MIENTRAS la verificación de email está en curso, EL SISTEMA mostrará un estado de carga.
- RF-59: CUANDO la verificación de email se completa, EL SISTEMA actualizará el estado de sesión del panel con la sesión abierta.
- RF-60: CUANDO la verificación de email se completa, EL SISTEMA redirigirá al `return_to` recibido desde `fes-panel-api`.
- RF-61: SI la respuesta de verificación no incluye `return_to`, ENTONCES EL SISTEMA redirigirá a la raíz del panel.
- RF-62: SI la verificación responde `INVALID_TOKEN`, ENTONCES EL SISTEMA mostrará un mensaje en español de enlace inválido.
- RF-63: SI la verificación no se completa, ENTONCES EL SISTEMA no abrirá sesión.
- RF-64: SI la verificación responde `EXPIRED_TOKEN`, ENTONCES EL SISTEMA mostrará un mensaje en español de enlace expirado.
- RF-65: SI `/auth/verify-email` se abre sin token, ENTONCES EL SISTEMA mostrará un mensaje en español de enlace inválido.
- RF-66: CUANDO la verificación responde `EXPIRED_TOKEN` o falta el token, EL SISTEMA ofrecerá ir a la pantalla de autenticación para solicitar el reenvío.
- RF-67: SI la verificación falla por un motivo distinto de token inválido o expirado, ENTONCES EL SISTEMA mostrará un error en español.

### Restablecimiento de contraseña
- RF-68: EL SISTEMA expondrá la ruta `/auth/reset-password?token=...` para abrir el enlace de recuperación de contraseña.
- RF-69: CUANDO el usuario abre `/auth/reset-password` con un token, EL SISTEMA mostrará un formulario para ingresar una contraseña nueva y repetirla.
- RF-70: SI `/auth/reset-password` se abre sin token, ENTONCES EL SISTEMA mostrará un mensaje en español de enlace inválido.
- RF-71: EL SISTEMA exigirá contraseña nueva y repetir contraseña como campos obligatorios para restablecer la contraseña.
- RF-72: SI la contraseña nueva tiene menos de 8 caracteres, ENTONCES EL SISTEMA impedirá el envío y mostrará un mensaje de validación en español.
- RF-73: SI el campo «repetir contraseña» no coincide con la contraseña nueva, ENTONCES EL SISTEMA impedirá el envío y mostrará un mensaje de validación en español.
- RF-74: CUANDO el usuario confirma la contraseña nueva, EL SISTEMA solicitará `POST /panel/identity/password/reset` a `fes-panel-api` con el token y la contraseña nueva.
- RF-75: MIENTRAS el restablecimiento está en curso, EL SISTEMA mostrará un estado de carga e impedirá envíos duplicados.
- RF-76: CUANDO el restablecimiento se completa, EL SISTEMA actualizará el estado de sesión del panel con la sesión abierta.
- RF-77: CUANDO el restablecimiento se completa, EL SISTEMA redirigirá al `return_to` recibido desde `fes-panel-api`.
- RF-78: SI la respuesta de restablecimiento no incluye `return_to`, ENTONCES EL SISTEMA redirigirá a la raíz del panel.
- RF-79: SI el restablecimiento responde `INVALID_TOKEN`, ENTONCES EL SISTEMA mostrará un mensaje en español de enlace inválido.
- RF-80: SI el restablecimiento responde `EXPIRED_TOKEN`, ENTONCES EL SISTEMA mostrará un mensaje en español de enlace expirado.
- RF-81: SI el restablecimiento no se completa, ENTONCES EL SISTEMA no abrirá sesión.
- RF-82: CUANDO el restablecimiento responde `EXPIRED_TOKEN`, EL SISTEMA ofrecerá volver a solicitar la recuperación de contraseña.
- RF-83: SI el restablecimiento falla por un motivo distinto de token inválido o expirado, ENTONCES EL SISTEMA mostrará un error en español.

### Frontera, manejo de sesión y errores
- RF-84: EL SISTEMA consumirá únicamente la frontera `/panel/identity/...` de `fes-panel-api` para registro, inicio de sesión, verificación, reenvío, recuperación, restablecimiento, Google y sesión.
- RF-85: EL SISTEMA no llamará directamente a `fes-account-api`.
- RF-86: EL SISTEMA no llamará directamente a `fes-notifications-api`.
- RF-87: EL SISTEMA no guardará cuentas, contraseñas ni tokens en el almacenamiento del navegador.
- RF-88: EL SISTEMA no generará ni enviará correos electrónicos.
- RF-89: EL SISTEMA no validará tokens ni implementará reglas de cuentas propias.
- RF-90: EL SISTEMA delegará en el backend la validación final de la contraseña y del formato del teléfono.
- RF-91: EL SISTEMA manejará la cookie de sesión compartida según las respuestas de `fes-panel-api`.
- RF-92: EL SISTEMA traducirá al español los errores `EMAIL_ALREADY_EXISTS`, `EMAIL_NOT_VERIFIED`, `INVALID_CREDENTIALS`, `INVALID_TOKEN` y `EXPIRED_TOKEN`.
- RF-93: SI registro, reenvío de verificación o recuperación responde 503 porque no se pudo persistir la solicitud, ENTONCES EL SISTEMA mostrará un error general en español y conservará los datos ingresados.
- RF-94: CUANDO registro, reenvío o recuperación recibe la confirmación de `fes-panel-api`, EL SISTEMA mostrará la confirmación correspondiente sin esperar la entrega del correo.
- RF-95: EL SISTEMA enviará `return_to` en el cuerpo JSON únicamente en registro, reenvío de verificación y recuperación de contraseña, siempre como ruta relativa segura.
- RF-96: EL SISTEMA no enviará al backend el campo «repetir contraseña».

### Comportamiento existente del panel
- RF-97: EL SISTEMA conservará la hidratación de la sesión al arrancar la aplicación.
- RF-98: EL SISTEMA conservará el cierre de sesión mediante `DELETE /panel/identity/session` y la recarga en la ruta actual.
- RF-99: CUANDO una operación con sesión responde 401, EL SISTEMA llevará a la pantalla de autenticación conservando la ruta actual.
- RF-100: CUANDO el usuario completa la autenticación tras un 401, EL SISTEMA reintentará la operación pendiente.
- RF-101: EL SISTEMA conservará el resto de las funcionalidades del panel sin cambios.

## Requisitos no funcionales
- Textos de interfaz en español.
- Interfaz usable desde 320 px de ancho y operable con teclado.
- Las pestañas se anuncian como pestañas, indican cuál está activa y se operan con teclado.
- Los campos de los formularios tienen etiquetas visibles y asociadas; los mensajes de error y confirmación son accesibles.
- Los estados de carga, error y confirmación son perceptibles sin depender solo del color.
- La ruta de retorno enviada como `return_to` es siempre una ruta relativa segura del panel; `fes-panel-api` es la autoridad que la convierte en URL.
- Las validaciones locales de contraseña (mínimo 8 y confirmación) y teléfono (máximo 30) son de experiencia; `fes-account-api` es la autoridad final.
- La recuperación de contraseña distingue explícitamente correo no registrado (404) de solicitud aceptada (202) con textos en español.
- El panel no espera la entrega del correo ni consulta el estado de envío; el correo se gestiona de forma asíncrona en el backend.
- El identificador de cliente de Google no se incluye en el código entregado al navegador.
- El anfitrión de API no se fija en la presentación; cambia con la configuración del entorno.
- El sistema no expone contraseñas ni tokens en URLs, salvo el token del enlace de correo recibido.
- Se conserva el lenguaje visual existente del panel (Admin UI) y la navegación responsive en escritorio y móvil.
- La sesión compartida se mantiene mediante la cookie gestionada por `fes-panel-api` y el panel no almacena tokens propios.

## Casos límite
- Acceso desde una ruta del panel: la ruta relativa se conserva localmente como retorno; al cancelar o completar la autenticación se vuelve a ella (RF-6, RF-7, RF-19, RF-99).
- Acceso sin ruta conservada: se usa la raíz del panel como retorno (RF-8).
- Pantalla de autenticación con sesión activa: redirige al retorno conservado o a la raíz sin mostrar formularios (RF-9).
- Inicio de sesión exitoso: se actualiza la sesión y se vuelve a la ruta conservada sin haber enviado `return_to` (RF-15, RF-16, RF-18, RF-19).
- Credenciales inválidas: se muestra mensaje en español y se conserva el email ingresado (RF-20, RF-26).
- Cuenta no verificada: el inicio de sesión queda bloqueado, se informa en español y se ofrece reenviar la verificación con email y `return_to` (RF-21, RF-22, RF-23).
- Reenvío de verificación exitoso o fallido: se muestra confirmación o error en español (RF-23, RF-24, RF-25).
- Registro exitoso: la cuenta queda creada sin abrir sesión, se indica verificar el email y se ofrece reenviar la verificación con email y `return_to` (RF-36, RF-38, RF-39, RF-40).
- Registro con contraseña de menos de 8 caracteres o confirmación distinta: se impide el envío con mensaje en español (RF-31, RF-32).
- Registro sin teléfono: se permite completar el registro (RF-30).
- Registro con teléfono de más de 30 caracteres: se impide el envío con mensaje en español (RF-33, RF-34).
- Registro con email existente manual o de Google: se avisa que la cuenta ya existe y se ofrece iniciar sesión o recuperar la contraseña (RF-41, RF-42).
- Registro con validación fallida o error del servicio: se muestra el mensaje en español y se conservan los datos (RF-35, RF-43, RF-44).
- Inicio con Google: se usa la ruta relativa segura como `return_to` en la URL y al volver con sesión se retoma la ruta conservada (RF-11, RF-19).
- Recuperación para email de cuenta manual o creada con Google: se acepta y con 202 se confirma el envío de instrucciones (RF-47, RF-51).
- Recuperación con email no registrado (404): se muestra el mensaje explícito «No existe una cuenta con ese correo» y se conserva el email (RF-52, RF-54).
- Recuperación con email inválido o fallo del servicio: se impide o se informa el error y se conserva el email (RF-48, RF-53, RF-54).
- Registro, reenvío o recuperación con 503: se muestra error general en español y se conservan los datos (RF-93).
- Verificación con token válido: se solicita automáticamente, se abre sesión y se redirige al `return_to` recibido; si no viene, a la raíz del panel (RF-57, RF-59, RF-60, RF-61).
- Verificación con token inválido: se informa enlace inválido, no se abre sesión (RF-62, RF-63).
- Verificación con token expirado: se informa enlace expirado, no se abre sesión y se ofrece ir a la pantalla de autenticación para solicitar reenvío (RF-63, RF-64, RF-66).
- Verificación sin token: se informa enlace inválido, no se abre sesión y se ofrece ir a solicitar reenvío (RF-63, RF-65, RF-66).
- Restablecimiento con token válido: se pide contraseña nueva y repetida, se abre sesión y se redirige al `return_to` recibido; si no viene, a la raíz del panel (RF-69, RF-74, RF-76, RF-77, RF-78).
- Restablecimiento con token inválido o sin token: se informa enlace inválido y no se abre sesión (RF-70, RF-79, RF-81).
- Restablecimiento con token expirado: se informa enlace expirado, no se abre sesión y se ofrece volver a solicitar la recuperación (RF-80, RF-81, RF-82).
- Contraseña nueva de menos de 8 caracteres o confirmación distinta: se impide el restablecimiento con mensaje de validación (RF-71, RF-72, RF-73).
- Envíos repetidos durante una solicitud en curso: se bloquean (RF-17, RF-37, RF-50, RF-75).
- Error de disponibilidad o error no listado de `fes-panel-api`: se muestra un error en español (RF-27, RF-44, RF-53, RF-67, RF-83, RF-93).
- Operación con sesión que responde 401: se abre la pantalla de autenticación con la ruta actual y se reintenta la operación al autenticarse (RF-99, RF-100).

## Fuera de alcance
- Implementar cuentas, contraseñas, tokens de verificación o recuperación, sesiones o login con Google; corresponde a `fes-account-api`.
- Generar plantillas, construir enlaces de correo o enviar correos; corresponde a `fes-notifications-api`.
- Implementar la cola RabbitMQ, el outbox o el envío asíncrono de correos; corresponde a `fes-account-api` y `fes-infra`.
- Modificar el proxy de identidad de `fes-panel-api` o sus contratos.
- Guardar cuentas, contraseñas o tokens en el navegador o en el panel.
- Validar tokens o implementar reglas de dominio de cuentas en el panel.
- Cambiar el modelo de permisos o la autorización de negocio del panel más allá de la sesión existente.
- Autenticación multifactor, cambio de contraseña desde una pantalla de perfil o edición de datos de la cuenta.
- Personalizar las plantillas de correo o el remitente.
- Pantallas de autenticación de la tienda pública o el tema del storefront; corresponde a `fes-client-web`.
- Implementar envío SMTP o infraestructura; corresponde a `fes-notifications-api` y `fes-infra`.
- Incluir el identificador de cliente de Google en el código entregado al navegador.
- Rediseñar el panel o cambiar su lenguaje visual fuera de la nueva pantalla de autenticación y el control de sesión.
- Traducir la interfaz a idiomas distintos del español.
- Exigir inicio de sesión para usar el panel completo.

## Criterios de finalización
- Todos los RF son verificables en demo manual: acceso desde una ruta del panel, cancelación con retorno, sesión activa redirigida sin formularios, inicio de sesión manual sin `return_to`, registro completo con confirmación de contraseña y teléfono opcional, bloqueo por email no verificado con reenvío que envía `return_to`, aviso de cuenta existente, acceso con Google con `return_to` en la URL, recuperación de contraseña con 202 y 404 explícito, verificación de email y restablecimiento de contraseña desde enlaces con token.
- Las rutas `/auth/verify-email?token=...` y `/auth/reset-password?token=...` abren pantallas del panel, llaman a `fes-panel-api` y al completarse abren sesión y redirigen al `return_to` recibido o a la raíz del panel.
- El panel reemplaza el acceso directo a Google por la pantalla de autenticación y conserva la ruta actual para volver tras autenticarse o cancelar.
- El panel consume solo la frontera `/panel/identity/...` de `fes-panel-api`, no llama a `fes-account-api` ni a `fes-notifications-api`, no guarda cuentas o tokens y no genera ni envía correos.
- Los errores de cuenta se muestran traducidos al español y los formularios conservan los datos ingresados cuando corresponde.
- Las validaciones de contraseña (mínimo 8 y confirmación) y teléfono (máximo 30) funcionan en la interfaz y la validación final queda delegada al backend.
- La interfaz es accesible con teclado desde 320 px y conserva el lenguaje visual del panel.
- Todos los marcadores `[NECESITA ACLARACIÓN]` quedan resueltos o aceptados explícitamente como diferidos.

## Decisiones resueltas
- La cuenta se crea de inmediato en estado no verificado y el inicio de sesión queda bloqueado hasta verificar el email, con posibilidad de reenvío.
- Un email existente, creado manualmente o con Google, es la misma cuenta; el registro avisa que ya existe.
- Una cuenta creada con Google puede fijar contraseña mediante «Recuperar contraseña».
- Los enlaces de los correos abren una pantalla web con token que llama a la API correspondiente.
- Verificar el email y restablecer la contraseña abren sesión y vuelven al `return_to` devuelto por `fes-panel-api` o a la raíz del panel.
- El panel también ofrece la pestaña «Crear cuenta» con registro completo: email, contraseña, nombre, apellido y teléfono opcional.
- El panel reemplaza el botón de login con Google por el acceso a la pantalla de autenticación y conserva la ruta actual del panel para volver tras autenticarse o cancelar.
- ~~¿Qué reglas de contraseña (longitud mínima y complejidad) debe validar el panel antes de enviar, o la validación queda delegada por completo a `fes-panel-api`/`fes-account-api` y el panel solo traduce su error al español?~~ `fes-account-api` exige entre 8 y 128 caracteres sin requisitos de complejidad. El panel valida mínimo 8 con mensaje en español y agrega un campo de confirmación/repetir contraseña en registro y restablecimiento; la validación final es del backend.
- ~~¿Qué formato o validación debe aplicar el panel al teléfono opcional (por ejemplo, solo dígitos, longitud o prefijo internacional), o acepta cualquier texto y el servicio de cuentas decide?~~ El teléfono es opcional, de máximo 30 caracteres, y admite dígitos, espacios, `+`, `-` y paréntesis. El panel valida opcional y máximo 30; el backend decide el formato final.
- ~~¿Qué debe hacer la pantalla de autenticación si se abre con una sesión ya activa: redirigir al retorno conservado, mostrar un estado con opción de cerrar sesión o permitir otro inicio de sesión?~~ Redirige a la ruta de retorno conservada o a la raíz del panel sin mostrar formularios.
- ~~¿Qué respuesta debe propagar `POST /panel/identity/password/forgot` cuando el correo no existe y qué debe mostrar el panel?~~ Propaga el 404 de `fes-account-api`; el panel muestra el mensaje explícito «No existe una cuenta con ese correo» y conserva el email. El 202 de correo existente muestra la confirmación de instrucciones enviadas y se abandona el mensaje neutro.
- ~~¿En qué flujos se envía `return_to` y cómo vuelve el inicio de sesión manual?~~ Se envía solo en registro, reenvío de verificación y recuperación de contraseña, como ruta relativa segura en el cuerpo JSON. El login manual no envía `return_to` y conserva la ruta actual localmente para volver. Google usa `return_to` en la URL de `/panel/identity/login/google`. Verificar y restablecer usan el `return_to` devuelto por `fes-panel-api` o la raíz del panel.
- ~~¿Qué datos envía cada solicitud de correo y de registro?~~ El reenvío de verificación envía email + `return_to`; registro y recuperación envían sus datos + `return_to`.
- ~~¿Cómo afecta el envío asíncrono de correos con RabbitMQ y outbox?~~ El panel no cambia su integración; solo maneja errores generales o 503 si no se pudo persistir la solicitud.
- Se conservan la hidratación de sesión, el logout, el manejo de 401 y el resto de funcionalidades del panel.

## Dudas abiertas
- Ninguna.
