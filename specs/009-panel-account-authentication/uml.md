# UML 009 — Autenticación manual de la cuenta del panel

Diagramas alineados con `specs/009-panel-account-authentication/spec.md`, `plan.md` y `tasks.md` para `panel-web` (Angular 21, SPA standalone, TypeScript estricto). La prosa y los textos visibles están en español; los identificadores de código conservan los nombres reales previstos (`AuthView`, `VerifyEmailView`, `ResetPasswordView`, `AuthReturnRoute`, `PanelSession`, `Session`, `Catalog`, `CategoriesStore`, rutas y variables de entorno).

La frontera HTTP es `{environment.apiBaseUrl}/panel/identity/*` con `withCredentials: true`. La sesión viaja en la cookie `fes_session`, fijada por `fes-panel-api` al reenviar `Set-Cookie` de `fes-account-api`; el panel no la manipula ni almacena tokens. `fes-panel-api` compone la URL absoluta del panel a partir de un `return_to` relativo seguro y responde `503` con `{"error":"servicio_no_disponible","message":"..."}` cuando el servicio de cuentas no está disponible.

**Reglas de `return_to`:**

- Registro, reenvío de verificación y recuperación: se envía como campo del cuerpo JSON, siempre como ruta relativa segura del panel.
- Inicio de sesión manual: no se envía; la pantalla conserva la ruta actual en `AuthReturnRoute` (memoria, sin almacenamiento del navegador).
- Google: se envía como query `?return_to=<ruta>` en `GET {apiBaseUrl}/panel/identity/login/google`.
- Verificación y restablecimiento: usan el `return_to` devuelto por `fes-panel-api` (relativo o URL del mismo origen del panel) o la raíz `/`.
- `safePanelPath` rechaza `//`, esquemas y hosts externos; `resolveReturnPath` convierte una URL del mismo origen a ruta relativa y cae a `/` en cualquier otro caso.

## Estructura de componentes, servicios, modelos y rutas

```mermaid
flowchart TB
  subgraph bootstrap["Bootstrap, rutas y entorno"]
    main["main.ts<br/>bootstrapApplication(App, appConfig)"]
    config["app.config.ts<br/>provideRouter · provideHttpClient<br/>provideAppInitializer → Session.whenHydrated"]
    routes["app.routes.ts<br/>auth · auth/verify-email · auth/reset-password<br/>data.fullScreen = true"]
    env["environments/*<br/>apiBaseUrl"]
    app["App · app.ts / app.html<br/>shell Admin UI condicional<br/>fullScreen oculta aside y SessionBar"]
  end

  subgraph shell["Shell Admin UI (rutas operativas)"]
    sessionBar["SessionBar<br/>core/components/session-bar/<br/>«Iniciar sesión» → openAuthentication()"]
    toast["ToastService / ToastOutlet<br/>avisos en español"]
  end

  subgraph authViews["Pantallas full-screen /auth*"]
    authView["AuthView<br/>views/auth/auth.ts · .html · .css<br/>pestañas Iniciar sesión / Crear cuenta<br/>recuperación · cancelar · Google · sesión activa"]
    loginForm["LoginForm<br/>views/auth/components/login-form/"]
    registerForm["RegisterForm<br/>views/auth/components/register-form/"]
    recoveryForm["RecoveryForm<br/>views/auth/components/recovery-form/"]
    resend["ResendVerification<br/>views/auth/components/resend-verification/<br/>email + return_to"]
    verifyView["VerifyEmailView<br/>views/auth/verify-email.ts · .html<br/>/auth/verify-email?token=..."]
    resetView["ResetPasswordView<br/>views/auth/reset-password.ts · .html<br/>/auth/reset-password?token=..."]
  end

  subgraph state["Estado, navegación y recuperación"]
    session["Session<br/>core/services/session/session.ts<br/>status · profile · authenticated<br/>hydrate · openAuthentication · refresh<br/>enterWithGoogle · logout · login_error"]
    returnRoute["AuthReturnRoute<br/>core/services/auth/auth-return-route.ts<br/>señal en memoria · current()"]
    router["Router<br/>navegación SPA y query params"]
    external["ExternalNavigation<br/>navegación completa a Google / reload"]
    catalog["Catalog / CategoriesStore<br/>401 → recuerda pendiente + openAuthentication()"]
    recovery["CatalogRecovery / CategoryRecovery<br/>sessionStorage de operación pendiente"]
  end

  subgraph http["Frontera HTTP"]
    panelSession["PanelSession<br/>core/services/session/panel-session.ts<br/>GET/DELETE session · POST register/login/<br/>verify-email/resend/password · login/google"]
  end

  subgraph domain["Modelos, constantes y utilidades"]
    authModels["core/models/auth.ts<br/>LoginRequest · RegisterRequest<br/>ResendVerificationRequest · PasswordRecoveryRequest<br/>VerifyEmailResponse · ResetPasswordRequest/Response"]
    authLimits["core/constants/auth-limits.ts<br/>PASSWORD_MIN_LENGTH=8 · PHONE_MAX_LENGTH=30"]
    returnUtil["core/utils/return-to.ts<br/>safePanelPath · resolveReturnPath"]
    errorUtil["core/utils/auth-error.ts<br/>códigos/estados → mensajes en español"]
    validators["views/auth/auth-form.validators.ts<br/>email · contraseña mínima 8 · confirmación · teléfono 30"]
    profileModel["core/models/session-profile.ts<br/>SessionProfile"]
  end

  main --> config
  config --> app
  config --> routes
  config --> session
  routes --> authView
  routes --> verifyView
  routes --> resetView
  app --> sessionBar
  app --> toast
  app --> authView
  app --> verifyView
  app --> resetView
  env --> panelSession
  sessionBar --> session
  authView --> loginForm
  authView --> registerForm
  authView --> recoveryForm
  authView --> resend
  authView --> session
  authView --> panelSession
  authView --> returnRoute
  authView --> router
  authView ..> errorUtil
  authView ..> validators
  loginForm ..> validators
  registerForm ..> validators
  resetView ..> validators
  verifyView --> panelSession
  verifyView --> session
  verifyView --> router
  resetView --> panelSession
  resetView --> session
  resetView --> router
  session --> panelSession
  session --> returnRoute
  session --> router
  session --> external
  session --> toast
  session ..> errorUtil
  session ..> profileModel
  returnRoute ..> returnUtil
  panelSession ..> authModels
  panelSession ..> env
  panelSession --> external
  catalog --> session
  catalog --> recovery
  authView ..> authLimits
  registerForm ..> authLimits
  resetView ..> authLimits
```

## Secuencia: entrar, iniciar sesión, registrarse y recuperar contraseña

```mermaid
sequenceDiagram
  participant User as Usuario
  participant Entry as App / SessionBar / ShopView / CategoriesView
  participant S as Session
  participant RR as AuthReturnRoute
  participant R as Router
  participant AV as AuthView
  participant PS as PanelSession
  participant API as apiBaseUrl/panel/identity
  participant UI as ToastService / vistas

  User->>Entry: clic «Iniciar sesión»
  Entry->>S: openAuthentication()
  S->>RR: remember(router.url)
  S->>R: navigateByUrl('/auth')
  R-->>AV: activa /auth
  alt sesión ya activa
    AV->>S: authenticated() === true
    AV->>R: navigateByUrl(AuthReturnRoute.current(), replaceUrl)
    Note over AV: no se muestran formularios
  else sin sesión
    AV->>AV: pestaña «Iniciar sesión» activa
    User->>AV: selecciona pestaña o «Cancelar»
    alt Cancelar
      AV->>R: navigateByUrl(AuthReturnRoute.current())
    else Google
      AV->>S: enterWithGoogle()
      S->>PS: enterWithGoogle(AuthReturnRoute.current())
      PS->>API: GET /login/google?return_to=<rutaSegura> (navegación completa)
      Note over PS,API: OAuth y cookie fes_session los resuelve el backend
    else Iniciar sesión manual
      User->>AV: email + contraseña
      AV->>AV: validación local (email y obligatorios)
      AV->>PS: login({ email, password }) // sin return_to
      PS->>API: POST /login (withCredentials)
      alt 2xx
        API-->>PS: sesión abierta (Set-Cookie fes_session propagada)
        PS-->>AV: éxito
        AV->>S: refresh()
        S->>PS: getSession()
        PS->>API: GET /session (withCredentials)
        API-->>PS: { authenticated: true, id, email, name }
        PS-->>S: SessionProfile
        S-->>AV: estado autenticado
        AV->>R: navigateByUrl(AuthReturnRoute.current())
      else 401 INVALID_CREDENTIALS
        API-->>PS: { error: 'INVALID_CREDENTIALS', ... }
        PS-->>AV: error
        AV->>UI: mensaje en español; conserva email
      else 403 EMAIL_NOT_VERIFIED
        API-->>PS: { error: 'EMAIL_NOT_VERIFIED', ... }
        PS-->>AV: error
        AV->>UI: bloqueo + oferta de reenvío
        User->>AV: reenviar verificación
        AV->>PS: resendVerification({ email, return_to: AuthReturnRoute.current() })
        PS->>API: POST /verify-email/resend (JSON + return_to)
        API-->>PS: 2xx / error
        PS-->>AV: resultado
        AV->>UI: confirmación o error en español
      else 503 u otro error
        API-->>PS: { error: 'servicio_no_disponible', ... } / error
        PS-->>AV: error
        AV->>UI: error general; conserva email
      end
    else Crear cuenta
      User->>AV: email, contraseña, repetir, nombre, apellido, teléfono opcional
      AV->>AV: validación local (mín. 8, coincidencia, máx. 30)
      AV->>PS: register({ name, surname, email, password, phone?, return_to })
      PS->>API: POST /register (JSON + return_to, sin confirmación)
      alt 2xx
        API-->>PS: cuenta creada (sin Set-Cookie de sesión)
        PS-->>AV: éxito
        AV->>UI: sesión cerrada + mensaje de verificación + oferta de reenvío
      else 409 EMAIL_ALREADY_EXISTS
        API-->>PS: { error: 'EMAIL_ALREADY_EXISTS', ... }
        PS-->>AV: conflicto
        AV->>UI: aviso + accesos a Iniciar sesión y Recuperar contraseña
      else 503 u otro error
        API-->>PS: error
        PS-->>AV: error
        AV->>UI: error en español; conserva datos
      end
    else Recuperar contraseña
      User->>AV: email
      AV->>AV: validación local de email
      AV->>PS: requestPasswordRecovery({ email, return_to })
      PS->>API: POST /password/forgot (JSON + return_to)
      alt 202 correo existente
        API-->>PS: 202
        PS-->>AV: éxito
        AV->>UI: «Se enviaron las instrucciones para restablecer la contraseña.»
      else 404 correo inexistente
        API-->>PS: 404
        PS-->>AV: error 404
        AV->>UI: «No existe una cuenta con ese correo.»; conserva email
      else 503 u otro error
        API-->>PS: error
        PS-->>AV: error
        AV->>UI: error general; conserva email
      end
    end
  end
```

## Secuencia: verificar email y restablecer contraseña desde el enlace del correo

```mermaid
sequenceDiagram
  participant User as Usuario
  participant V as VerifyEmailView / ResetPasswordView
  participant R as Router / ActivatedRoute
  participant S as Session
  participant PS as PanelSession
  participant API as apiBaseUrl/panel/identity

  Note over User,API: Enlace de verificación: /auth/verify-email?token=...
  User->>R: abre /auth/verify-email?token=...
  R->>V: activa VerifyEmailView con query token
  alt token ausente
    V->>V: muestra enlace inválido sin llamar a la API
    V->>R: ofrece ir a /auth para solicitar reenvío
  else token presente
    V->>PS: verifyEmail(token)
    PS->>API: POST /verify-email { token } (withCredentials)
    alt 2xx
      API-->>PS: sesión abierta (Set-Cookie) + { return_to? }
      PS-->>V: VerifyEmailResponse
      V->>S: refresh()
      S->>PS: getSession()
      PS->>API: GET /session (withCredentials)
      API-->>PS: SessionProfile autenticado
      PS-->>S: perfil
      S-->>V: estado actualizado
      V->>R: navigateByUrl(resolveReturnPath(return_to, '/'))
    else INVALID_TOKEN
      API-->>PS: { error: 'INVALID_TOKEN', ... }
      PS-->>V: error
      V->>V: mensaje de enlace inválido; no abre sesión
    else EXPIRED_TOKEN
      API-->>PS: { error: 'EXPIRED_TOKEN', ... }
      PS-->>V: error
      V->>V: mensaje de enlace expirado; no abre sesión
      V->>R: ofrece ir a /auth para solicitar reenvío
    else otro error
      API-->>PS: error
      PS-->>V: error
      V->>V: error general en español; no abre sesión
    end
  end

  Note over User,API: Enlace de restablecimiento: /auth/reset-password?token=...
  User->>R: abre /auth/reset-password?token=...
  R->>V: activa ResetPasswordView con query token
  alt token ausente
    V->>V: muestra enlace inválido sin llamar a la API
    V->>R: ofrece solicitar nueva recuperación en /auth
  else token presente
    User->>V: contraseña nueva + repetir contraseña
    V->>V: validación local (mín. 8 y coincidencia)
    V->>PS: resetPassword({ token, password })
    PS->>API: POST /password/reset { token, password } (withCredentials)
    alt 2xx
      API-->>PS: sesión abierta (Set-Cookie) + { return_to? }
      PS-->>V: ResetPasswordResponse
      V->>S: refresh()
      S->>PS: getSession()
      PS->>API: GET /session (withCredentials)
      API-->>PS: SessionProfile autenticado
      PS-->>S: perfil
      S-->>V: estado actualizado
      V->>R: navigateByUrl(resolveReturnPath(return_to, '/'))
    else INVALID_TOKEN
      API-->>PS: { error: 'INVALID_TOKEN', ... }
      PS-->>V: error
      V->>V: mensaje de enlace inválido; no abre sesión
    else EXPIRED_TOKEN
      API-->>PS: { error: 'EXPIRED_TOKEN', ... }
      PS-->>V: error
      V->>V: mensaje de enlace expirado; no abre sesión
      V->>R: ofrece volver a solicitar recuperación en /auth (modo recuperación)
    else otro error
      API-->>PS: error
      PS-->>V: error
      V->>V: error general en español; no abre sesión
    end
  end
```

## Secuencia: 401 con operación pendiente y retorno de Google

```mermaid
sequenceDiagram
  participant User as Usuario
  participant C as Catalog / CategoriesStore
  participant Rec as CatalogRecovery / CategoryRecovery
  participant S as Session
  participant RR as AuthReturnRoute
  participant R as Router
  participant AV as AuthView
  participant PS as PanelSession
  participant API as apiBaseUrl/panel/identity

  User->>C: ejecuta operación con sesión
  C->>API: solicitud con sesión vencida (vía panel-api)
  API-->>C: 401
  C->>Rec: remember(operación)
  C->>S: openAuthentication()
  S->>RR: remember(router.url)
  S->>R: navigateByUrl('/auth')
  User->>AV: completa inicio de sesión
  AV->>PS: login({ email, password })
  PS->>API: POST /login (withCredentials)
  API-->>PS: 2xx + Set-Cookie fes_session
  AV->>S: refresh()
  S->>PS: getSession()
  PS->>API: GET /session
  API-->>PS: { authenticated: true, ... }
  S-->>AV: authenticated = true
  AV->>R: navigateByUrl(AuthReturnRoute.current())
  C->>Rec: effect detecta sesión autenticada y reanuda pendiente
  C->>API: reintenta operación pendiente
  API-->>C: resultado
  Rec->>Rec: clear()

  Note over User,API: Google: desde /auth, AuthView → Session.enterWithGoogle() → PanelSession.enterWithGoogle(AuthReturnRoute.current()) → ExternalNavigation navega a GET /panel/identity/login/google?return_to=<rutaSegura>. Al volver, el arranque del panel ejecuta Session.hydrate() y, si existe login_error=1, Session muestra el aviso y limpia el query param.
```

## Contrato HTTP consumido (solo `{apiBaseUrl}/panel/identity/*`)

| Operación | Método y path | Cuerpo / parámetros | Respuesta esperada |
|-----------|---------------|---------------------|--------------------|
| Iniciar sesión | `POST /panel/identity/login` | JSON `{ "email": string, "password": string }`; sin `return_to` | `2xx` con cookie `fes_session`; `401` `INVALID_CREDENTIALS`; `403` `EMAIL_NOT_VERIFIED`; `503`/error |
| Registro | `POST /panel/identity/register` | JSON `{ "name": string, "surname": string, "email": string, "password": string, "phone"?: string, "return_to": string }` | `2xx` cuenta creada sin sesión y `{ "return_to"?: string }`; `409` `EMAIL_ALREADY_EXISTS`; `4xx`; `503` |
| Reenviar verificación | `POST /panel/identity/verify-email/resend` | JSON `{ "email": string, "return_to": string }` | `2xx` solicitud aceptada; `503`/error |
| Recuperar contraseña | `POST /panel/identity/password/forgot` | JSON `{ "email": string, "return_to": string }` | `202` correo existente; `404` correo inexistente; `503`/error |
| Verificar email | `POST /panel/identity/verify-email` | JSON `{ "token": string }` | `2xx` cookie `fes_session` + `{ "return_to"?: string }`; `INVALID_TOKEN`; `EXPIRED_TOKEN`; error |
| Restablecer contraseña | `POST /panel/identity/password/reset` | JSON `{ "token": string, "password": string }`; sin confirmación ni `return_to` | `2xx` cookie `fes_session` + `{ "return_to"?: string }`; `INVALID_TOKEN`; `EXPIRED_TOKEN`; error |
| Iniciar con Google | `GET /panel/identity/login/google?return_to=<rutaRelativaSegura>` | Navegación completa del navegador | Redirección OAuth de `fes-panel-api`/`fes-account-api`; vuelve con cookie `fes_session` o `login_error=1` |
| Consultar sesión | `GET /panel/identity/session` | `withCredentials` | `{ "authenticated": boolean, "id"?: string, "email"?: string, "name"?: string }` |
| Cerrar sesión | `DELETE /panel/identity/session` | `withCredentials` | Respuesta de `fes-panel-api`; el panel pasa a anónimo y recarga la ruta actual |

**Errores:** cuerpo `{ "error"?: string, "message"?: string }`; códigos traducidos en `core/utils/auth-error.ts`: `EMAIL_ALREADY_EXISTS`, `EMAIL_NOT_VERIFIED`, `INVALID_CREDENTIALS`, `INVALID_TOKEN`, `EXPIRED_TOKEN`, `404` de recuperación, `503`/general. **Prohibido:** llamar a `fes-account-api` o `fes-notifications-api`, guardar cuentas/contraseñas/tokens en el navegador, generar correos o validar tokens en el panel.
