# Arquitectura frontend aprobada

Angular standalone, TypeScript estricto, routing lazy por feature, formularios reactivos tipados, HttpClient, signals para estado de vista y RxJS para HTTP y cancelación. Sin dependencia global de estado ni UI kit salvo justificación. El [README del repositorio](../README.md) documenta las versiones aprobadas y la preparación manual del entorno.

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
public/             logo y tipografía local con su licencia
src/styles/         tokens, theme, base, layout
```

Estructura orientativa; mantener cada feature autocontenida y evitar duplicación. DTO refleja OpenAPI; mapear a modelos de vista sin modificar semántica. Validar nulabilidad/ausencia según reglas de modelos. Generación de tipos opcional, reproducible y revisada; no generar un cliente que pierda cookies/CSRF/blob. El backend decide reglas de negocio; frontend valida para UX, no seguridad. `EventType` discriminado en vista y payload; no usar posición como ID. Guardar estado del asistente en memoria por ID; si vuelve a cargar, recuperar borrador servidor. Tras escritura usar DTO devuelto o recargar. No persistir datos sensibles en local/sessionStorage ni IndexedDB; solo tema.

## Rutas
| Ruta propuesta | Shell | Acceso |
|---|---|---|
| /login, /register, /resend-verification, /forgot-password | auth | público |
| /verify-email, /reset-password | auth | público, token fragmento |
| /events | cuenta | sesión, Organizo por defecto |
| /events?tab=participo | cuenta | sesión, listado bajo demanda |
| /participations/:eventId | participante | sesión y vínculo comprobado por el backend |
| /events/:id | host | sesión, consulta de solo lectura |
| /events/new, /events/:id/edit-draft | host | sesión y autorización del backend |
| /events/:id/edit | host | editor de publicados con formulario único |
| /events/:id/manage, /events/:id/tracking, /events/:id/invitations | host | sesión, permisos backend |
| /profile | host | sesión, lectura |
| /j/:joinToken | public | token enlace público |
| /r/:token | public | token personal |

La guarda de rutas privadas consulta la sesión. El registro, el reenvío, la activación y la recuperación son públicos. El backend exige activar la cuenta antes del login y conserva su comprobación de correo verificado al crear eventos. La entrada a una ruta protegida sin sesión dirige a `/login` y el acceso correcto abre `/events`. La respuesta de invitado tiene una continuación propia y acotada al 401 de identidad. No hacer redirección genérica al login por errores públicos ni credenciales inválidas de login. Resolver URL inicial de invitación directamente, sin precargar datos de host. Servidor SPA debe devolver index para rutas cliente sin interceptar `/api` y assets. Limpiar fragmentos de verificación/reset tras capturarlos en memoria. No propagar tokens a enlaces de retorno, analytics o logs. Validar `invitationPath` local esperado antes de navegar; para copiar enlaces construir URL con base pública de frontend confirmada. `wa.me` y sala HTTP(S) solo con valores validados y gesto del usuario, no enviar referrer.

## HTTP y seguridad
El despliegue usa un solo origen. En desarrollo, el proxy dirige `/api` al backend configurable. Angular adjunta `X-XSRF-TOKEN` a las mutaciones relativas autorizadas y obtiene la cookie mediante `/api/auth/me`, también ante el 401 anónimo. El backend gestiona la sesión HttpOnly y la excepción CSRF para escrituras anónimas de invitación. La aplicación conserva el formulario y evita reintentar escrituras automáticamente. NGINX y el documento aplican `Referrer-Policy: strict-origin`. Las peticiones que ya requieren `no-referrer` y los enlaces externos que lo declaran conservan esa protección. Las respuestas privadas quedan fuera de cachés persistentes y de service workers. Los tokens quedan fuera de mensajes de error, métricas y logs. [Contrato HTTP de despliegue](despliegue-frontend.md#caddy-navegación-y-caché)

## Controles compartidos y ubicación

La creación mantiene fechas y horas en controles separados y los envía como campos locales independientes con zona IANA. Las vistas del anfitrión conservan la precisión del DTO. El adaptador HTTP valida las proyecciones de lista y detalle. El formulario valida coherencia civil y delega las transiciones de zona horaria y la disponibilidad al backend. El selector persiste el nombre de plataforma como string. `PlatformIdentity` centraliza la asociación con los archivos gráficos locales del selector, resumen y detalle. El campo de teléfono es un `ControlValueAccessor` con validación sintáctica. Usa un catálogo local de 245 regiones del plan de libphonenumber 9.0.43 para prefijos y reglas nacionales, con licencia [Apache 2.0](../public/licenses/libphonenumber.txt). Los territorios sin ficha en esa fuente y los servicios no geográficos quedan fuera del selector de país. En prefijos compartidos se identifica la región cuando es posible y se conserva el prefijo; la validez del número la determina el backend.

La vista previa y el detalle comparten `EventPreview` como componente de presentación. Cada pantalla carga y entrega sus datos y conserva sus acciones por separado.

La gestión se carga bajo demanda en `/events/:id/manage` y reutiliza `EventPreview` para consulta. Comparte los campos de opciones y candidatas con el asistente, y la identidad visual del invitado con el detalle. `EventWriteApi` integra las mutaciones del anfitrión. La gestión lee del panel privado una proyección de contactos, opciones usadas y alta pública. Los formularios y las confirmaciones viven en la pantalla de gestión.

Organizo y Gestión comparten el diálogo nativo de eliminación. `EventWriteApi` envía el DELETE y conserva el flujo de sesión caducada. `EventsApi` comprueba el estado tras un conflicto o un resultado incierto. El dashboard actualiza su listado y métricas a partir del resultado sin reiniciar sus filtros.

Seguimiento y convocatoria comparten la carga de datos del evento y la identidad de invitados. `ResultComparison` presenta la comparativa con CSS. `InvitationApi` valida las respuestas de correo y WhatsApp y únicamente admite enlaces preparados al dominio `wa.me`. `EventFollowUp` mantiene selecciones y resultados en memoria, y reconsulta el evento tras cada operación.

El asistente y Gestión muestran el aviso de invitaciones automáticas según el correo de los invitados y el estado del evento. El backend programa los trabajos al confirmar publicación o alta. El seguimiento reutiliza su carga bajo demanda para actualizar los estados y mantiene `InvitationApi` para las acciones manuales.

`EventInvitationCheck` se crea en el asistente o en Gestión. Usa el GET de dashboard para los IDs y correos de la operación, con un intervalo de dos segundos y un límite de diez. Omite las lecturas solapadas, cede ante la recarga de Gestión y cancela las peticiones al salir. Esta consulta solo existe durante la confirmación y mantiene habilitada la navegación.

`EventGuestRow` compone `EventGuestIdentity` con los bloques de selección, información, estado y acciones que proyecta cada pantalla. La fila acepta un contacto con nombre y canales opcionales, por lo que puede representar borradores de invitados sin inventar IDs. Las listas usan estilos comunes, un buscador y controles de estado y expansión donde corresponde. `EventGuestInvitationStatus` muestra el estado registrado en convocatoria y seguimiento. La elegibilidad de canales, los filtros de origen y respuesta y las operaciones de escritura pertenecen a sus pantallas. `CopyButton` reutiliza la confirmación y copia manual en convocatoria, seguimiento y gestión del enlace público.

`features/guest/` carga las dos rutas públicas. `GuestEventHeader` comparte la presentación con la vista autenticada mediante `PageLayout`, `PlatformIdentity` y los formateadores civiles. `GuestResponseSelection` recibe planificación y selección tipadas. Los datos personales y la operación pertenecen a la pantalla de acceso. `GuestInvitationAccess` conecta la misma vista personal a `GuestApi` o `ParticipationsApi`. `GuestPollResults` consume únicamente los votos de la ronda autorizada en el GET.

La continuación del invitado usa información efímera de navegación. El receptor consume el contexto y vacía la transferencia. La siguiente visita vuelve a leer la identidad y la planificación. El identificador de acceso, el correo esperado y la selección se conservan en memoria durante el flujo. Al activar, `AuthLink` retira el fragmento y `AuthApi` consulta los datos con el token en el cuerpo.

`DashboardFilters` comparte los filtros entre ambas pestañas y el listado de participaciones se carga al activar Participo. La selección de pestaña permite regresar desde el detalle mediante la URL. Cada acceso obtiene su proyección propia.

`ScheduleFields` comparte el editor de candidata entre creación, edición de borrador y gestión. Los controles de fecha y hora son independientes. `candidatePayload` escribe una hora vacía como `null` y conserva la hora explícita. Las vistas públicas y privadas consumen fecha civil y hora opcional.

`GuestApi` lee y escribe el conjunto `responseOptionIds` de fecha definida. `GuestInvitation` cruza la respuesta con el catálogo vigente, aplica la vista personal devuelta cuando existe y presenta un acuse independiente cuando corresponde. El mapeador de seguimiento usa la proyección múltiple del dashboard. `EventGuestRow` y `ResultComparison` muestran selecciones por invitado y contadores de servidor. La disponibilidad conserva su propio modelo y denominadores.

La creación y la edición presenciales mantienen sus campos de texto. En la vista del evento, `GuestMapProvider` separa la resolución y la imagen del componente compartido `GuestVenueMap`. En despliegues lee el token público de la configuración validada antes del arranque. En desarrollo local sigue leyendo `/config/mapbox.json` al pulsar «Ver mapa». Solo después de ese gesto usa las coordenadas del servidor o Search Box `/forward` con hasta tres consultas secuenciales. Las peticiones al proveedor omiten cookies y aplican `strict-origin`. Static Images recibe las coordenadas seleccionadas. La página cancela la carga y revoca la URL local al abandonar la vista. «Cómo llegar» usa únicamente coordenadas válidas de la proyección del servidor. [Configuración de Mapbox](../README.md#mapbox-opcional)

## Muro del evento

`EventWall` mantiene el estado efímero de consulta, borrador y confirmación de borrado. Comparte `EventWallApi`, `EventComment` y los criterios de paginación entre anfitrión, invitación individual y Participo. El adaptador selecciona la ruta y envía credenciales del mismo origen. Las escrituras con sesión incluyen CSRF. El muro usa los permisos devueltos por el servidor, con opción de iniciar sesión desde la invitación individual cuando se puede leer y la escritura requiere su cuenta.

## Pruebas y build
La validación técnica usa compilación, análisis estático y pruebas unitarias con Vitest en Node. Las pruebas unitarias HTTP pueden cubrir payloads, códigos, CSRF, Blob y 200/204 vacíos con dobles. El titular ejecuta `npm ci` y valida manualmente la interfaz, los recorridos y la integración con el backend real. Los fixtures quedan fuera de producción. La configuración y los casos Playwright se conservan para uso opcional futuro. Consultar los bloqueadores del backend antes de producción.

La imagen del frontend usa siempre el build Angular optimizado. NGINX sirve los recursos y el JSON externo del mismo origen. El cliente valida la versión de ese JSON antes de iniciar Angular. La imagen se promueve por digest entre entornos, con un fichero de configuración público montado en solo lectura por despliegue. [Construcción y contrato para infraestructura](despliegue-frontend.md)
