# Tasks 009 — Autenticación manual de la cuenta del panel

Ordenadas por dependencia. Cada tarea estima ~20–30 min. No implementar código fuera de este listado ni tocar archivos fuera de `panel-web`.

## Base de contratos, utilidades y validaciones

- [x] **T1.** Crear `src/app/core/constants/auth-limits.ts` (`PASSWORD_MIN_LENGTH = 8`, `PHONE_MAX_LENGTH = 30`), `src/app/core/models/auth.ts` con los DTOs `LoginRequest`, `RegisterRequest`, `ResendVerificationRequest`, `PasswordRecoveryRequest`, `VerifyEmailResponse`, `ResetPasswordRequest` y `ResetPasswordResponse`, y `src/app/core/utils/auth-error.ts` para detectar códigos/estados de `fes-panel-api` y traducirlos a mensajes en español (`EMAIL_ALREADY_EXISTS`, `EMAIL_NOT_VERIFIED`, `INVALID_CREDENTIALS`, `INVALID_TOKEN`, `EXPIRED_TOKEN`, 404 de recuperación, 503/general y respaldo con `message`), con `auth-error.spec.ts`.
  **RFs:** RF-20, RF-21, RF-25, RF-27, RF-41, RF-44, RF-52, RF-53, RF-62, RF-64, RF-67, RF-79, RF-80, RF-83, RF-92, RF-93
  **Done when:** los tests de `auth-error` pasan para todos los códigos/estados y ningún componente construye mensajes de error de identidad por su cuenta.

- [x] **T2.** Crear `src/app/core/utils/return-to.ts` con `safePanelPath` y `resolveReturnPath`, y `src/app/core/services/auth/auth-return-route.ts` (`AuthReturnRoute`, señal en memoria, sin `localStorage`/`sessionStorage`/cookies), con sus specs.
  **RFs:** RF-6, RF-7, RF-8, RF-9, RF-19, RF-60, RF-61, RF-77, RF-78, RF-95
  **Done when:** las pruebas cubren rutas relativas seguras, `//`, URL absoluta del mismo origen, origen externo, ausencia y fallback `/`, y la ruta recordada se conserva sin persistencia en el navegador.

- [x] **T3.** Crear `src/app/views/auth/auth-form.validators.ts` (y su spec) con validadores de email, contraseña mínima 8, confirmación coincidente y teléfono opcional máximo 30 caracteres; los mensajes quedan en español y no se agregan reglas de complejidad ni formato final de teléfono.
  **RFs:** RF-14, RF-31, RF-32, RF-34, RF-35, RF-48, RF-72, RF-73, RF-90
  **Done when:** las pruebas validan límites 8/30, coincidencia, email y campos obligatorios, y los validadores pueden reutilizarse en registro y restablecimiento.

## Frontera HTTP y sesión

- [x] **T4.** Extender `src/app/core/services/session/panel-session.ts` y su spec con `login`, `register`, `resendVerification`, `requestPasswordRecovery`, `verifyEmail` y `resetPassword`, todos con `withCredentials: true`, JSON y bajo `${environment.apiBaseUrl}/panel/identity`; `login` no envía `return_to`, registro/reenvío/recuperación sí lo envían en el cuerpo, `verifyEmail`/`resetPassword` envían solo token y contraseña, y `enterWithGoogle(returnTo)` siempre incluye `return_to` codificado en la URL.
  **RFs:** RF-11, RF-15, RF-16, RF-23, RF-36, RF-49, RF-57, RF-74, RF-84, RF-85, RF-86, RF-91, RF-95, RF-96
  **Done when:** `panel-session.spec.ts` verifica método, path, cuerpo, `withCredentials`, ausencia/presencia de `return_to` y que el cliente solo referencia `{apiBaseUrl}/panel/identity/*`.

- [x] **T5.** Actualizar `src/app/core/services/session/session.ts` y su spec: agregar `openAuthentication()` que recuerda la ruta actual con `AuthReturnRoute` y navega a `/auth`; hacer que `enterWithGoogle()` use `AuthReturnRoute.current()`; agregar `refresh()` con `GET /panel/identity/session` para actualizar `status`/`profile`; conservar `hydrate()`, `whenHydrated`, `logout()`, `applyLoginErrorFromUrl()` y el manejo de 401 existente.
  **RFs:** RF-2, RF-6, RF-9, RF-11, RF-18, RF-19, RF-59, RF-76, RF-91, RF-97, RF-98, RF-99, RF-100, RF-101
  **Done when:** las pruebas verifican `openAuthentication`, Google con la ruta conservada, `refresh` exitoso/fallido y que hidratación, logout y `login_error` conservan su comportamiento.

## Rutas y shell full-screen

- [x] **T6.** Registrar en `src/app/app.routes.ts` las rutas lazy `/auth` (`AuthView`), `/auth/verify-email` (`VerifyEmailView`) y `/auth/reset-password` (`ResetPasswordView`) antes del wildcard, con títulos en español y `data: { fullScreen: true }`. En `src/app/app.ts` / `app.html`, calcular una señal de ruta full-screen y ocultar el shell Admin UI (aside, menú móvil y `SessionBar`) en `/auth*`, renderizando solo `<router-outlet />` y `ToastOutlet`; actualizar `app.spec.ts` con las rutas y el shell condicional.
  **RFs:** RF-1, RF-3, RF-56, RF-68, RF-101
  **Done when:** `/auth`, `/auth/verify-email` y `/auth/reset-password` abren sus componentes, las rutas operativas conservan el shell Admin UI y las pruebas de rutas pasan.

## Pantalla de autenticación

- [x] **T7.** Crear `src/app/views/auth/auth.ts` / `auth.html` / `auth.css` y su spec con las pestañas «Iniciar sesión» y «Crear cuenta» (roles ARIA y teclado), pestaña «Iniciar sesión» activa por defecto, conservación de ruta, botón «Cancelar» que vuelve a `AuthReturnRoute.current()`, botón «Continuar con Google» que llama `session.enterWithGoogle()`, y redirección con `replaceUrl` al retorno conservado o `/` cuando `session.authenticated()` es verdadero sin mostrar formularios.
  **RFs:** RF-1, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11
  **Done when:** las pruebas de pestañas, cancelación, Google, fallback `/` y sesión activa pasan, y la pantalla no renderiza formularios con sesión activa.

- [x] **T8.** Implementar el formulario de inicio de sesión en `src/app/views/auth/components/login-form/` (o subcomponente equivalente bajo `views/auth/`): campos email y contraseña, validaciones en español, estado de carga con bloqueo de envíos duplicados, `POST /panel/identity/login` sin `return_to`, `Session.refresh()` y navegación al retorno conservado en éxito, mensajes para `INVALID_CREDENTIALS` y `EMAIL_NOT_VERIFIED`, conservación del email ante error general y oferta de reenvío de verificación cuando corresponde; agregar pruebas de vista.
  **RFs:** RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-19, RF-20, RF-21, RF-22, RF-26, RF-27
  **Done when:** los tests cubren validaciones, envío sin `return_to`, éxito con refresco y retorno, credenciales inválidas con email conservado, email no verificado con oferta de reenvío y error general.

- [x] **T9.** Implementar el formulario de registro en `src/app/views/auth/components/register-form/` (o subcomponente equivalente bajo `views/auth/`): campos email, contraseña, repetir contraseña, nombre, apellido y teléfono opcional; validaciones de mínimos/confirmación/teléfono máximo 30; `POST /panel/identity/register` con `return_to` relativo seguro y sin enviar confirmación; estado de carga; éxito con sesión cerrada y mensaje de verificación pendiente con reenvío; `EMAIL_ALREADY_EXISTS` con accesos a iniciar sesión y recuperar; conservación de datos ante error; error general/503; pruebas de vista.
  **RFs:** RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42, RF-43, RF-44, RF-90, RF-93, RF-94, RF-96
  **Done when:** los tests cubren todos los campos y validaciones, el cuerpo enviado con `return_to` y `phone` omitido si está vacío, los tres desenlaces de éxito/conflicto/error y la conservación de datos.

- [x] **T10.** Implementar el formulario de recuperación de contraseña en `src/app/views/auth/components/recovery-form/` (o subcomponente equivalente bajo `views/auth/`): campo email con validación, `POST /panel/identity/password/forgot` con email + `return_to` relativo seguro, estado de carga, confirmación ante 202, mensaje explícito «No existe una cuenta con ese correo.» conservando el email ante 404, error general/503 conservando email y acción para volver a «Iniciar sesión»; soporte interno para abrir el modo recuperación desde la pantalla de autenticación; pruebas de vista.
  **RFs:** RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-51, RF-52, RF-53, RF-54, RF-55, RF-93, RF-94
  **Done when:** los tests distinguen 202 de 404, conservan el email en 404 y errores, envían `return_to` y permiten volver a la pestaña de login.

- [x] **T11.** Implementar la acción/bloque reutilizable de reenvío de verificación (`src/app/views/auth/components/resend-verification/` o equivalente) con email editable/precargado, `POST /panel/identity/verify-email/resend` con email + `return_to`, carga con bloqueo de duplicados, confirmación de éxito y error general/503; conectarlo tras `EMAIL_NOT_VERIFIED` y tras registro exitoso, con pruebas.
  **RFs:** RF-22, RF-23, RF-24, RF-25, RF-40, RF-93, RF-94, RF-95
  **Done when:** el reenvío se puede lanzar desde ambos escenarios, envía `return_to`, muestra confirmación o error y no duplica solicitudes.

## Pantallas con token

- [x] **T12.** Crear `src/app/views/auth/verify-email.ts` / `.html` y su spec: leer `token` de la query; sin token mostrar enlace inválido sin llamar a la API y ofrecer ir a `/auth`; con token ejecutar automáticamente `POST /panel/identity/verify-email` mostrando carga; en éxito llamar `Session.refresh()` y navegar a `resolveReturnPath(response.return_to, '/')`; en `INVALID_TOKEN`/`EXPIRED_TOKEN` mostrar mensaje en español sin abrir sesión y en expirado ofrecer ir a autenticación para reenviar; en otros errores mostrar error general.
  **RFs:** RF-56, RF-57, RF-58, RF-59, RF-60, RF-61, RF-62, RF-63, RF-64, RF-65, RF-66, RF-67
  **Done when:** los tests cubren ausencia de token, llamada automática, éxito con retorno recibido o raíz, errores traducidos, no apertura de sesión en fallo y oferta de reenvío en expirado/ausente.

- [x] **T13.** Crear `src/app/views/auth/reset-password.ts` / `.html` y su spec: leer `token`; sin token mostrar enlace inválido y ofrecer nueva recuperación; con token mostrar campos contraseña nueva y repetir contraseña con validación mínima 8 y coincidencia; al enviar, `POST /panel/identity/password/reset` con token y contraseña nueva (sin confirmación ni `return_to`), carga con bloqueo de duplicados; en éxito llamar `Session.refresh()` y navegar a `resolveReturnPath(response.return_to, '/')`; en `INVALID_TOKEN`/`EXPIRED_TOKEN` mostrar mensaje sin abrir sesión y en expirado ofrecer volver a solicitar recuperación; otros errores mostrar error general.
  **RFs:** RF-68, RF-69, RF-70, RF-71, RF-72, RF-73, RF-74, RF-75, RF-76, RF-77, RF-78, RF-79, RF-80, RF-81, RF-82, RF-83
  **Done when:** los tests cubren validaciones locales, cuerpo enviado, éxito con refresco y retorno, errores y acciones de nueva recuperación.

## Entradas del panel y 401

- [x] **T14.** Reemplazar las entradas directas a Google en `app.html` (header móvil), `core/components/session-bar/`, `views/shop/shop.html` y `views/categories/categories.html`: texto «Iniciar sesión» y acción `session.openAuthentication()`; actualizar `session-bar.ts` y las pruebas afectadas (`app.spec.ts`, `shop.spec.ts`, `categories.spec.ts`, `session-bar.spec.ts`).
  **RFs:** RF-1, RF-2, RF-101
  **Done when:** no queda ningún control visible «Entrar con Google» fuera de la pantalla de autenticación y los botones abren `/auth` conservando la ruta actual.

- [x] **T15.** Actualizar `core/services/catalog/catalog.ts` y `core/services/categories/categories-store.ts` para que, ante un 401, mantengan el recuerdo de la operación pendiente con `CatalogRecovery`/`CategoryRecovery` y llamen a `session.openAuthentication()` en lugar de `session.enterWithGoogle()`; actualizar sus specs para verificar que al autenticarse se reanuda la operación pendiente.
  **RFs:** RF-85, RF-86, RF-99, RF-100
  **Done when:** los tests de 401 abren `/auth` conservando la ruta, guardan el pendiente y lo reintentan una vez autenticado.

## Presentación, pruebas y cierre

- [x] **T16.** Revisar y completar accesibilidad/responsive de `views/auth/`: etiquetas asociadas, roles de pestañas, foco visible con `focus-visible:inset-ring-2 focus-visible:inset-ring-ring`, controles ≥ 44 px, mensajes con `role="alert"`/`aria-live`, layout de una columna desde 320 px y CSS propio de la vista con una declaración por línea; cubrir con pruebas de plantilla los estados de carga/error/confirmación y el texto en español.
  **RFs:** RF-3, RF-4, RF-5, RF-7, RF-9, RF-17, RF-37, RF-50, RF-75
  **Done when:** la pantalla y las vistas con token son operables con teclado desde 320 px, no hay estilos de vista añadidos a `src/styles.css` y las pruebas de accesibilidad básica pasan.

- [x] **T17.** Ejecutar la regresión de sesión y autenticación: ampliar `session.spec.ts`, `panel-session.spec.ts`, `app.spec.ts`, `shop.spec.ts` y `categories-store.spec.ts` para cubrir hidratación, logout con recarga, `login_error` de Google, refresco de sesión, rutas full-screen y ausencia de dependencias de `fes-account-api`/`fes-notifications-api`; verificar que no se guardan cuentas/contraseñas/tokens en almacenamiento del navegador.
  **RFs:** RF-84, RF-85, RF-86, RF-87, RF-88, RF-89, RF-91, RF-97, RF-98, RF-99, RF-100, RF-101
  **Done when:** las pruebas de regresión pasan y un barrido de `src/app` no encuentra llamadas a APIs ajenas ni persistencia de credenciales/tokens.

- [x] **T18.** Ejecutar `npm run verify` (lint, cobertura con umbral y build de producción) y corregir cualquier fallo; revisar el bundle para confirmar que no se añadió el client id de Google ni hosts de API fuera de `environment`.
  **RFs:** RF-84, RF-85, RF-86, RF-89, RF-90, RF-101
  **Done when:** `npm run verify` termina en verde con cobertura ≥ 80 % de líneas y el build de producción no contiene secretos ni hosts ajenos.

- [ ] **T19.** Demo manual completa en móvil (320–375 px) y escritorio con teclado: abrir `/auth` desde una ruta del panel, cancelar con retorno, sesión activa redirigida sin formularios, login sin `return_to`, registro con confirmación/teléfono, `EMAIL_NOT_VERIFIED` con reenvío, `EMAIL_ALREADY_EXISTS`, recuperación 202/404 conservando email, Google con `return_to` en URL, verificación y restablecimiento con token y retorno, 401 con reintento y logout.
  **RFs:** RF-1 … RF-101
  **Done when:** el checklist de demo manual de la spec se cumple sin errores de consola y los estados de carga, error y confirmación son visibles y accesibles.

## Matriz RF → tareas

| RF | Tareas |
|----|--------|
| RF-1 | T6, T7, T14 |
| RF-2 | T5, T14 |
| RF-3 | T6, T7, T16 |
| RF-4 | T7, T16 |
| RF-5 | T7, T16 |
| RF-6 | T2, T5, T7 |
| RF-7 | T2, T7, T16 |
| RF-8 | T2, T7 |
| RF-9 | T2, T5, T7, T16 |
| RF-10 | T7 |
| RF-11 | T4, T5, T7 |
| RF-12 | T8 |
| RF-13 | T8 |
| RF-14 | T3, T8 |
| RF-15 | T4, T8 |
| RF-16 | T4, T8 |
| RF-17 | T8, T16 |
| RF-18 | T5, T8 |
| RF-19 | T2, T5, T8 |
| RF-20 | T1, T8 |
| RF-21 | T1, T8 |
| RF-22 | T8, T11 |
| RF-23 | T4, T11 |
| RF-24 | T11 |
| RF-25 | T1, T11 |
| RF-26 | T8 |
| RF-27 | T1, T8 |
| RF-28 | T9 |
| RF-29 | T9 |
| RF-30 | T9 |
| RF-31 | T3, T9 |
| RF-32 | T3, T9 |
| RF-33 | T9 |
| RF-34 | T3, T9 |
| RF-35 | T3, T9 |
| RF-36 | T4, T9 |
| RF-37 | T9, T16 |
| RF-38 | T9 |
| RF-39 | T9 |
| RF-40 | T9, T11 |
| RF-41 | T1, T9 |
| RF-42 | T9 |
| RF-43 | T9 |
| RF-44 | T1, T9 |
| RF-45 | T10 |
| RF-46 | T10 |
| RF-47 | T10 |
| RF-48 | T3, T10 |
| RF-49 | T4, T10 |
| RF-50 | T10, T16 |
| RF-51 | T10 |
| RF-52 | T1, T10 |
| RF-53 | T1, T10 |
| RF-54 | T10 |
| RF-55 | T10 |
| RF-56 | T6, T12 |
| RF-57 | T4, T12 |
| RF-58 | T12 |
| RF-59 | T5, T12 |
| RF-60 | T2, T12 |
| RF-61 | T2, T12 |
| RF-62 | T1, T12 |
| RF-63 | T12 |
| RF-64 | T1, T12 |
| RF-65 | T12 |
| RF-66 | T12 |
| RF-67 | T1, T12 |
| RF-68 | T6, T13 |
| RF-69 | T13 |
| RF-70 | T13 |
| RF-71 | T13 |
| RF-72 | T3, T13 |
| RF-73 | T3, T13 |
| RF-74 | T4, T13 |
| RF-75 | T13, T16 |
| RF-76 | T5, T13 |
| RF-77 | T2, T13 |
| RF-78 | T2, T13 |
| RF-79 | T1, T13 |
| RF-80 | T1, T13 |
| RF-81 | T13 |
| RF-82 | T13 |
| RF-83 | T1, T13 |
| RF-84 | T4, T17, T18 |
| RF-85 | T4, T15, T17, T18 |
| RF-86 | T4, T15, T17, T18 |
| RF-87 | T17 |
| RF-88 | T17 |
| RF-89 | T17, T18 |
| RF-90 | T3, T9, T18 |
| RF-91 | T4, T5, T17 |
| RF-92 | T1 |
| RF-93 | T1, T9, T10, T11 |
| RF-94 | T9, T10, T11 |
| RF-95 | T2, T4, T11 |
| RF-96 | T4, T9 |
| RF-97 | T5, T17 |
| RF-98 | T5, T17 |
| RF-99 | T5, T15, T17 |
| RF-100 | T5, T15, T17 |
| RF-101 | T5, T6, T14, T17, T18 |

**Cobertura:** RF-1 … RF-101 (todos).
