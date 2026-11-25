# Arquitectura frontend — propuesta para validar con el repositorio

No fija versión Angular ni Node: inspeccionar package.json, lockfile, CLI y política de soporte antes de decidir. Si es greenfield, proponer una versión estable soportada compatible con Node LTS y confirmar con el usuario; no instalar por inferencia. Angular standalone, TypeScript estricto, routing lazy por feature, formularios reactivos tipados, HttpClient, signals para estado de vista y RxJS para HTTP/cancelación. Sin dependencia global de estado ni UI kit salvo justificación. Reutilizar convenciones existentes.

```text
src/app/
  core/             sesión, configuración, HTTP/CSRF, errores, privacidad
  shared/           componentes UI, form fields, date/phone helpers
  layouts/          host, public, auth
  features/
    auth/           login, register, verify, reset, profile
    events/         dashboard, create, manage
    guests/         edición, altas, envío
    tracking/       seguimiento anfitrión
    invitations/    personal, disponibilidad, resultados
    public-join/    alta por enlace
  api/              tipos DTO, clientes por recurso, mappers
src/assets/         logo y recursos autorizados
src/styles/         tokens, theme, base, layout
```

Estructura orientativa; mantener cada feature autocontenida y evitar duplicación. DTO refleja OpenAPI; mapear a modelos de vista sin modificar semántica. Validar nulabilidad/ausencia según reglas de modelos. Generación de tipos opcional, reproducible y revisada; no generar un cliente que pierda cookies/CSRF/blob. El backend decide reglas de negocio; frontend valida para UX, no seguridad. `EventType` discriminado en vista y payload; no usar posición como ID. Guardar estado del asistente en memoria por ID; si vuelve a cargar, recuperar borrador servidor. Tras escritura usar DTO devuelto o recargar. No persistir datos sensibles en local/sessionStorage ni IndexedDB; solo tema.

## Rutas
| Ruta propuesta | Shell | Acceso |
|---|---|---|
| /login, /register, /forgot-password | auth | público |
| /verify-email, /reset-password | auth | público, token fragmento |
| /events | host | sesión |
| /events/new, /events/:id/edit-draft | host | creación nueva verificada; edición conforme estado |
| /events/:id/manage, /events/:id/track, /events/:id/send | host | sesión, permisos backend |
| /profile | host | sesión, lectura |
| /j/:joinToken | public | token enlace público |
| /r/:token | public | token personal |

Guard host consulta sesión, no intercepta rutas públicas; verificación solo bloquea creación nueva. No hacer redirección genérica al login por errores públicos ni credenciales inválidas de login. Resolver URL inicial de invitación directamente, sin precargar datos de host. Servidor SPA debe devolver index para rutas cliente sin interceptar `/api` y assets. Limpiar fragmentos de verificación/reset tras capturarlos en memoria. No propagar tokens a enlaces de retorno, analytics o logs. Validar `invitationPath` local esperado antes de navegar; para copiar enlaces construir URL con base pública de frontend confirmada. `wa.me` y sala HTTP(S) solo con valores validados y gesto del usuario, no enviar referrer.

## HTTP y seguridad
Mismo origen recomendado, proxy dev `/api` hacia backend configurable. Configurar XSRF cookie/header Angular; comprobar realmente que se adjunta a URLs relativas y se excluye de `/api/invitations/**` (interceptor selectivo si necesario, test). GET /me para bootstrap (401 normal anónimo y cookie), refrescar sesión/verificación cuando proceda; no reintentar escrituras de forma automática. Join withCredentials y cookie HttpOnly. En despliegue cross-origin validar CORS, credenciales, SameSite, Secure y estrategia CSRF con backend antes de habilitar. `Referrer-Policy: no-referrer` en servidor y documento público; preferir política global si viable. Sin caché persistente/service worker para respuestas privadas; no incluir tokens en mensajes de error o métricas. Mantener HTTPS producción. Google Places clave restringida por origen/API y configurada fuera de código; no credenciales de servidor en frontend. Evitar recursos de terceros en rutas públicas y revisar fuga de URLs.

## Pruebas y build
Test unitario de mappers, validadores, tema, políticas de vista; HTTP tests de payload, códigos, CSRF, no CSRF público, blob y 200/204 vacíos; E2E con fixtures separados de producción y backend local real (cuando disponible). Confirmar npm scripts reales, ejecutar install reproducible con lockfile, build, tests y lint si existe. No definir CI/deploy ni introducir cambios en backend sin autorización. Ver plan de bloqueadores original antes de producción.
