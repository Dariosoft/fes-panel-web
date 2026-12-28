# Plan 009 — Autenticación manual de la cuenta del panel

## Objetivo técnico

Implementar en `panel-web` (Angular 21, SPA standalone, TypeScript estricto) la pantalla de autenticación del panel y las pantallas web de verificación de email y restablecimiento de contraseña descritas en `specs/009-panel-account-authentication/spec.md`. El trabajo reemplaza el acceso directo a Google por una pantalla con pestañas «Iniciar sesión» y «Crear cuenta», registro manual, login con email y contraseña, acceso con Google, recuperación de contraseña y reenvío de verificación. El panel conserva la ruta actual localmente para volver, valida en la interfaz contraseña mínima de 8 caracteres con confirmación y teléfono opcional de máximo 30 caracteres, distingue la recuperación 202 de correo existente del 404 de correo no registrado y delega en `fes-panel-api`/`fes-account-api` la validación final, cuentas, tokens, sesiones y envío asíncrono de correos.

**Skills y reglas aplicadas:** `AGENTS.md` (Angular 21 standalone, TypeScript estricto, textos de interfaz en español, presentación/HTTP/estado separados, sin llamadas directas a APIs Java, sin credenciales en el bundle), `/admin-ui-arquitecture` (vistas routeadas bajo `views/`, servicios en `core/services/`, componentes reutilizables en `core/components/` si son neutros, CSS por componente con una declaración por línea, excepción full-screen documentada para las pantallas públicas de autenticación), `/angular-developer` (signals, formularios reactivos, `HttpClient` como Observables, navegación con `Router`, pruebas Vitest/TestBed), `/ui-ux-pro-max` (etiquetas visibles, foco visible, objetivos táctiles ≥ 44 px, responsive desde 320 px, errores accesibles) y `/clean-code-guard` (funciones pequeñas, nombres con intención, sin duplicar reglas de validación ni mensajes).

**Dependencias:** no se agregan librerías nuevas. Se reutilizan `@angular/forms`, `@angular/router`, `@angular/core/rxjs-interop`, `rxjs`, `lucide-angular`, `ExternalNavigation`, `ToastService`, `PageLayout` (en vistas operativas existentes), `CatalogRecovery`, `CategoryRecovery` y el patrón actual de pruebas con `HttpTestingController`.

**Frontera:** todo el flujo de identidad consume únicamente `{environment.apiBaseUrl}/panel/identity/*` mediante `PanelSession`. No se llama a `fes-account-api` ni a `fes-notifications-api`, no se implementan tokens ni envío de correos y no se guardan cuentas, contraseñas ni tokens en `localStorage`, `sessionStorage` ni cookies propias.

## Historias cubiertas

- H1 → pantalla de autenticación con pestañas «Iniciar sesión» y «Crear cuenta», retorno local y cancelación (RF-1 … RF-9).
- H2 → inicio de sesión manual con email y contraseña, sin `return_to`, actualización de sesión y retorno (RF-12 … RF-20, RF-26, RF-27).
- H3 → registro manual con email, contraseña, confirmación, nombre, apellido y teléfono opcional (RF-28 … RF-36, RF-38, RF-39, RF-43, RF-44).
- H4 → email no verificado, reenvío de verificación y confirmación (RF-21 … RF-25, RF-40).
- H5 → acceso con Google con `return_to` en la URL (RF-10, RF-11).
- H6 → recuperación de contraseña con 202/404 explícitos y cuenta creada con Google (RF-45 … RF-55).
- H7 → verificación de email y restablecimiento con token, sesión y retorno (RF-56 … RF-83).
- H8 → ruta de retorno conservada y cancelación (RF-6 … RF-9, RF-19, RF-99, RF-100).
- H9 → mensajes en español, validaciones locales y errores traducidos (RF-14, RF-20, RF-21, RF-25, RF-27, RF-31, RF-32, RF-34, RF-35, RF-41, RF-44, RF-48, RF-51 … RF-54, RF-62, RF-64, RF-65, RF-67, RF-70, RF-72, RF-73, RF-79, RF-80, RF-83, RF-92, RF-93).
- Funcionalidad existente → hidratación, logout, 401 con reintento y resto del panel (RF-2, RF-97 … RF-101).

## Estado actual del proyecto (as-built relevante)

- **Rutas y shell:** `src/app/app.routes.ts` registra `''` (Home), `catalog`, `catalog/new`, `catalog/:id/edit`, `shop`, `categories` y el wildcard a `''`. `App` (`app.ts` / `app.html`) contiene el shell Admin UI persistente (aside, menú móvil, `SessionBar`, `ToastOutlet`) alrededor de `<router-outlet />`; no hay rutas públicas ni layout full-screen.
- **Sesión:** `core/services/session/session.ts` (`Session`) mantiene `status`, `profile`, `authenticated`, `whenHydrated`, `hydrate()`, `enterWithGoogle()`, `logout()` y `applyLoginErrorFromUrl()`. `core/services/session/panel-session.ts` (`PanelSession`) concentra `GET/DELETE /panel/identity/session` y `enterWithGoogle(returnTo?)` con `withCredentials` y `ExternalNavigation`. `enterWithGoogle()` usa hoy la ruta actual del router.
- **Entradas actuales a Google:** botón del header móvil y `SessionBar` en `app.html`, botón en `views/shop/shop.html` y botón en `views/categories/categories.html`. Todos llaman a `session.enterWithGoogle()`.
- **Manejo de 401:** `core/services/catalog/catalog.ts` (`Catalog.fail`) y `core/services/categories/categories-store.ts` (`CategoriesStore.fail`) recuerdan la operación en `sessionStorage` mediante `CatalogRecovery`/`CategoryRecovery` y llaman a `session.enterWithGoogle()`. Al autenticarse, los efectos de `Catalog` y `CategoriesStore` reanudan la operación pendiente.
- **Utilidades:** `core/utils/backend-error-message.ts` lee `error.error.message` de `HttpErrorResponse`; no hay aún mapeo de códigos de identidad ni resolución de rutas de retorno.
- **Estilos y layout:** `src/styles.css` contiene tokens y base Tailwind v4; las vistas usan Tailwind en templates y CSS propio por componente cuando hace falta. No existen estilos de autenticación.
- **Pruebas:** Vitest con `TestBed`, `provideHttpClientTesting`/`HttpTestingController`, `provideRouter`, `RouterTestingHarness` y `vi.fn`. `npm test` ejecuta unitarios, lint y build; `npm run verify` agrega cobertura con umbral del 80 % de líneas.

### Contrato cross-repo relevante

- `fes-panel-api` (spec 008) expone el proxy `POST /panel/identity/register`, `/login`, `/verify-email`, `/verify-email/resend`, `/password/forgot`, `/password/reset`; reenvía cuerpo, estado y `Set-Cookie` de `fes_session` de `fes-account-api`; compone `return_to` absoluto a partir de la ruta relativa segura del panel y responde 503 con `{"error":"servicio_no_disponible","message":"..."}` si el servicio de cuentas no está disponible. Conserva `GET /panel/identity/login/google`, `GET /panel/identity/session` y `DELETE /panel/identity/session`.
- `fes-account-api` (spec 008) es dueño de cuentas, contraseña (8 a 128 caracteres, sin complejidad), teléfono opcional (máximo 30, dígitos/espacios/`+`/`-`/paréntesis), tokens de 15 minutos de un solo uso, `return_to` devuelto en verificación/restablecimiento, envío asíncrono de correos con RabbitMQ + outbox y errores `EMAIL_ALREADY_EXISTS`, `EMAIL_NOT_VERIFIED`, `INVALID_CREDENTIALS`, `INVALID_TOKEN`, `EXPIRED_TOKEN`, además de 404 explícito en recuperación de correo inexistente y 202 en correo existente.
- Este plan **no** modifica `fes-panel-api`, `fes-account-api`, `fes-notifications-api` ni `fes-infra`; el contrato queda aislado en `PanelSession` y los DTOs de `core/models/auth.ts`.

## Decisiones de arquitectura

### 1. Rutas de autenticación y excepción full-screen

- **Decisión:** registrar en `src/app/app.routes.ts` tres rutas lazy antes del wildcard:
  - `/auth` → `AuthView` (`views/auth/auth.ts`), título «Iniciar sesión | Friendly E-Shop».
  - `/auth/verify-email` → `VerifyEmailView` (`views/auth/verify-email.ts`), título «Verificar email | Friendly E-Shop».
  - `/auth/reset-password` → `ResetPasswordView` (`views/auth/reset-password.ts`), título «Restablecer contraseña | Friendly E-Shop».
  Las tres rutas declaran `data: { fullScreen: true }`. `App` calcula una señal `fullScreen` a partir de la URL/eventos del `Router` y renderiza solo `<router-outlet />` (más `ToastOutlet`) cuando está en `/auth`, `/auth/verify-email` o `/auth/reset-password`; en el resto conserva el shell Admin UI actual. El layout full-screen es la excepción explícita permitida por `/admin-ui-arquitecture` para flujos públicos de autenticación.
- **Motivo:** las pantallas de autenticación no deben quedar dentro del aside del panel; ocultar el shell desde `App` evita duplicar sidebar y mantiene un único punto de composición. La sesión y el resto de rutas operativas no cambian de estructura.
- **Cubre:** RF-1, RF-3, RF-56, RF-68.

### 2. Ruta de retorno local y reglas de `return_to`

- **Decisión:** crear `core/services/auth/auth-return-route.ts` (`AuthReturnRoute`, `providedIn: 'root'`) con una señal en memoria para conservar la última ruta relativa segura del panel. `remember(url)` valida con una utilidad pura y guarda solo rutas relativas seguras; `current()` devuelve la ruta conservada o `/` si no existe. No se persiste en `localStorage`, `sessionStorage` ni cookies. Crear también `core/utils/return-to.ts` con:
  - `safePanelPath(value: string | null | undefined): string | null`: acepta solo rutas que empiecen con `/` y no con `//`, sin esquema ni host externo; conserva ruta, query y fragmento internos.
  - `resolveReturnPath(value: string | null | undefined, fallback = '/'): string`: acepta una ruta relativa segura; si recibe una URL absoluta del mismo origen del panel, la convierte a `pathname + search + hash`; cualquier otro valor usa `fallback` (la raíz del panel).
  Reglas por flujo:
  - Entrada a la pantalla de autenticación desde una ruta del panel o por 401: `AuthReturnRoute.remember(router.url)` antes de navegar a `/auth`.
  - Cancelar, login exitoso y pantalla de autenticación con sesión activa: navegar a `AuthReturnRoute.current()`.
  - `POST /panel/identity/login`: cuerpo `{ email, password }`, sin `return_to`.
  - `POST /panel/identity/register`, `/verify-email/resend` y `/password/forgot`: cuerpo con `return_to: AuthReturnRoute.current()` como ruta relativa segura.
  - Google: `PanelSession.enterWithGoogle(returnTo)` arma `GET {apiBaseUrl}/panel/identity/login/google?return_to=<encodeURIComponent(rutaSegura)>`, usando siempre `AuthReturnRoute.current()` (por defecto `/`).
  - Verificación y restablecimiento: usan `resolveReturnPath(response.return_to, '/')`; si la respuesta no trae `return_to`, van a la raíz del panel. No envían `return_to` en sus cuerpos.
- **Motivo:** la decisión confirmada separa la ruta conservada localmente del `return_to` que acepta el backend; evita enviar la ruta actual de `/auth` a Google y evita rutas abiertas o redirecciones externas. `fes-panel-api` sigue siendo la autoridad que convierte la ruta relativa en URL absoluta.
- **Cubre:** RF-6, RF-7, RF-8, RF-9, RF-11, RF-15, RF-16, RF-19, RF-23, RF-36, RF-40, RF-49, RF-60, RF-61, RF-77, RF-78, RF-95.

### 3. Cliente HTTP `PanelSession` y contratos tipados

- **Decisión:** extender `core/services/session/panel-session.ts` (`PanelSession`) como único cliente HTTP de la frontera `/panel/identity/*` y crear los DTOs en `core/models/auth.ts`:
  ```ts
  interface LoginRequest { email: string; password: string; }
  interface RegisterRequest {
    name: string;
    surname: string;
    email: string;
    password: string;
    phone?: string;
    return_to: string;
  }
  interface ResendVerificationRequest { email: string; return_to: string; }
  interface PasswordRecoveryRequest { email: string; return_to: string; }
  interface VerifyEmailResponse { return_to?: string; }
  interface ResetPasswordRequest { token: string; password: string; }
  interface ResetPasswordResponse { return_to?: string; }
  ```
  Métodos nuevos, todos con `withCredentials: true` y JSON:
  - `login(input: LoginRequest): Observable<void>` → `POST /panel/identity/login` (sin `return_to`).
  - `register(input: RegisterRequest): Observable<VerifyEmailResponse>` → `POST /panel/identity/register`.
  - `resendVerification(input: ResendVerificationRequest): Observable<void>` → `POST /panel/identity/verify-email/resend`.
  - `requestPasswordRecovery(input: PasswordRecoveryRequest): Observable<void>` → `POST /panel/identity/password/forgot` (202 éxito; 404 error explícito).
  - `verifyEmail(token: string): Observable<VerifyEmailResponse>` → `POST /panel/identity/verify-email` con `{ token }`.
  - `resetPassword(input: ResetPasswordRequest): Observable<ResetPasswordResponse>` → `POST /panel/identity/password/reset` con `{ token, password }`.
  Se conservan `getSession()`, `logout()` y `enterWithGoogle(returnTo: string)`; este último siempre incluye `?return_to=` con la ruta relativa segura codificada. No se crea un segundo cliente HTTP para identidad ni se exponen paths en componentes.
- **Motivo:** concentrar en un servicio todas las URL, credenciales y DTOs respeta `AGENTS.md` y `/admin-ui-arquitecture`; evita duplicar construcción de URLs y permite probar cada contrato con `HttpTestingController`.
- **Cubre:** RF-11, RF-15, RF-16, RF-23, RF-36, RF-49, RF-57, RF-74, RF-84, RF-85, RF-86, RF-91, RF-95, RF-96.

### 4. Estado de sesión, autenticación activa y refresco

- **Decisión:** ampliar `core/services/session/session.ts` (`Session`) sin romper `hydrate()`, `whenHydrated`, `logout()` ni `applyLoginErrorFromUrl()`:
  - `openAuthentication(): void`: llama `AuthReturnRoute.remember(router.url)`, asegura que la ruta recordada sea una ruta relativa segura y navega a `/auth` con `Router`. Reemplaza el uso de `enterWithGoogle()` en los controles de entrada del panel.
  - `enterWithGoogle(): void`: delega en `PanelSession.enterWithGoogle(AuthReturnRoute.current())`, de modo que el botón Google de la pantalla de autenticación conserve la ruta original y no `/auth`.
  - `refresh(): Observable<SessionProfile>` o método equivalente que ejecuta `GET /panel/identity/session` con credenciales y actualiza `status`/`profile` con la misma lógica de `hydrate()` (sin duplicar la decisión de sesión); las vistas lo usan tras login, verificación o restablecimiento exitosos para reflejar la cookie `fes_session` antes de navegar.
  - `AuthView` verifica `session.authenticated()` al iniciar; si es verdadero, navega con `replaceUrl: true` a `AuthReturnRoute.current()` y no renderiza formularios.
  - `applyLoginErrorFromUrl()` se conserva para el retorno de Google con `login_error=1`; el aviso en español y la limpieza del query param siguen funcionando.
- **Motivo:** `Session` sigue siendo la única fuente de verdad del estado autenticado; el formulario de autenticación no guarda sesión ni duplica reglas de hidratación. El refresco explícito evita recargar la SPA y mantiene la navegación interna con `Router`.
- **Cubre:** RF-2, RF-6, RF-7, RF-8, RF-9, RF-11, RF-18, RF-19, RF-59, RF-76, RF-91, RF-97, RF-98, RF-99, RF-100, RF-101.

### 5. Validaciones, errores y mensajes en español

- **Decisión:** crear:
  - `core/constants/auth-limits.ts` con `PASSWORD_MIN_LENGTH = 8` y `PHONE_MAX_LENGTH = 30`; no se valida localmente la longitud máxima de 128 ni requisitos de complejidad (los decide `fes-account-api`).
  - `core/utils/auth-error.ts` con funciones para detectar códigos de error (`error` del cuerpo JSON) y estados HTTP, y traducirlos a mensajes en español:
    - `EMAIL_ALREADY_EXISTS` → «Ya existe una cuenta con ese correo. Podés iniciar sesión o recuperar tu contraseña.»
    - `EMAIL_NOT_VERIFIED` → «Tu cuenta todavía no tiene el correo verificado. Verificá tu correo para poder iniciar sesión.»
    - `INVALID_CREDENTIALS` → «El correo o la contraseña son incorrectos.»
    - `INVALID_TOKEN` → «El enlace no es válido.»
    - `EXPIRED_TOKEN` → «El enlace expiró. Solicitá uno nuevo.»
    - 404 en recuperación → «No existe una cuenta con ese correo.»
    - 503/general → mensaje general en español, reutilizando `resolveBackendErrorMessage` para el `message` del backend cuando exista.
  - Validadores de formulario en `views/auth/auth-form.validators.ts` (o utilidad pura equivalente) para email, contraseña mínima 8, confirmación coincidente y teléfono máximo 30; los mensajes de validación se muestran en español y bloquean el envío hasta corregirse.
  Reglas de formularios:
  - Login: email y contraseña obligatorios; email con formato válido; contraseña no exige mínimo 8 en login.
  - Registro: email, contraseña, repetir contraseña, nombre y apellido obligatorios; contraseña ≥ 8; repetir contraseña igual a contraseña; teléfono opcional de máximo 30 caracteres (se admiten dígitos, espacios, `+`, `-` y paréntesis; el panel solo valida longitud máxima y omite `phone` si está vacío); `return_to` relativo seguro en el cuerpo; no se envía el campo de confirmación.
  - Recuperación: email obligatorio y con formato válido; cuerpo `{ email, return_to }`.
  - Restablecimiento: contraseña nueva y repetir contraseña obligatorios; contraseña ≥ 8; confirmación coincidente; cuerpo `{ token, password }`; no se envía confirmación ni `return_to`.
  - Todos los envíos deshabilitan el botón y bloquean envíos duplicados mientras están en curso; los errores conservan los datos ingresados según RF-26, RF-43 y RF-54.
- **Motivo:** las reglas locales son de experiencia y no pretenden duplicar al backend; centralizar constantes, validadores y traducción evita divergencias entre login, registro, recuperación, verificación y restablecimiento.
- **Cubre:** RF-12, RF-13, RF-14, RF-17, RF-20, RF-21, RF-22, RF-23, RF-25, RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-37, RF-41, RF-42, RF-43, RF-44, RF-48, RF-49, RF-50, RF-51, RF-52, RF-53, RF-54, RF-71, RF-72, RF-73, RF-74, RF-75, RF-82, RF-90, RF-92, RF-93, RF-96.

### 6. Pantalla de autenticación y subcomponentes

- **Decisión:** organizar la pantalla y sus piezas bajo `views/auth/`:
  - `views/auth/auth.ts` / `auth.html` / `auth.css` / `auth.spec.ts`: componente routeado `/auth`; provee estado local de pestaña activa (`'login' | 'register'`), modo de recuperación (`'login' | 'recovery'`), señales de envío/errores/confirmaciones, redirección por sesión activa, cancelación, botón Google y coordinación de `PanelSession`/`Session`/`AuthReturnRoute`/`ToastService`. Puede aceptar un estado interno o query param `mode=recovery` para abrir directamente el formulario de recuperación desde la acción de restablecimiento vencido.
  - `views/auth/components/login-form/`: campos email y contraseña, validación, estado de carga, errores, acción «Recuperar contraseña» y acción de reenvío de verificación cuando corresponda `EMAIL_NOT_VERIFIED`.
  - `views/auth/components/register-form/`: campos email, contraseña, repetir contraseña, nombre, apellido y teléfono opcional; validaciones; mensaje de éxito con reenvío; aviso de `EMAIL_ALREADY_EXISTS` con acciones para pasar a Iniciar sesión o Recuperar contraseña.
  - `views/auth/components/recovery-form/`: campo email; confirmación 202; mensaje explícito 404 conservando email; acción para volver a Iniciar sesión.
  - `views/auth/components/resend-verification/`: se usa tras `EMAIL_NOT_VERIFIED` y tras registro exitoso; muestra confirmación o error en español y bloquea envíos duplicados.
  Los formularios usan `ReactiveFormsModule`, etiquetas visibles asociadas, `aria-describedby` para ayudas, mensajes con `role="alert"`/`aria-live` y foco visible con `focus-visible:inset-ring-2 focus-visible:inset-ring-ring`; las pestañas se implementan con `role="tablist"`, `role="tab"`, `aria-selected`, `role="tabpanel"` y navegación por teclado (flechas/Home/End o botones operables por teclado). Todo el CSS nuevo vive en los componentes o `views/auth/auth.css`, con una declaración por línea y media queries en líneas propias.
- **Motivo:** dividir los formularios mantiene cada componente pequeño y testeable, conserva el patrón de vistas del repo y permite reutilizar la acción de reenvío sin duplicar la llamada HTTP.
- **Cubre:** RF-1, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25, RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-37, RF-38, RF-39, RF-40, RF-41, RF-42, RF-43, RF-44, RF-45, RF-46, RF-47, RF-48, RF-49, RF-50, RF-51, RF-52, RF-53, RF-54, RF-55, RF-94.

### 7. Pantallas de verificación de email y restablecimiento de contraseña

- **Decisión:** crear:
  - `views/auth/verify-email.ts` / `.html` / `.spec.ts`: componente routeado `/auth/verify-email`. Lee `token` desde `ActivatedRoute`/query param. Si falta token, muestra enlace inválido sin llamar a la API y ofrece ir a la pantalla de autenticación; si existe, ejecuta automáticamente `PanelSession.verifyEmail(token)` al iniciar. Muestra estado de carga; en éxito llama a `Session.refresh()` y navega con `Router` a `resolveReturnPath(response.return_to, '/')`; en `INVALID_TOKEN` o `EXPIRED_TOKEN` traduce el mensaje, no abre sesión y, en token expirado o ausente, ofrece ir a `/auth` para solicitar reenvío; otros errores muestran error general en español.
  - `views/auth/reset-password.ts` / `.html` / `.spec.ts`: componente routeado `/auth/reset-password`. Lee `token`; si falta, muestra enlace inválido y ofrece solicitar nueva recuperación; si existe, muestra formulario de contraseña nueva y repetir contraseña con validación mínima 8 y coincidencia. Al enviar, llama `PanelSession.resetPassword({ token, password })`; en éxito llama `Session.refresh()` y navega a `resolveReturnPath(response.return_to, '/')`; en `INVALID_TOKEN`/`EXPIRED_TOKEN` traduce el mensaje, no abre sesión y en `EXPIRED_TOKEN` ofrece volver a solicitar recuperación (navegando a `/auth` en modo recuperación); otros errores muestran error general.
  Ambas vistas son full-screen, muestran estados de carga/éxito/error accesibles y no envían `return_to` en sus cuerpos. Si `Session.refresh()` falla después de una operación exitosa, la vista muestra un error general reintentable (sin reenviar el token) y conserva el `return_to` resuelto para completar la navegación cuando el refresco funcione.
- **Motivo:** separar las rutas de token de la pantalla de autenticación evita mezclar estados y permite ejecutar la llamada automática de verificación al abrir el enlace; el refresco de sesión mantiene el estado en memoria coherente con la cookie `fes_session`.
- **Cubre:** RF-56, RF-57, RF-58, RF-59, RF-60, RF-61, RF-62, RF-63, RF-64, RF-65, RF-66, RF-67, RF-68, RF-69, RF-70, RF-71, RF-72, RF-73, RF-74, RF-75, RF-76, RF-77, RF-78, RF-79, RF-80, RF-81, RF-82, RF-83, RF-97, RF-98.

### 8. Reemplazo de entradas directas a Google y manejo de 401

- **Decisión:**
  - En `app.html` (botón del header móvil), `core/components/session-bar/` (botón sin sesión), `views/shop/shop.html` y `views/categories/categories.html`, reemplazar el texto «Entrar con Google» por «Iniciar sesión» y la acción `session.enterWithGoogle()` por `session.openAuthentication()`; el icono puede conservarse o usar `LogIn`. Actualizar `SessionBar` si cambia el nombre del output a `openAuthentication` y sus pruebas.
  - En `Catalog.fail()` y `CategoriesStore.fail()`, mantener el recuerdo de la operación pendiente en `CatalogRecovery`/`CategoryRecovery` y sustituir `session.enterWithGoogle()` por `session.openAuthentication()`; así el 401 lleva a `/auth` conservando la ruta actual y, al completarse la autenticación, el efecto existente sobre `session.authenticated()` reanuda la operación pendiente.
  - Conservar `hydrate()` al arranque, `logout()` con `DELETE /panel/identity/session` y recarga actual, y `applyLoginErrorFromUrl()` para el retorno de Google con error.
- **Motivo:** cumple RF-1, RF-99 y RF-100 sin alterar la lógica de recuperación de operaciones ya probada; evita que un 401 siga saltando directo a Google cuando el panel ya tiene pantalla de autenticación.
- **Cubre:** RF-1, RF-2, RF-85, RF-86, RF-91, RF-97, RF-98, RF-99, RF-100, RF-101.

### 9. Presentación, responsive y accesibilidad

- **Decisión:** conservar el lenguaje visual Admin UI (Tailwind v4, tokens de `src/styles.css`, tipografía Fira Sans/Fira Code) y aplicar la excepción full-screen con una tarjeta centrada y fondo del panel, sin sidebar. Los formularios deben ser usables desde 320 px, con columnas que colapsan a una sola, `min-w-0` para evitar desbordes, etiquetas visibles, ayudas asociadas, foco visible con `focus-visible:inset-ring-2 focus-visible:inset-ring-ring`, controles de al menos 44 px, mensajes de estado con `role="status"`/`aria-live` y errores con `role="alert"`. Los estados de carga deshabilitan el envío y muestran texto explícito; las confirmaciones no dependen solo del color. Las pestañas y los formularios se operan con teclado y conservan el orden lógico de foco. No se agregan selectores de vista a `src/styles.css`; los estilos de autenticación viven en `views/auth/auth.css` o en los componentes.
- **Motivo:** cumple los NFR de idioma, accesibilidad y responsive sin rediseñar el resto del panel.
- **Cubre:** RF-3, RF-4, RF-5, RF-7, RF-9, RF-17, RF-37, RF-50, RF-75, NFR de accesibilidad y responsive.

### 10. Pruebas y verificación

- **Decisión:** cubrir con Vitest:
  - `core/utils/return-to.spec.ts`: rutas relativas válidas, `//`, esquema/host externo, URL absoluta del mismo origen, ausencia y fallback `/`.
  - `core/utils/auth-error.spec.ts`: mapeo de códigos `EMAIL_ALREADY_EXISTS`, `EMAIL_NOT_VERIFIED`, `INVALID_CREDENTIALS`, `INVALID_TOKEN`, `EXPIRED_TOKEN`, 404 de recuperación, 503 y error general.
  - `core/constants/auth-limits.spec.ts` si se añade comportamiento; constantes sin lógica pueden omitirse.
  - `core/services/auth/auth-return-route.spec.ts`: recordar ruta, reemplazar ruta, ignorar ruta insegura y fallback `/`.
  - `core/services/session/panel-session.spec.ts`: todos los endpoints nuevos, métodos, paths, cuerpos JSON, `withCredentials`, ausencia de `return_to` en login, presencia de `return_to` en registro/reenvío/recuperación y Google con `return_to` codificado.
  - `core/services/session/session.spec.ts`: `openAuthentication()` recuerda ruta y navega a `/auth`; `enterWithGoogle()` usa la ruta conservada; `refresh()` actualiza estado; se conservan hidratación, logout, error de sesión y `login_error`.
  - `core/services/catalog/catalog.spec.ts` y `core/services/categories/categories-store.spec.ts`: 401 llama a `openAuthentication()` en lugar de Google y la operación pendiente se reanuda al autenticarse.
  - `views/auth/auth.spec.ts`: pestañas, sesión activa redirige sin formularios, cancelar vuelve al retorno, Google, validaciones de login/registro/recuperación, confirmación de contraseña, teléfono máximo 30, envíos duplicados, conservación de datos, 202/404/503, reenvío con email + `return_to`, `EMAIL_ALREADY_EXISTS` con accesos, error general.
  - `views/auth/verify-email.spec.ts`: sin token, carga, llamada automática, éxito con refresco y retorno recibido o raíz, `INVALID_TOKEN`, `EXPIRED_TOKEN`, error general y oferta de ir a autenticación.
  - `views/auth/reset-password.spec.ts`: sin token, validaciones de contraseña/confirmación, envío token + contraseña, éxito con refresco y retorno recibido o raíz, `INVALID_TOKEN`, `EXPIRED_TOKEN`, oferta de nueva recuperación y error general.
  - `views/auth/auth-form.validators.spec.ts`: límites 8/30, coincidencia, email.
  - `views/shop/shop.spec.ts`, `views/categories/categories.spec.ts`, `app.spec.ts`: botones «Iniciar sesión» y acción `openAuthentication`; rutas `/auth*` full-screen y shell oculto.
  - `app.routes.spec.ts` o caso en `app.spec.ts`: `/auth`, `/auth/verify-email` y `/auth/reset-password` abren sus componentes.
- **Verificación:** `npm run verify` (lint, cobertura con umbral ≥ 80 % de líneas y build de producción) y demo manual en móvil (320–375 px) y escritorio con teclado.
- **Cubre:** RF-1 … RF-101 (ver matriz).

## Estructura objetivo

```text
src/app/
  app.routes.ts                              # + /auth, /auth/verify-email, /auth/reset-password (data.fullScreen)
  app.ts / app.html                          # shell Admin UI condicional; botón móvil «Iniciar sesión»
  core/
    constants/
      auth-limits.ts                         # NUEVO: PASSWORD_MIN_LENGTH=8, PHONE_MAX_LENGTH=30
    models/
      auth.ts                                # NUEVO: DTOs de login, registro, reenvío, recuperación, verificación y reset
    services/
      auth/
        auth-return-route.ts / .spec.ts      # NUEVO: ruta de retorno en memoria
      session/
        panel-session.ts / .spec.ts          # + endpoints POST de identidad y enterWithGoogle con return_to
        session.ts / .spec.ts                # + openAuthentication, refresh, enterWithGoogle conservado
      navigation/
        external-navigation.ts               # sin cambios de contrato
    utils/
      return-to.ts / .spec.ts                # NUEVO: safePanelPath y resolveReturnPath
      auth-error.ts / .spec.ts               # NUEVO: códigos/estados de identidad a mensajes en español
    components/
      session-bar/
        session-bar.ts / .html / .spec.ts    # botón «Iniciar sesión» → openAuthentication
  views/
    auth/
      auth.ts / .html / .css / .spec.ts      # NUEVO: pantalla /auth con pestañas, login, registro, recuperación
      verify-email.ts / .html / .spec.ts     # NUEVO: ruta /auth/verify-email
      reset-password.ts / .html / .spec.ts   # NUEVO: ruta /auth/reset-password
      auth-form.validators.ts / .spec.ts     # NUEVO: validadores de formularios
      components/
        login-form/                          # NUEVO: formulario de inicio de sesión
        register-form/                       # NUEVO: formulario de registro
        recovery-form/                       # NUEVO: formulario de recuperación
        resend-verification/                 # NUEVO: reenvío reutilizable
    shop/shop.html / .spec.ts                # botón «Iniciar sesión» → openAuthentication
    categories/categories.html / .spec.ts    # botón «Iniciar sesión» → openAuthentication
  core/services/catalog/catalog.ts / .spec.ts             # 401 → openAuthentication
  core/services/categories/categories-store.ts / .spec.ts # 401 → openAuthentication
```

- No se crean dependencias nuevas ni se modifican los manifiestos de `infra`.
- Los componentes de formulario pueden quedar como subcomponentes presentacionales; si se mantienen dentro de `AuthView`, deben cumplir la misma separación de responsabilidades y tamaño pequeño.

## Contrato con `fes-panel-api` (frontera del panel)

| Operación | Método y path | Cuerpo / parámetros | Respuesta esperada | RF |
|-----------|---------------|---------------------|--------------------|----|
| Iniciar sesión | `POST {apiBaseUrl}/panel/identity/login` | JSON `{ email, password }`; sin `return_to` | `2xx` abre sesión con cookie `fes_session`; `401 INVALID_CREDENTIALS`; `403 EMAIL_NOT_VERIFIED`; `503` u otro error | RF-15, RF-16, RF-18, RF-20, RF-21, RF-27 |
| Registro | `POST {apiBaseUrl}/panel/identity/register` | JSON `{ name, surname, email, password, phone?, return_to }` | `2xx` cuenta creada sin sesión; `409 EMAIL_ALREADY_EXISTS`; `4xx` validación; `503` | RF-36, RF-38, RF-39, RF-40, RF-41, RF-42, RF-44, RF-93 |
| Reenviar verificación | `POST {apiBaseUrl}/panel/identity/verify-email/resend` | JSON `{ email, return_to }` | `2xx` solicitud aceptada; error general/503 | RF-23, RF-24, RF-25, RF-93 |
| Recuperar contraseña | `POST {apiBaseUrl}/panel/identity/password/forgot` | JSON `{ email, return_to }` | `202` correo existente; `404` correo inexistente; `503` u otro error | RF-49, RF-50, RF-51, RF-52, RF-53, RF-93 |
| Verificar email | `POST {apiBaseUrl}/panel/identity/verify-email` | JSON `{ token }` | `2xx` sesión abierta por cookie y `{ return_to? }`; `INVALID_TOKEN`; `EXPIRED_TOKEN`; error general | RF-57, RF-59, RF-60, RF-61, RF-62, RF-64, RF-67 |
| Restablecer contraseña | `POST {apiBaseUrl}/panel/identity/password/reset` | JSON `{ token, password }` | `2xx` sesión abierta por cookie y `{ return_to? }`; `INVALID_TOKEN`; `EXPIRED_TOKEN`; error general/validación | RF-74, RF-76, RF-77, RF-78, RF-79, RF-80, RF-83 |
| Iniciar con Google | `GET {apiBaseUrl}/panel/identity/login/google?return_to=<ruta>` | Navegación completa; `return_to` relativo seguro en query | Redirección OAuth gestionada por `fes-panel-api`/`fes-account-api`; vuelve con cookie `fes_session` o indicador `login_error` | RF-10, RF-11 |
| Consultar sesión | `GET {apiBaseUrl}/panel/identity/session` | `withCredentials` | `{ authenticated, id?, email?, name? }` | RF-18, RF-59, RF-76, RF-97 |
| Cerrar sesión | `DELETE {apiBaseUrl}/panel/identity/session` | `withCredentials` | Respuesta de `fes-panel-api`; recarga actual | RF-98 |

- **Formato de errores:** se lee `error.error` con `{ error?: string; message?: string }`; si existe `message`, se usa como respaldo cuando no hay código traducido. `503` con `{"error":"servicio_no_disponible","message":"..."}` se trata como error general reintentable.
- **Credenciales:** todas las solicitudes usan `withCredentials: true`; la cookie `fes_session` la fija `fes-panel-api` al reenviar `Set-Cookie` de `fes-account-api` y el panel no la manipula.
- **`return_to`:** solo se envía en el cuerpo JSON de registro, reenvío y recuperación, siempre como ruta relativa segura; login manual no lo envía; Google lo envía en la URL; verificación y restablecimiento usan el `return_to` devuelto por `fes-panel-api` (relativo o URL del mismo origen del panel) o la raíz `/`.
- **Prohibido:** llamar a `fes-account-api` o `fes-notifications-api`, fijar hosts en componentes, guardar tokens/cuentas/contraseñas en almacenamiento del navegador, generar correos o validar tokens localmente.

## Flujo de estados y mensajes

| Situación | Estado / condición | UI / mensaje | RF |
|-----------|--------------------|--------------|----|
| Entrar desde ruta del panel | `openAuthentication()` | Recuerda ruta y navega a `/auth`; pestaña «Iniciar sesión» activa | RF-1, RF-3, RF-4, RF-6 |
| `/auth` con sesión activa | `session.authenticated()` | Redirige al retorno conservado o `/` sin formularios | RF-9 |
| Cancelar | Botón «Cancelar» | Vuelve a `AuthReturnRoute.current()` | RF-7, RF-8 |
| Login inválido localmente | Email inválido o campo vacío | Bloquea envío y muestra validación en español | RF-14 |
| Login en curso | `loginPending` | Botón deshabilitado con estado de carga | RF-17 |
| Login exitoso | `2xx` + refresco de sesión | Actualiza sesión y navega a la ruta conservada | RF-18, RF-19 |
| Login `INVALID_CREDENTIALS` | `401` + código | Mensaje en español; conserva email | RF-20, RF-26 |
| Login `EMAIL_NOT_VERIFIED` | `403` + código | Bloquea acceso, informa y ofrece reenviar | RF-21, RF-22 |
| Reenvío exitoso | `2xx` | Confirmación en español | RF-24 |
| Reenvío fallido | Error/503 | Error en español; conserva email | RF-25, RF-93 |
| Registro inválido | Email/obligatorios/contraseña <8/confirmación/teléfono >30 | Bloquea envío con mensaje en español | RF-31, RF-32, RF-34, RF-35 |
| Registro exitoso | `2xx` | Sesión cerrada, mensaje de verificación pendiente y oferta de reenvío | RF-38, RF-39, RF-40 |
| Registro `EMAIL_ALREADY_EXISTS` | `409` | Aviso de cuenta existente y accesos a login/recuperación | RF-41, RF-42 |
| Registro fallido | Error/503 | Conserva datos y muestra error en español | RF-43, RF-44, RF-93 |
| Recuperación `202` | Correo existente | Confirmación de instrucciones enviadas | RF-51 |
| Recuperación `404` | Correo inexistente | «No existe una cuenta con ese correo.»; conserva email | RF-52, RF-54 |
| Recuperación inválida/fallida | Email inválido o error/503 | Bloquea o muestra error en español; conserva email | RF-48, RF-53, RF-54, RF-93 |
| Google | Clic en pantalla `/auth` | Navega a `/panel/identity/login/google?return_to=<ruta conservada>` | RF-10, RF-11 |
| Verificación en curso | Token presente | Estado de carga | RF-58 |
| Verificación exitosa | `2xx` + `return_to` | Refresca sesión y navega al retorno resuelto o `/` | RF-59, RF-60, RF-61 |
| Verificación `INVALID_TOKEN` | Código | Mensaje de enlace inválido; no abre sesión | RF-62, RF-63 |
| Verificación `EXPIRED_TOKEN` | Código | Mensaje de enlace expirado; ofrece ir a autenticación a reenviar | RF-64, RF-66 |
| Verificación sin token | Token ausente | Enlace inválido sin llamada HTTP; ofrece ir a autenticación | RF-65, RF-66 |
| Restablecimiento inválido localmente | Contraseña <8 o confirmación distinta | Bloquea envío con mensaje en español | RF-71, RF-72, RF-73 |
| Restablecimiento exitoso | `2xx` + `return_to` | Refresca sesión y navega al retorno resuelto o `/` | RF-76, RF-77, RF-78 |
| Restablecimiento `INVALID_TOKEN`/`EXPIRED_TOKEN` | Código | Mensaje correspondiente; no abre sesión; expirado ofrece nueva recuperación | RF-79, RF-80, RF-81, RF-82 |
| Restablecimiento fallido | Error/503 | Error en español; no abre sesión | RF-83 |
| Operación con sesión responde 401 | `Catalog`/`CategoriesStore` | Recuerda pendiente y abre `/auth` conservando ruta; al autenticar reintenta | RF-99, RF-100 |

## Correos asíncronos, 503 y sesión

- `fes-account-api` encola los correos con RabbitMQ + outbox; el panel no espera la entrega, no consulta estado de envío y no llama a `fes-notifications-api`. Solo interpreta la confirmación de `fes-panel-api` para mostrar el mensaje correspondiente (RF-88, RF-94).
- Un `503` de registro, reenvío o recuperación se presenta como error general en español y conserva los datos/email del formulario; el usuario puede reintentar (RF-93).
- Después de login, verificación o restablecimiento exitosos se ejecuta `Session.refresh()` con `GET /panel/identity/session` para reflejar la sesión de la cookie `fes_session` antes de navegar (RF-18, RF-59, RF-76, RF-91).
- Se conservan la hidratación de arranque, el cierre de sesión con `DELETE /panel/identity/session` y recarga actual, y el manejo de `login_error` del retorno de Google (RF-97, RF-98, RF-101).

## Pruebas y verificación

Alinear con `AGENTS.md` (`npm test` = unit + lint + build; `npm run verify` = lint + cobertura con umbral + build) y con los criterios de finalización de la spec.

| Archivo / verificación | Casos mínimos | RF |
|------------------------|---------------|----|
| `core/utils/return-to.spec.ts` | relativas seguras, `//`, URL absoluta mismo origen, origen externo, ausencia, fallback `/` | RF-6, RF-8, RF-60, RF-61, RF-77, RF-78, RF-95 |
| `core/utils/auth-error.spec.ts` | códigos traducidos, 404 recuperación, 503/general, `message` de respaldo | RF-20, RF-21, RF-25, RF-27, RF-41, RF-44, RF-52, RF-53, RF-62, RF-64, RF-67, RF-79, RF-80, RF-83, RF-92, RF-93 |
| `core/services/auth/auth-return-route.spec.ts` | recordar, reemplazar, ignorar insegura, fallback `/` | RF-6, RF-7, RF-8, RF-9, RF-19 |
| `core/services/session/panel-session.spec.ts` | métodos, paths, `withCredentials`, cuerpos, login sin `return_to`, registro/reenvío/recuperación con `return_to`, Google con query | RF-11, RF-15, RF-16, RF-23, RF-36, RF-49, RF-57, RF-74, RF-84 … RF-86, RF-91, RF-95, RF-96 |
| `core/services/session/session.spec.ts` | `openAuthentication`, Google con ruta conservada, `refresh`, hidratación, logout, error de sesión, `login_error` | RF-2, RF-6, RF-9, RF-11, RF-18, RF-19, RF-59, RF-76, RF-97 … RF-101 |
| `core/services/catalog/catalog.spec.ts` | 401 recuerda pendiente y llama `openAuthentication`, reanuda al autenticar | RF-99, RF-100 |
| `core/services/categories/categories-store.spec.ts` | 401 recuerda pendiente y llama `openAuthentication`, reanuda al autenticar | RF-99, RF-100 |
| `views/auth/auth-form.validators.spec.ts` | email, contraseña mínima 8, confirmación, teléfono máximo 30 | RF-14, RF-31, RF-32, RF-34, RF-35, RF-48, RF-72, RF-73 |
| `views/auth/auth.spec.ts` | pestañas, sesión activa, cancelar, Google, login, registro, recuperación, reenvío, 202/404, errores, duplicados, conservación de datos | RF-1, RF-3 … RF-55, RF-92, RF-93, RF-95, RF-96 |
| `views/auth/verify-email.spec.ts` | sin token, carga, POST automático, éxito/refresco/retorno, errores, oferta de reenvío | RF-56 … RF-67 |
| `views/auth/reset-password.spec.ts` | sin token, validaciones, POST, éxito/refresco/retorno, errores, nueva recuperación | RF-68 … RF-83 |
| `views/shop/shop.spec.ts`, `views/categories/categories.spec.ts`, `app.spec.ts` | botones «Iniciar sesión», `openAuthentication`, rutas `/auth*` full-screen y shell oculto | RF-1, RF-2, RF-101 |
| `npm run verify` + demo manual | lint, cobertura ≥ 80 %, build; flujos completos en móvil 320–375 px y escritorio con teclado | RF-1 … RF-101 |

**Cobertura:** RF-1 … RF-101 (todos).

## Matriz de cobertura de RF

| RF | Secciones del plan |
|----|--------------------|
| RF-1 | §6, §8, §10 |
| RF-2 | §4, §8, §10 |
| RF-3 | §1, §6, §9 |
| RF-4 | §6, §9 |
| RF-5 | §6, §9 |
| RF-6 | §2, §4, §6 |
| RF-7 | §2, §4, §6, §9 |
| RF-8 | §2, §4, §6 |
| RF-9 | §2, §4, §6, §9 |
| RF-10 | §6, §10 |
| RF-11 | §2, §3, §4, §6, §10 |
| RF-12 | §5, §6 |
| RF-13 | §5, §6 |
| RF-14 | §5, §6 |
| RF-15 | §2, §3, §5, §6 |
| RF-16 | §2, §3, §5, §6 |
| RF-17 | §5, §6, §9 |
| RF-18 | §4, §6, §10 |
| RF-19 | §2, §4, §6 |
| RF-20 | §5, §6 |
| RF-21 | §5, §6 |
| RF-22 | §5, §6 |
| RF-23 | §2, §3, §5, §6 |
| RF-24 | §6 |
| RF-25 | §5, §6 |
| RF-26 | §5, §6 |
| RF-27 | §5, §6 |
| RF-28 | §5, §6 |
| RF-29 | §5, §6 |
| RF-30 | §5, §6 |
| RF-31 | §5, §6 |
| RF-32 | §5, §6 |
| RF-33 | §5, §6 |
| RF-34 | §5, §6 |
| RF-35 | §5, §6 |
| RF-36 | §2, §3, §5, §6 |
| RF-37 | §6, §9 |
| RF-38 | §6 |
| RF-39 | §6 |
| RF-40 | §2, §6 |
| RF-41 | §5, §6 |
| RF-42 | §5, §6 |
| RF-43 | §5, §6 |
| RF-44 | §5, §6 |
| RF-45 | §6 |
| RF-46 | §6 |
| RF-47 | §6 |
| RF-48 | §5, §6 |
| RF-49 | §2, §3, §5, §6 |
| RF-50 | §6, §9 |
| RF-51 | §5, §6 |
| RF-52 | §5, §6 |
| RF-53 | §5, §6 |
| RF-54 | §5, §6 |
| RF-55 | §6 |
| RF-56 | §1, §7 |
| RF-57 | §3, §7 |
| RF-58 | §7 |
| RF-59 | §4, §7, §10 |
| RF-60 | §2, §7 |
| RF-61 | §2, §7 |
| RF-62 | §5, §7 |
| RF-63 | §7 |
| RF-64 | §5, §7 |
| RF-65 | §7 |
| RF-66 | §7 |
| RF-67 | §5, §7 |
| RF-68 | §1, §7 |
| RF-69 | §7 |
| RF-70 | §7 |
| RF-71 | §5, §7 |
| RF-72 | §5, §7 |
| RF-73 | §5, §7 |
| RF-74 | §3, §5, §7 |
| RF-75 | §7, §9 |
| RF-76 | §4, §7, §10 |
| RF-77 | §2, §7 |
| RF-78 | §2, §7 |
| RF-79 | §5, §7 |
| RF-80 | §5, §7 |
| RF-81 | §7 |
| RF-82 | §5, §7 |
| RF-83 | §5, §7 |
| RF-84 | §3 |
| RF-85 | §3, §8 |
| RF-86 | §3, §8 |
| RF-87 | §3, §5, §7 |
| RF-88 | §3, §8, §10 |
| RF-89 | §3 |
| RF-90 | §5 |
| RF-91 | §3, §4, §10 |
| RF-92 | §5 |
| RF-93 | §5, §10 |
| RF-94 | §6, §7, §10 |
| RF-95 | §2, §3, §5 |
| RF-96 | §3, §5 |
| RF-97 | §4, §8, §10 |
| RF-98 | §4, §8, §10 |
| RF-99 | §4, §8, §10 |
| RF-100 | §4, §8, §10 |
| RF-101 | §4, §8, §10 |

**Cobertura:** RF-1 … RF-101 (todos). No quedan dudas abiertas.

## Fuera de alcance

- Implementar o modificar `fes-panel-api`, `fes-account-api`, `fes-notifications-api`, `fes-client-web` o `fes-infra`.
- Implementar RabbitMQ, outbox, plantillas HTML o envío real de correos.
- Guardar cuentas, contraseñas o tokens en el navegador o en el panel.
- Validar tokens o implementar reglas de dominio de cuentas en el panel.
- Integrarse directamente con Google desde el navegador; el flujo Google sigue delegado en `fes-panel-api`/`fes-account-api`.
- Cambiar el modelo de permisos, la autorización de negocio o el resto de funcionalidades del panel más allá de la sesión existente.
- Autenticación multifactor, cambio de contraseña desde perfil o edición de datos de la cuenta.
- Rediseñar el panel o cambiar su lenguaje visual fuera de la pantalla de autenticación y sus estados.
- Traducir la interfaz a idiomas distintos del español.

## Riesgos y mitigaciones

1. **Contrato de `fes-panel-api` en evolución:** la spec 008 de `panel-api` aún tiene dudas abiertas sobre el cuerpo/query de `return_to`. Mitigación: aislar los DTOs y paths en `PanelSession`; tratar `return_to` como campo opcional del cuerpo en registro/reenvío/recuperación según la decisión confirmada del panel y las pruebas con `HttpTestingController`; verificar el contrato al implementar en `panel-api`.
2. **Respuestas de login/verify/reset sin perfil completo:** no se asume un perfil en el cuerpo de esas operaciones. Mitigación: `Session.refresh()` consulta `GET /panel/identity/session` tras el éxito antes de navegar; las pruebas mockean esa hidratación.
3. **`return_to` devuelto como URL absoluta:** `fes-panel-api` compone la URL absoluta del panel y `fes-account-api` puede devolverla. Mitigación: `resolveReturnPath` solo acepta rutas relativas seguras o URLs del mismo origen del panel y cae a `/` en cualquier otro caso.
4. **Sesión activa al abrir `/auth`:** el usuario autenticado podría ver formularios o quedar atrapado. Mitigación: comprobar `session.authenticated()` al iniciar y navegar con `replaceUrl` al retorno conservado o `/`.
5. **Regresión del 401 y recuperación de operaciones pendientes:** cambiar el destino de Google por `/auth` podría romper el reintento. Mitigación: mantener `CatalogRecovery`/`CategoryRecovery` y actualizar solo la llamada `enterWithGoogle()` → `openAuthentication()`; probar ambos stores.
6. **Duplicación de reglas de contraseña/teléfono:** validar en exceso en el panel y contradecir al backend. Mitigación: constantes y validadores locales limitados a mínimo 8, confirmación y máximo 30; el backend sigue siendo autoridad.
7. **Mensajes de correo y 503:** confundir 202 con entrega garantizada o 404 con error genérico. Mitigación: UI distingue 202/404/503; no espera entrega ni consulta estado de correos.
8. **Accesibilidad y responsive:** pantallas full-screen con formularios extensos. Mitigación: etiquetas, roles de pestaña, foco visible, objetivos ≥ 44 px, layout de una columna desde 320 px y pruebas manuales con teclado.

## Orden de implementación sugerido

1. Constantes, DTOs, utilidades `return-to` y `auth-error`, validadores y sus tests — RF-5, RF-6, RF-8, RF-14, RF-31, RF-32, RF-34, RF-35, RF-48, RF-60, RF-61, RF-72, RF-73, RF-77, RF-78, RF-92, RF-93, RF-95.
2. `AuthReturnRoute`, `PanelSession` con todos los endpoints y `Session` con `openAuthentication`, `refresh` y Google conservado, con tests — RF-6 … RF-11, RF-15, RF-16, RF-18, RF-19, RF-23, RF-36, RF-49, RF-57, RF-59, RF-74, RF-76, RF-84 … RF-86, RF-91, RF-95, RF-96.
3. Rutas `/auth`, `/auth/verify-email` y `/auth/reset-password` y excepción full-screen en `App` — RF-1, RF-3, RF-56, RF-68.
4. Pantalla de autenticación y formularios de login, registro, recuperación y reenvío — RF-1, RF-3 … RF-55.
5. Pantallas de verificación y restablecimiento con token — RF-56 … RF-83.
6. Reemplazo de botones de entrada y manejo de 401 en `Catalog`/`CategoriesStore` — RF-1, RF-2, RF-85, RF-86, RF-99, RF-100.
7. Ajustes de accesibilidad/responsive y barrido de frontera — NFR y RF-3, RF-4, RF-5, RF-9, RF-17, RF-37, RF-50, RF-75, RF-87 … RF-90.
8. Regresión de sesión/logout/hidratación, `npm run verify` y demo manual móvil/escritorio — RF-97 … RF-101 y cobertura completa.
