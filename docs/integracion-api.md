# Integración API — contrato y orquestación

Fuente contractual OpenAPI 3.1 sincronizado y modelos de backend incluidos. Las 51 operaciones de las 41 rutas se enumeran abajo automáticamente desde el JSON; los DTO exactos, descripciones y restricciones completas permanecen en OpenAPI. No asumir que todas las propiedades no requeridas por el esquema son opcionales según dominio.

## Convenciones y flujos

- API relativa `/api` y JSON salvo calendario. Usar la cookie JSESSIONID HttpOnly. Las mutaciones con sesión y los POST de autenticación requieren `X-XSRF-TOKEN` con el valor de la cookie `XSRF-TOKEN`. El GET de `/api/auth/me` obtiene la cookie también con un 401 anónimo. Las escrituras de invitación se eximen de CSRF únicamente cuando el backend las recibe sin sesión. Las peticiones de invitación incluyen credenciales del mismo origen.
- Registro con nombre, correo y 202 uniforme. Reenvío público con correo y 204 uniforme. La activación retira el fragmento y consulta `POST /api/auth/verify-email/preview` con el token para obtener nombre y correo sin consumirlo. El POST de activación envía el nombre definitivo, la contraseña, la zona IANA o UTC y el token. Activa tras un 200 vacío y ofrece un login independiente. Ante 422, conserva el token. Activación y recuperación validan un mínimo de 8 unidades UTF-16 y un máximo de 72 bytes UTF-8. Recuperación conserva 202 uniforme, restablecimiento 200 vacío y logout 204.
- Crear: POST events una vez, guardar id/DTO; actualizar borrador con PUT general y operaciones específicas de opciones/candidatas si cambian. POST guests/batch una vez para filas nuevas (todo o nada). Si falla, mantener borrador y corregir filas; si respuesta se pierde, GET guests antes de repetir. Si ya hay invitados, PUT/DELETE por id, no recrear. Public intent via create o PUT public-invitation según etapa. POST publish solo tras revisar. El backend programa los correos elegibles después de confirmar la publicación.
- Editar: GET event, GET guests/dashboard según vista. PUT general en DRAFT o PUBLISHED; no envía responseOptions ni datePoll (operaciones separadas). Reemplazo opciones lista completa con IDs existentes; candidatas lista completa con pollRevision e IDs. 409 recargar y pedir revisión, no sobrescribir. Plazo específico y venue/online-access conforme tipo/estado. DELETE guest con query confirmDeleteResponse=true solo tras confirmación necesaria.
- Envíos: seleccionar guestIds explícitos para evitar enviar a todos por omisión. Email resultados SENT/FAILED/SKIPPED, `recorded=false` señala aceptado por proveedor pero registro fallido; no reenviar automáticamente. Mostrar dailyLimit.limit/remaining/resetsAt. WhatsApp generate no escribe, READY/SKIPPED y motivo, abrir individualmente y confirmar con whatsapp-sent tras gesto; si 409 en lote puede haber cambios parciales, recargar. Copiar invitationPath no envía. No prometer entrega.
- El panel privado aporta resultados, estado de invitación y origen. El listado de invitados aporta `sentAt`, necesario para distinguir un enlace abierto sin envío registrado de uno abierto después de un envío. La cuota de correo procede de la respuesta de `POST …/invitations/send`. Los límites de selección usan los valores por defecto documentados. El servidor aplica su propia configuración, los intervalos de reenvío y la elegibilidad final.
- El alta pública envía los datos de identidad permitidos y la selección en un solo POST. El GET distingue `acceptsResponses` de `canJoin`. Cuando el plazo sigue abierto, el backend puede actualizar participaciones existentes con el cupo completo. La cookie puede acreditar un enlace mediante `alreadyJoined` e `invitationPath`.
- En la vista previa de publicación, si el borrador tiene la inscripción habilitada, leer solo `publicInvitation.limit` de `GET /api/events/{id}/dashboard`. La consulta del cupo es de solo lectura y su fallo no impide publicar. El listado del resumen procede de los invitados ya guardados en el asistente.
- El detalle carga los contactos desde `GET /api/events/{id}/guests`. Consulta el mismo cupo para borradores y eventos publicados con inscripción habilitada. Solo en publicado con inscripción habilitada consulta `GET /api/events/{id}/public-invitation` y muestra la URL del mismo origen si recibe una ruta válida. Los fallos en esas lecturas complementarias se muestran en su sección.
- La gestión lee `GET …/dashboard` para los contactos con origen y estado de respuesta, las opciones usadas y `publicInvitation.{enabled,joined,limit,open}`. Usa `answered` al pedir la confirmación de eliminación, incluida la disponibilidad de la ronda actual. Ante un 409 recarga los datos antes de ofrecer otra confirmación. El contrato carece de indicador para editar el plazo de una fecha fija publicada. El servidor valida si el evento ha iniciado al recibir `PUT …/response-deadline`.
- Invitación individual. Respetar `canRespond` y `canChangeResponse`. Los PUT de respuesta y disponibilidad admiten correo opcional. En ambos, la sesión prevalece. Acuse y proyección personal son resultados distintos. Mostrar votos solo desde el GET de detalle con la revisión correspondiente. El calendario devuelve un Blob `text/calendar`.
- El alta devuelve 201 con cookie y enlace nuevo, o 200 con acuse, con enlace únicamente cuando la cookie acredita la misma participación. Validar la ruta antes de abrir o copiar. Si el resultado es incierto, reconsultar la vista y ofrecer únicamente el acceso autorizado.
- La vista de alta muestra ubicación o plataforma según su proyección. La configuración de mapas, la búsqueda temporal y el acceso al proveedor conservan sus condiciones de privacidad. [Configuración de Mapbox](../README.md#mapbox-opcional).
- Tiempo: enviar fechas y horas locales por separado con zona IANA. El plazo sigue siendo LocalDateTime sin Z ni offset. Crear y reemplazar candidatas sin hora envía `startTime: null`. El valor `00:00` enviado explícitamente conserva su significado y las candidatas carecen de campos de fin. Convertir de zona únicamente cuando la proyección del invitado aporte el instante UTC correspondiente.

El PUT de fecha definida sustituye la selección completa con una lista no vacía de IDs distintos. Angular usa únicamente el campo plural. La proyección personal usa `myResponse.responseOptionIds` y el dashboard de Organizo devuelve `totals.totalSelections`, `byOption[].percentage` en la escala 0–100 y `guests[].response.selectedOptions` con `optionId`, `label` anulable y `known`. El total incluye selecciones históricas. Las selecciones de opciones vigentes componen el desglose. La vista del invitado excluye las opciones históricas del próximo PUT.

## Invitaciones automáticas y manuales

La publicación y las altas del anfitrión en eventos publicados programan las invitaciones automáticas desde el backend tras confirmar la escritura. Solo se consideran los invitados elegibles con correo y, en un alta, exclusivamente los nuevos. Los códigos 200 y 201 confirman la publicación o el alta. El correo se procesa en segundo plano y es de mejor esfuerzo. El panel de seguimiento se actualiza a petición del usuario. Tras una escritura confirmada con invitados con correo, la pantalla de confirmación consulta temporalmente el dashboard. Solo cuenta las filas de la operación con canal EMAIL y estado SENT u OPENED. Una apertura sin ese canal, una respuesta o un fallo de lectura dejan el envío sin confirmar. `NOT_SENT` se presenta como «Sin envío registrado» y por sí solo no distingue un envío pendiente, omitido, fallido o sin registro. El envío y el reenvío manual siguen disponibles con las cuotas y reglas vigentes. `SENT` por correo significa aceptación por el proveedor. [Contrato y operaciones](backend-reference/correos-transaccionales.md#programación-automática-de-invitaciones).

## Correos transaccionales

El backend compone y envía los correos HTML y de texto plano. Verificación y restablecimiento usan fragmentos de token, las invitaciones abren `/r/{token}` y los avisos de consulta abren `/events/{id}/tracking`. Con sesión, el aviso abre directamente el seguimiento. Sin sesión, tras iniciar sesión en `/login` se llega a `/events` y se puede volver a abrir el enlace. Una participación vinculada a cuenta pendiente puede encolar el correo de activación. [Inventario y validación del backend](backend-reference/correos-transaccionales.md).

## Edición publicada

En cambios aislados de ubicación o conexión, usar `PUT …/venue` o `PUT …/online-access`. Para datos generales y horario, usar el PUT general con tipo y modalidad existentes. En fecha fija, enviar el horario civil completo y omitir `responseDeadline` cuando se conserva. Un valor nuevo actualiza el plazo y `null` lo elimina cuando el servidor lo permite. DATE_POLL conserva zona, candidatas, ronda y configuración de respuesta. Su plazo usa la operación específica.

El primer PUT omite `confirmResponseReset`. Solo tras `409 RESPONSE_RESET_CONFIRMATION_REQUIRED`, con `affectedResponses`, y confirmación explícita, reenviar el mismo cuerpo añadiendo `confirmResponseReset: true`. El servidor aplica el cambio y el borrado en la misma transacción. Los demás conflictos se tratan como tales y las escrituras de resultado incierto requieren recargar.

La invitación FIXED_DATE envía el `scheduleVersion` de la vista consultada junto con `responseOptionIds`, incluido cero. Ante `409 STALE_SCHEDULE` se actualiza la invitación y el invitado revisa el horario antes de un nuevo envío explícito. DATE_POLL conserva `pollRevision`.

## Eliminación definitiva del evento

El anfitrión confirma la eliminación desde Organizo o Gestión. `DELETE /api/events/{id}` usa un ID opaco, sesión y CSRF, con cuerpo ausente. El `204` confirma la eliminación. El `404` indica que el evento ya no está disponible. Ante `409` o un resultado técnico incierto, consultar el evento antes de ofrecer otra confirmación. Solo un GET válido permite distinguir si sigue accesible. Un fallo de lectura deja el resultado sin confirmar. Ante `403` se comprueba la sesión y se mantiene el mecanismo habitual de CSRF. Cualquier nuevo DELETE requiere otro gesto.


## Muro social

El muro usa `/api/events/{id}/comments` para el anfitrión, `/api/invitations/{token}/comments` con enlace individual y `/api/participations/{eventId}/comments` para Participo. Las tres ramas ofrecen GET, POST y DELETE por ID. Con enlace individual y vínculo a cuenta activa, el servidor conserva la lectura pública y exige la sesión correspondiente para escribir. Participo exige sesión. Las escrituras con sesión incluyen CSRF. GET devuelve `items`, `nextCursor` y `canPost`, con página predeterminada de 20 y cursor opaco. POST usa solo `{text}` y `Idempotency-Key` UUID y admite 200 y 201. DELETE devuelve 204 sin cuerpo.

Se normalizan saltos de línea y espacios exteriores antes de contar 500 puntos de código. Un reintento manual del mismo texto reutiliza la clave y una edición genera otra. Ante 429 se mantiene el texto y se lee `Retry-After` en segundos. Los conflictos de solo lectura, los borrados que encuentran un comentario ausente y las pérdidas de acceso requieren reconsultar. `COMMENT_DELETED` y `COMMENT_IDEMPOTENCY_CONFLICT` conservan el borrador y bloquean la repetición de ese texto con la misma clave. Los campos antiguos de comentario de respuesta y el interruptor de activación quedan fuera del contrato de Angular.

## Errores
ProblemDetail `status/title/detail/instance`, `code` cuando exista, `errors` por índice de lote o field en alta pública. 400 formato/token inválido, 401 sesión/credenciales, 403 CSRF o EMAIL_NOT_VERIFIED, 404 recurso ajeno/no existe sin distinguir, 409 conflicto estado/revisión/duplicado, 422 regla negocio, 405/406/415 contrato HTTP, 500 genérico. Red/CORS puede no devolver ProblemDetail. No interpolar valores secretos en mensajes. No tratar 202/204 o 200 vacío como JSON obligatorio. Bloquear doble escritura, no auto-reintentar; GET seguro puede reintentarse de forma limitada. No hacer logout global por 401 de login/bootstrap. Mostrar detalle saneado y fallback genérico. Matriz enumera estados explícitos del contrato; infraestructura puede producir otros.

Las entradas protegidas pueden devolver `429 OPERATION_RATE_LIMITED` o `503 OPERATION_DISABLED` con `Cache-Control: no-store`. Angular distingue los rechazos confirmados de los resultados inciertos mediante el estado HTTP y el código ProblemDetail. Conserva los datos y la selección en la vista y permite repetir mediante la acción original. Si `Retry-After` contiene segundos válidos, el aviso indica la espera. El muro mantiene la pausa de publicación cuando conoce el plazo y la clave de idempotencia para el mismo texto. Los circuitos de sesión y CSRF conservan su tratamiento. [Contrato del backend](backend-reference/controles-operativos.md#contrato-y-traspaso-a-angular)

Un lote manual con HTTP `200` informa el resultado por invitado. `SKIPPED / OPERATION_DISABLED` muestra una omisión por suspensión del correo. La cuota y los resultados de los demás destinatarios se conservan. Se mantienen seleccionados los destinatarios suspendidos para que el anfitrión pueda confirmar otro intento cuando se restablezca el envío.

## Fechas parciales y ubicación presencial

- **Fecha definida.** POST y PUT de evento envían `startDate` obligatoria y, si se informan, `startTime`, `endDate` y `endTime`. El PUT reemplaza el horario. Omitir una hora o el fin los elimina. El contrato conserva `startsAt` y `endsAt` para clientes antiguos y rechaza mezclar ambos formatos. Listado y detalle consumen los campos nuevos, incluidos los eventos históricos que el backend proyecta con el nuevo modelo.
- **Coherencia.** La hora de fin requiere fecha de fin. Esta no puede preceder a la fecha de inicio. Si ambos horarios son completos, el fin debe ser estrictamente posterior en hora local y como instante en la zona del evento. El backend resuelve las transiciones horarias y valida los instantes. El plazo inclusivo no supera la hora de inicio cuando existe ni su día cuando solo hay fecha. `HOURS_BEFORE` requiere hora de inicio en `FIXED_DATE`.
- **Ubicación presencial.** `VenueRequest` requiere nombre y dirección. Las coordenadas son opcionales y se envían juntas si existen. `placeId` e indicaciones son opcionales. En la edición el bloque `venue` reemplaza la ubicación. El frontend reenvía metadatos del mismo nombre y dirección y los omite al cambiar cualquiera de ellos. En modalidad online se omite `venue`. Al pulsar «Ver mapa», la vista usa coordenadas válidas del servidor o busca en Search Box con nombre y dirección, luego dirección y después nombre. Usa el primer punto con coordenadas aptas para Static Images y omite consultas vacías y repetidas. Los resultados se usan temporalmente y se descartan al abandonar la vista.
- **Disponibilidad.** El backend aplica el fin exacto si hay fecha y hora. Si solo hay fecha de fin, cierra al comenzar el día siguiente en la zona del evento. Sin fecha de fin, toma el día siguiente al inicio. Un plazo anterior prevalece y es inclusivo. También prevalecen los estados restrictivos. Usar `canRespond` y `canChangeResponse` del detalle y separar `acceptsResponses` de `canJoin` en la vista de alta. El vencimiento no cambia por sí solo el estado a `FINISHED`. La transición automática sigue pendiente en el backend.
- **Plataforma y teléfono.** El selector envía el nombre como `onlineAccess.platform` de tipo string. El número se prepara como E.164 y el backend conserva la validación definitiva. Si el usuario no aporta número, se envía el valor vacío correspondiente al DTO de invitados, sin el prefijo.

## Continuación de invitado y Participo

Ante `401 PARTICIPANT_AUTHENTICATION_REQUIRED`, se conserva la selección en memoria y se pide login. Con correo esperado, se valida la cuenta antes de regresar. Si el alta sin correo recibió un enlace individual autorizado por la cookie, la continuación usa ese enlace y el PUT correspondiente, con comprobación del vínculo en el backend. Si falta el enlace, la interfaz ofrece Mis eventos. Al volver se recarga la planificación y el usuario confirma el envío de nuevo. Una revisión obsoleta requiere una selección nueva.

Participo consulta `GET /api/participations` al abrir la pestaña. La lista muestra `PENDING` o `ANSWERED` según el servidor. Una disponibilidad vacía explícita es una respuesta. El detalle usa `GET /api/participations/{eventId}`, cuyo campo `invitation` comparte vista con el enlace individual. El PUT de respuesta envía solo la selección y su versión, y devuelve el detalle actualizado. La acción de calendario usa `canDownloadCalendar` y descarga desde la ruta autenticada. El muro usa la misma autoría en ambos accesos y aplica `canPost` y `canDelete` de cada lectura.

## Inventario completo por operación (generado desde openapi.json)

### 01. `POST /api/auth/forgot-password`
Solicita restablecer la contraseña
Público con CSRF y 202 uniforme. Solo envía correo a cuentas verificadas dentro de su cuota. El trabajo se ejecuta en segundo plano.
**operationId:** `forgot`
**Petición:** application/json → ForgotPasswordRequest

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 202 | sin cuerpo documentado | Solicitud recibida; sin cuerpo y no-store exacto |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Correo con formato inválido |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 02. `POST /api/auth/login`
Inicia sesion
Autentica al anfitrion, cambia el identificador de una sesion previa y registra la sesion en el servidor. No emite ni renueva la cookie CSRF al autenticar. Requiere el token CSRF en la cabecera X-XSRF-TOKEN para evitar login-CSRF.
**operationId:** `login`
**Petición:** application/json → LoginRequest

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → AuthUserResponse | Sesion autenticada. |
| 400 | application/problem+json → ProblemDetail | Faltan credenciales o el cuerpo tiene un formato invalido. |
| 401 | application/problem+json → ProblemDetail | Credenciales incorrectas, cuenta desconocida o pendiente de activación. |
| 403 | application/problem+json → ProblemDetail | Falta el token CSRF o no es valido. |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 03. `POST /api/auth/logout`
Cierra la sesión
Lo atiende LogoutFilter. Con CSRF válido también devuelve 204 sin sesión previa.
**operationId:** `logout`
**Petición:** sin cuerpo documentado

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 204 | sin cuerpo documentado | Sin cuerpo. Expira las cookies de sesión y CSRF. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido, o acción prohibida. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 04. `GET /api/auth/me`
Consulta el usuario actual
Requiere sesión. Lee emailVerified de la base de datos, no de la sesión. No-store exacto.
**operationId:** `me`
**Petición:** sin cuerpo documentado

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → AuthUserResponse | Perfil y verificación vigentes |
| 401 | application/problem+json → ProblemDetail | Sin sesión |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 05. `POST /api/auth/register`
Solicita el registro de un anfitrión
Crea una cuenta pendiente con nombre y correo, sin contraseña ni sesión. Para un correo válido, devuelve el mismo 202 exista o no la cuenta. El correo de activación se envía en segundo plano a cuentas pendientes según su cuota.
**operationId:** `register`
**Petición:** application/json → RegisterUserRequest

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 202 | sin cuerpo documentado | Solicitud recibida; sin cuerpo y no-store exacto |
| 400 | application/problem+json → ProblemDetail | El cuerpo no tiene el formato esperado. |
| 403 | application/problem+json → ProblemDetail | Falta el token CSRF o no es valido. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Nombre vacío o correo con formato inválido. |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 06. `POST /api/auth/resend-verification`
Reenvía la verificación
Público con CSRF. Acepta el correo y responde de forma uniforme si no existe, ya está verificado o se ha alcanzado la cuota. El trabajo se ejecuta en segundo plano.
**operationId:** `resend`
**Petición:** application/json → ForgotPasswordRequest

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 204 | sin cuerpo documentado | Solicitud recibida; sin cuerpo, no-store exacto |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Correo con formato inválido |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 07. `POST /api/auth/reset-password`
Restablece la contraseña
Público con CSRF. Valida la contraseña antes de consumir el token de recuperación. Para una cuenta verificada, cambia la contraseña y expira las sesiones antes de limpiar los otros tokens. No inicia sesión.
**operationId:** `reset`
**Petición:** application/json → ResetPasswordRequest

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | sin cuerpo documentado | Contraseña restablecida; sin cuerpo y no-store exacto |
| 400 | application/problem+json → ProblemDetail | Token inválido, caducado o usado; detalle genérico |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Contraseña fuera de los límites; token sin consumir. |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo posterior al consumo. Si la contraseña ya cambió, las sesiones anteriores quedan revocadas. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 08. `POST /api/auth/verify-email`
Activa la cuenta y establece su contraseña
Completa la activación con nombre definitivo, contraseña y zona horaria. El correo se obtiene del token y es inmutable. El token se consume solo si se activa la cuenta. No crea una sesión.
**operationId:** `verify`
**Petición:** application/json → VerifyEmailRequest

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | sin cuerpo documentado | Cuenta activada; sin cuerpo y con no-store exacto. |
| 400 | application/problem+json → ProblemDetail | Token inválido, caducado o usado; detalle genérico |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Nombre, contraseña o zona horaria inválidos. El token sigue disponible. |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno. Si no se aplicó la activación, el token sigue disponible. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 09. `POST /api/auth/verify-email/preview`
Consulta los datos de activación
El token válido permite leer el nombre preliminar y el correo asociado sin consumir el enlace. El token se envía en el cuerpo.
**operationId:** `preview`
**Petición:** application/json → VerificationPreviewRequest

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → VerificationPreviewResponse | Datos del formulario de activación |
| 400 | application/problem+json → ProblemDetail | Token inválido, caducado o usado; detalle genérico |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno. Si no se aplicó la activación, el token sigue disponible. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 10. `GET /api/events`
Lista los eventos de un anfitrion
Devuelve una proyeccion ligera de los eventos del anfitrion autenticado, sin paginacion. Incluye totalGuests, answered, pending y attending calculados sobre los invitados actuales. El anfitrion se obtiene de la sesion; no se acepta hostId como parametro de consulta.
**operationId:** `listEvents`
**Petición:** sin cuerpo documentado

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → array<EventSummaryResponse> | Listado de eventos del anfitrion, puede ser vacio. |
| 401 | application/problem+json → ProblemDetail | No hay una sesion autenticada. |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 11. `POST /api/events`
Crea un evento
El anfitrion crea un evento nuevo. El evento se crea en estado DRAFT. FIXED_DATE usa inicio y fin; DATE_POLL usa datePoll.candidateDates y un plazo obligatorio, sin fechas definitivas. Requiere correo verificado, comprobado en la base de datos en cada creación.
**operationId:** `createEvent`
**Petición:** application/json → CreateEventRequest

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 201 | application/json → EventResponse | Evento creado. La cabecera Location apunta al recurso. |
| 400 | application/problem+json → ProblemDetail | La peticion no cumple el formato esperado: falta un campo obligatorio o tiene un tipo invalido. |
| 401 | application/problem+json → ProblemDetail | Sin sesión válida o credenciales incorrectas. |
| 403 | application/problem+json → ProblemDetail | CSRF inválido o correo no verificado (code=EMAIL_NOT_VERIFIED). |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Regla de dominio incumplida: fechas, plazo, ubicación, acceso o HOURS_BEFORE sin hora de inicio, entre otras. |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 12. `GET /api/events/{id}`
Consulta un evento
Devuelve el detalle completo de un evento por su id.
**operationId:** `getEvent`
**Petición:** sin cuerpo documentado
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventResponse | Evento encontrado. |
| 401 | application/problem+json → ProblemDetail | Sin sesión válida o credenciales incorrectas. |
| 404 | application/problem+json → ProblemDetail | No existe ningun evento con ese id. |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 13. `PUT /api/events/{id}`
Edita los datos basicos de un evento
Actualiza titulo, descripcion, fechas, zona horaria, modalidad, opciones de respuesta y configuracion. Solo permitido mientras el evento esta en DRAFT.
**operationId:** `updateEvent`
**Petición:** application/json → UpdateEventRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventResponse | Evento actualizado. |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | Sin sesión válida o credenciales incorrectas. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido, o acción prohibida. |
| 404 | application/problem+json → ProblemDetail | No existe ningun evento con ese id. |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Estado, concurrencia o ubicación enviada para un evento ONLINE. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Regla de dominio incumplida: fechas, plazo, ubicación, acceso o HOURS_BEFORE sin hora de inicio, entre otras. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 14. `DELETE /api/events/{id}`
Elimina definitivamente un evento propio
Borrado físico e irreversible en DRAFT, PUBLISHED, CANCELLED o FINISHED. Requiere sesión y CSRF. CSRF se evalúa antes que la autenticación. La confirmación del commit precede al 204.
**operationId:** `deleteEvent`
**Petición:** sin cuerpo documentado
**Parámetros:** `id` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 204 | sin cuerpo documentado | Borrado confirmado de evento, respuestas y muro. |
| 401 | application/problem+json → ProblemDetail | Sesión ausente o inválida con CSRF válido. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido. |
| 404 | application/problem+json → ProblemDetail | Evento inexistente, ajeno o previamente eliminado. |
| 409 | application/problem+json → ProblemDetail | Conflicto transitorio tras agotar los reintentos de la transacción. |
| 500 | application/problem+json → ProblemDetail | Error técnico saneado. Un resultado de commit indeterminado no confirma el borrado. |

### 15. `POST /api/events/{id}/cancel`
Cancela un evento
Transicion PUBLISHED → CANCELLED. Irreversible. Solo posible desde PUBLISHED; un borrador no se puede cancelar aunque ya tenga invitados.
**operationId:** `cancelEvent`
**Petición:** application/json → CancelEventRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventResponse | Evento cancelado. |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | Sin sesión válida o credenciales incorrectas. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido, o acción prohibida. |
| 404 | application/problem+json → ProblemDetail | No existe ningun evento con ese id. |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | El evento no esta en PUBLISHED y no puede cancelarse. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 16. `PUT /api/events/{id}/candidate-dates`
Reemplaza las candidatas de una consulta
DRAFT o PUBLISHED, con sesión y CSRF. Un cambio real incrementa pollRevision y quita la selección; repetir o reordenar no invalida. Un reintento idéntico no escribe. La propiedad se comprueba en aplicación.
**operationId:** `replace`
**Petición:** application/json → ReplaceCandidateDatesRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventResponse | Evento actualizado |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o formato ilegible |
| 401 | application/problem+json → ProblemDetail | Sin sesión |
| 403 | application/problem+json → ProblemDetail | CSRF inválido |
| 404 | application/problem+json → ProblemDetail | Evento inexistente o de otro anfitrión |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Estado o tipo incompatible, revisión obsoleta o conflicto de versión |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Revisión ausente o negativa, candidatas inválidas, duplicadas o ids desconocidos |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 17. `GET /api/events/{id}/dashboard`
Consulta el panel del anfitrion
Solo el propietario, en cualquier estado. Contadores derivados de invitados vivos y filas en orden de alta. DATE_POLL desglosa disponibilidad por candidata de la ronda vigente. Conserva invitationPath como GET /guests; no expone el email de respuesta. No escribe ni cambia version. Solo el 200 fija Cache-Control: no-store exacto. NOT_SENT significa que no consta un envío ni una apertura; no distingue entre un correo pendiente, omitido o fallido.
**operationId:** `get_3`
**Petición:** sin cuerpo documentado
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventDashboardResponse | Panel privado |
| 401 | application/problem+json → ProblemDetail | Sin sesion |
| 404 | application/problem+json → ProblemDetail | Evento inexistente o de otro anfitrion |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 18. `GET /api/events/{id}/guests`
Lista los invitados
Solo para el propietario. Incluye invitationPath para copiar enlaces, tambien tras recargar la pantalla. Disponible en todos los estados.
**operationId:** `list`
**Petición:** sin cuerpo documentado
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → array<GuestInvitationResponse> | Invitados del evento; lista vacia si no hay ninguno |
| 401 | application/problem+json → ProblemDetail | No hay sesion autenticada |
| 404 | application/problem+json → ProblemDetail | Evento ajeno, evento inexistente o invitado inexistente |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 19. `POST /api/events/{id}/guests`
Anade un invitado
Permitido en DRAFT y PUBLISHED. Genera el token y devuelve invitationPath para copiar el enlace. Requiere CSRF. En PUBLISHED, tras confirmar el alta se programa el envío automático solo al nuevo invitado elegible con correo. El 201 confirma el alta aunque el correo no se envíe.
**operationId:** `add`
**Petición:** application/json → GuestRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 201 | application/json → GuestInvitationResponse | Invitado creado con cabecera Location |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | No hay sesion autenticada |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o invalido |
| 404 | application/problem+json → ProblemDetail | Evento ajeno, evento inexistente o invitado inexistente |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Contacto o token duplicado, evento cerrado o cambio concurrente |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Nombre o contacto invalido |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 20. `POST /api/events/{id}/guests/batch`
Añade invitados en una sola operación
Todo o nada, en DRAFT y PUBLISHED. JSON ilegible → 400 antes de comprobar propiedad. Con JSON válido: propiedad, estado, tamaño, validación completa y finalmente duplicados/capacidad. No exige correo verificado. En PUBLISHED, tras confirmar el lote se programa el envío automático solo a los nuevos invitados elegibles con correo. El 201 confirma el lote aunque algún correo no se envíe.
**operationId:** `add_1`
**Petición:** application/json → GuestBatchRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 201 | application/json → array<GuestInvitationResponse> | Lista creada en el mismo orden, Location de la colección y no-store exacto |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o ilegible |
| 401 | application/problem+json → ProblemDetail | Sin sesión |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido |
| 404 | application/problem+json → ProblemDetail | Evento inexistente o ajeno |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Estado cerrado, errors con index/code=DUPLICATE_IN_EVENT o code=CAPACITY_EXCEEDED sin errors |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Lista vacía, null o excesiva; errors con index de base cero y BLANK_NAME, NO_CONTACT, INVALID_EMAIL, INVALID_PHONE o DUPLICATE_IN_BATCH |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 21. `PUT /api/events/{id}/guests/{guestId}`
Edita un invitado
Reemplaza nombre y contactos en DRAFT o PUBLISHED; conserva identidad, token y estado de envio. No devuelve el enlace. Requiere CSRF.
**operationId:** `update`
**Petición:** application/json → GuestRequest
**Parámetros:** `id` (path, obligatorio): ; `guestId` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → GuestResponse | Invitado actualizado |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | No hay sesion autenticada |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o invalido |
| 404 | application/problem+json → ProblemDetail | Evento ajeno, evento inexistente o invitado inexistente |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Contacto duplicado, evento cerrado o cambio concurrente |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Nombre o contacto invalido |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 22. `DELETE /api/events/{id}/guests/{guestId}`
Elimina un invitado
Permitido en DRAFT y PUBLISHED. Una respuesta existente requiere confirmDeleteResponse=true. Primero se retira el invitado y despues su respuesta. Requiere CSRF.
**operationId:** `delete`
**Petición:** sin cuerpo documentado
**Parámetros:** `id` (path, obligatorio): ; `guestId` (path, obligatorio): ; `confirmDeleteResponse` (query, opcional): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 204 | sin cuerpo documentado | Invitado eliminado |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | No hay sesion autenticada |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o invalido |
| 404 | application/problem+json → ProblemDetail | Evento ajeno, evento inexistente o invitado inexistente |
| 409 | application/problem+json → ProblemDetail | Evento cerrado, cambio concurrente o falta confirmacion de cascada |
| 500 | application/problem+json → ProblemDetail | Fallo de persistencia; si falla la limpieza posterior, el invitado ya fue retirado |

### 23. `POST /api/events/{id}/invitations/send`
Envía invitaciones por correo
Síncrono, solo PUBLISHED, autenticado y con CSRF. Omitir guestIds selecciona todos. Resultado individual, sin reintentos; SENT significa aceptado por el proveedor, no entregado. Corte tras tres fallos consecutivos de proveedor o al agotar cuota diaria. Quien ya respondió no recibe correo. El envío y reenvío manual siguen disponibles y comparten reservas y cuotas con el envío automático.
**operationId:** `send`
**Petición:** application/json → SendInvitationsRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → SendInvitationsResponse | Resultado por invitado y cuota final; Cache-Control: no-store |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | Sin sesión |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido |
| 404 | application/problem+json → ProblemDetail | Evento ajeno o inexistente, o invitado ajeno |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Evento no publicado o cambio concurrente |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Lote vacío, ids repetidos o máximo superado |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 24. `POST /api/events/{id}/invitations/whatsapp-links`
Genera enlaces de WhatsApp
Solo PUBLISHED, autenticado y con CSRF. No escribe datos ni confirma envío. Sin guestIds selecciona todos. Texto en español, URL máxima conservadora de 2000 caracteres; READY o SKIPPED por invitado. La respuesta contiene credenciales: no registrar ni cachear. Abrir de uno en uno tras un gesto del usuario.
**operationId:** `generate`
**Petición:** application/json → WhatsAppLinksRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → WhatsAppLinksResponse | Enlaces y textos o motivos de salto; no-store exacto |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | Sin sesión |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido |
| 404 | application/problem+json → ProblemDetail | Evento ajeno, inexistente o invitado ajeno |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Evento no publicado |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Lista vacía, repetidos o máximo superado |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 25. `POST /api/events/{id}/invitations/whatsapp-sent`
Confirma el envío por WhatsApp
Declaración del anfitrión, sin enviar mensajes ni exigir generación previa. Solo PUBLISHED; idempotente. Completa canal/fecha en OPENED sin envío previo y conserva OPENED. Si el evento deja de estar publicado durante el lote devuelve 409 aunque haya marcas previas; no hay rollback.
**operationId:** `confirm`
**Petición:** application/json → WhatsAppSentRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → WhatsAppSentResponse | Resultado por invitado, no-store exacto |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o mal formado |
| 401 | application/problem+json → ProblemDetail | Sin sesión |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido |
| 404 | application/problem+json → ProblemDetail | Evento ajeno, inexistente o id de invitado ajeno en la selección inicial |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Evento no publicado, incluso a mitad de lote |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Lista ausente, vacía, repetida o máximo superado |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 26. `PUT /api/events/{id}/online-access`
Reemplaza el acceso en linea de un evento online
Solo permitido mientras el evento esta en DRAFT y su modalidad es ONLINE.
**operationId:** `replaceOnlineAccess`
**Petición:** application/json → OnlineAccessRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventResponse | Acceso en linea reemplazado. Devuelve el evento completo, sin filtrar por LinkVisibility: es la vista del anfitrion. |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | Sin sesión válida o credenciales incorrectas. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido, o acción prohibida. |
| 404 | application/problem+json → ProblemDetail | No existe ningun evento con ese id. |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | El evento no esta en DRAFT. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Configuración inválida. En FIXED_DATE, HOURS_BEFORE requiere hora de inicio. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 27. `GET /api/events/{id}/public-invitation`
Consulta el enlace público, también si quedó inerte al cerrar el evento

**operationId:** `get`
**Petición:** sin cuerpo documentado
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → PublicInvitationResponse | Intención y enlace, null antes de publicar o desactivado |
| 401 | application/problem+json → ProblemDetail | Sin sesión |
| 404 | application/problem+json → ProblemDetail | Evento inexistente o ajeno |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 28. `PUT /api/events/{id}/public-invitation`
Cambia la intención en borrador o activa/revoca el enlace publicado

**operationId:** `put`
**Petición:** application/json → PublicInvitationRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → PublicInvitationResponse | Intención y enlace, null antes de publicar o desactivado |
| 400 | application/problem+json → ProblemDetail | Cuerpo inválido |
| 401 | application/problem+json → ProblemDetail | Sin sesión |
| 403 | application/problem+json → ProblemDetail | CSRF inválido |
| 404 | application/problem+json → ProblemDetail | Evento inexistente o ajeno |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Evento cerrado o cambio concurrente de estado |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 29. `POST /api/events/{id}/publish`
Publica un evento
Transicion DRAFT → PUBLISHED. Precondiciones: venue u onlineAccess segun modalidad, y al menos dos opciones de respuesta en FIXED_DATE. DATE_POLL publica las candidatas y su plazo, sin fecha definitiva. Tras confirmar la escritura se programa el envío automático a los invitados elegibles con correo. El 200 confirma la publicación; el correo se procesa en segundo plano y puede no enviarse.
**operationId:** `publishEvent`
**Petición:** sin cuerpo documentado
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventResponse | Evento publicado. |
| 401 | application/problem+json → ProblemDetail | Sin sesión válida o credenciales incorrectas. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido, o acción prohibida. |
| 404 | application/problem+json → ProblemDetail | No existe ningun evento con ese id. |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | El evento no esta en DRAFT y no puede publicarse. |
| 422 | application/problem+json → ProblemDetail | Publicación incompleta o HOURS_BEFORE sin hora de inicio en FIXED_DATE. |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 30. `PUT /api/events/{id}/response-deadline`
Cambia el plazo de respuesta
En DRAFT se puede modificar. En PUBLISHED, fecha fija exige estar antes del inicio (antes del día si no hay hora). DATE_POLL permite editar también publicado y exige plazo. Sesión y CSRF.
**operationId:** `changeResponseDeadline`
**Petición:** application/json → ChangeResponseDeadlineRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventResponse | Plazo actualizado |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | Sin sesion |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o invalido |
| 404 | application/problem+json → ProblemDetail | Evento inexistente o ajeno |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Estado o instante no permiten el cambio, o cambio concurrente |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Plazo posterior al inicio conocido o plazo ausente en DATE_POLL. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 31. `PUT /api/events/{id}/response-options`
Reemplaza las opciones de respuesta de un evento
Sustituye la lista completa en DRAFT o PUBLISHED. En PUBLISHED no se puede eliminar una opcion con respuestas ni cambiar su countsAsAttendance. Para conservar el id, envialo de vuelta; una opcion sin id se crea como nueva. allowResponseChange y responseDeadline se gestionan a traves de PUT /api/events/{id}.
**operationId:** `replaceResponseOptions`
**Petición:** application/json → ReplaceResponseOptionsRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventResponse | Opciones reemplazadas. Devuelve el evento completo. |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | Sin sesión válida o credenciales incorrectas. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido, o acción prohibida. |
| 404 | application/problem+json → ProblemDetail | No existe ningun evento con ese id. |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Evento cerrado, conflicto de version o intento de eliminar una opcion con respuestas o cambiar su countsAsAttendance en PUBLISHED. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | La peticion viola una regla de negocio: numero de opciones fuera de 2-5, ninguna opcion cuenta como asistencia, etiquetas vacias o duplicadas, o un id de opcion que no pertenece al evento. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 32. `PUT /api/events/{id}/venue`
Reemplaza la ubicacion de un evento presencial
Solo permitido mientras el evento esta en DRAFT y su modalidad es IN_PERSON.
**operationId:** `replaceVenue`
**Petición:** application/json → VenueRequest
**Parámetros:** `id` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventResponse | Ubicacion reemplazada. Devuelve el evento completo. |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o inválido, parámetro inválido o token de autenticación inválido, según la operación. |
| 401 | application/problem+json → ProblemDetail | Sin sesión válida o credenciales incorrectas. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido, o acción prohibida. |
| 404 | application/problem+json → ProblemDetail | No existe ningun evento con ese id. |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | El evento no esta en DRAFT. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Falta nombre o dirección, coordenadas incompletas o fuera de rango, o identificador externo vacío. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 33. `GET /api/invitations/join/{joinToken}`
Vista previa para darse de alta por enlace
Vista previa sin datos privados. canJoin indica si hay plaza para una participación nueva. acceptsResponses indica si la ventana admite respuestas de participaciones existentes. Si la cookie acredita un invitado del enlace público, la vista permite recuperar su enlace.
**operationId:** `get_1`
**Petición:** sin cuerpo documentado
**Parámetros:** `joinToken` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → PublicJoinPreviewResponse | Vista pública sin datos personales |
| 404 | application/problem+json → ProblemDetail | Enlace desconocido, desactivado, revocado o borrador |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 34. `POST /api/invitations/join/{joinToken}`
Inscripción pública y respuesta en una petición
Registra la selección completa y, si corresponde, crea una cuenta pendiente y vincula al invitado. Actualizar una participación existente no ocupa plaza. El correo sin credencial solo permite un acuse. Una cuenta activa vinculada exige su propia sesión. Toda escritura con sesión requiere CSRF.
**operationId:** `post`
**Petición:** application/json → PublicJoinRequest
**Parámetros:** `joinToken` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → ParticipationReceipt | Respuesta registrada o repetición válida. Solo devuelve enlace personal si la cookie ya acredita esa misma participación. |
| 201 | application/json → PublicJoinCreated | Alta y respuesta registradas. Devuelve enlace personal nuevo y cookie HttpOnly. |
| 400 | application/problem+json → ProblemDetail | Cuerpo ausente o ilegible |
| 401 | application/problem+json → ProblemDetail | La escritura exige iniciar sesión en la cuenta correspondiente. Código PARTICIPANT_AUTHENTICATION_REQUIRED. |
| 403 | application/problem+json → ProblemDetail | Petición con sesión y CSRF ausente o inválido. |
| 404 | application/problem+json → ProblemDetail | Enlace no disponible |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Inscripción o respuesta cerrada, cupo agotado para una inscripción nueva, respuesta no editable, revisión obsoleta, conflicto concurrente o de identidad. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Datos o selección inválidos. No se registra el alta ni la respuesta. |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 35. `GET /api/invitations/{token}`
Consulta una invitacion
Sin sesion ni CSRF. Publicado, cancelado y finalizado devuelven 200. Borrador y token desconocido devuelven el mismo 404. Solo un evento publicado puede mostrar acceso online o registrar la primera apertura. DATE_POLL muestra candidatas y revisión. Tras vencer el plazo, el GET personal incluye los votos de la ronda vigente. Cache-Control: no-store.
**operationId:** `get_2`
**Petición:** sin cuerpo documentado
**Parámetros:** `token` (path, obligatorio): Credencial del enlace individual

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → InvitationResponse | Vista de invitación sin contactos ni tokens |
| 404 | application/problem+json → ProblemDetail | Invitacion no disponible |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 36. `PUT /api/invitations/{token}/availability`
Registra disponibilidad para la ronda actual
Solo DATE_POLL publicado dentro del plazo. Una lista vacía indica ninguna candidata. Si la petición incluye sesión autenticada, se exige CSRF. Una cuenta activa vinculada exige su propia sesión para escribir. El correo tiene prioridad sobre el enlace para elegir la participación. Si el enlace no acredita la participación elegida, se devuelve solo un acuse.
**operationId:** `availability`
**Petición:** application/json → RecordAvailabilityRequest
**Parámetros:** `token` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → InvitationResponse o ParticipationReceipt | Vista personal si la credencial acredita la participación. Acuse si solo se autoriza registrar la respuesta. |
| 400 | application/problem+json → ProblemDetail | JSON inválido |
| 401 | application/problem+json → ProblemDetail | La escritura exige iniciar sesión en la cuenta correspondiente. Código PARTICIPANT_AUTHENTICATION_REQUIRED. |
| 403 | application/problem+json → ProblemDetail | Petición con sesión y CSRF ausente o inválido. |
| 404 | application/problem+json → ProblemDetail | Invitación no disponible |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Tipo, estado, plazo, cambio no permitido o STALE_POLL_REVISION. Recarga las candidatas antes de volver a enviar. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Revisión o candidatas inválidas |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 37. `GET /api/invitations/{token}/calendar`
Descarga el calendario del evento
FIXED_DATE: inicio en fecha u hora local; fin expreso cuando es representable con la misma precisión. Las precisiones mixtas conservan el fin disponible en la descripción. CANCELLED y DATE_POLL dan 409. FINISHED de fecha fija permite 200 sin sala. Borrador y token desconocido dan el mismo 404.
**operationId:** `calendar`
**Petición:** sin cuerpo documentado
**Parámetros:** `token` (path, obligatorio): 

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | text/calendar → string | Archivo event.ics |
| 404 | application/problem+json → ProblemDetail | Invitacion no disponible |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Evento cancelado o sin fecha definitiva |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |

### 38. `PUT /api/invitations/{token}/response`
Registra o sustituye las opciones elegidas en fecha fija
Solo FIXED_DATE publicado, hasta el plazo inclusivo y antes del fin. El PUT sustituye todas las selecciones. Los cambios requieren permiso. DATE_POLL devuelve 409; la disponibilidad se incorpora por separado. El campo anterior comment se acepta solo ausente, nulo o en blanco; con texto devuelve RESPONSE_COMMENT_REMOVED. Publica los comentarios en el muro. Si la petición incluye sesión autenticada, se exige CSRF. Una cuenta activa vinculada exige su propia sesión para escribir. El correo tiene prioridad sobre el enlace para elegir la participación. Si el enlace no acredita la participación elegida, se devuelve solo un acuse.
**operationId:** `respond`
**Petición:** application/json → RecordGuestResponseRequest
**Parámetros:** `token` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → InvitationResponse o ParticipationReceipt | Vista personal si la credencial acredita la participación. Acuse si solo se autoriza registrar la respuesta. |
| 400 | application/problem+json → ProblemDetail | JSON inválido o ambos formatos de selección presentes |
| 401 | application/problem+json → ProblemDetail | La escritura exige iniciar sesión en la cuenta correspondiente. Código PARTICIPANT_AUTHENTICATION_REQUIRED. |
| 403 | application/problem+json → ProblemDetail | Petición con sesión y CSRF ausente o inválido. |
| 404 | application/problem+json → ProblemDetail | Invitacion no disponible |
| 406 | application/problem+json → ProblemDetail | El formato solicitado en Accept no se puede devolver. |
| 409 | application/problem+json → ProblemDetail | Estado, tipo, plazo, fin, cambios no permitidos o STALE_SCHEDULE. Ante STALE_SCHEDULE, recargar la invitación y permitir revisar el horario antes de enviar de nuevo. |
| 415 | application/problem+json → ProblemDetail | Content-Type no admitido. |
| 422 | application/problem+json → ProblemDetail | Selección inválida, correo inválido o campo comment retirado (RESPONSE_COMMENT_REMOVED). |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno con detalle saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 39. `GET /api/events/{id}/comments`
Consulta el muro del evento

**operationId:** `listHost`
**Petición:** sin cuerpo documentado
**Parámetros:** `id` (path, obligatorio), `limit` (query, opcional), `cursor` (query, opcional)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventCommentPageResponse | Primero los comentarios más recientes. |
| 400 | application/problem+json → ProblemDetail | Formato o parámetros inválidos. |
| 404 | application/problem+json → ProblemDetail | Evento, invitación o comentario no localizado para el solicitante. |
| 500 | application/problem+json → ProblemDetail | Fallo interno saneado. |
| 401 | application/problem+json → ProblemDetail | Sesión requerida. |

### 40. `POST /api/events/{id}/comments`
Publica texto en el muro

**operationId:** `postHost`
**Petición:** application/json → EventCommentRequest
**Parámetros:** `id` (path, obligatorio), `Idempotency-Key` (header, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventCommentResponse | Reintento idéntico. |
| 201 | application/json → EventCommentResponse | Comentario creado. |
| 409 | application/problem+json → ProblemDetail | WALL_READ_ONLY, COMMENT_IDEMPOTENCY_CONFLICT o COMMENT_DELETED. |
| 415 | application/problem+json → ProblemDetail | Tipo de contenido no admitido. |
| 422 | application/problem+json → ProblemDetail | INVALID_TEXT. |
| 400 | application/problem+json → ProblemDetail | Formato o parámetros inválidos. |
| 404 | application/problem+json → ProblemDetail | Evento, invitación o comentario no localizado para el solicitante. |
| 500 | application/problem+json → ProblemDetail | Fallo interno saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |
| 401 | application/problem+json → ProblemDetail | Sesión requerida. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido. |
| 429 | application/problem+json → ProblemDetail | Límite existente de frecuencia del muro (COMMENT_RATE_LIMIT). Límite operativo temporal (OPERATION_RATE_LIMITED). |

### 41. `DELETE /api/events/{id}/comments/{commentId}`
Elimina cualquier comentario del evento propio

**operationId:** `deleteHost`
**Petición:** sin cuerpo documentado
**Parámetros:** `id` (path, obligatorio), `commentId` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 204 | sin cuerpo documentado | Comentario eliminado. |
| 409 | application/problem+json → ProblemDetail | WALL_READ_ONLY. |
| 400 | application/problem+json → ProblemDetail | Formato o parámetros inválidos. |
| 404 | application/problem+json → ProblemDetail | Evento, invitación o comentario no localizado para el solicitante. |
| 500 | application/problem+json → ProblemDetail | Fallo interno saneado. |
| 401 | application/problem+json → ProblemDetail | Sesión requerida. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido. |

### 42. `GET /api/invitations/{token}/comments`
Consulta el muro del evento

**operationId:** `listGuest`
**Petición:** sin cuerpo documentado
**Parámetros:** `token` (path, obligatorio), `limit` (query, opcional), `cursor` (query, opcional)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventCommentPageResponse | Primero los comentarios más recientes. |
| 400 | application/problem+json → ProblemDetail | Formato o parámetros inválidos. |
| 404 | application/problem+json → ProblemDetail | Evento, invitación o comentario no localizado para el solicitante. |
| 500 | application/problem+json → ProblemDetail | Fallo interno saneado. |

### 43. `POST /api/invitations/{token}/comments`
Publica texto en el muro
Si la petición incluye sesión autenticada, se exige CSRF. Una cuenta activa vinculada exige su propia sesión para escribir.
**operationId:** `postGuest`
**Petición:** application/json → EventCommentRequest
**Parámetros:** `token` (path, obligatorio), `Idempotency-Key` (header, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventCommentResponse | Reintento idéntico. |
| 201 | application/json → EventCommentResponse | Comentario creado. |
| 400 | application/problem+json → ProblemDetail | Formato o parámetros inválidos. |
| 401 | application/problem+json → ProblemDetail | La escritura exige iniciar sesión en la cuenta correspondiente. Código PARTICIPANT_AUTHENTICATION_REQUIRED. |
| 403 | application/problem+json → ProblemDetail | Petición con sesión y CSRF ausente o inválido. |
| 404 | application/problem+json → ProblemDetail | Evento, invitación o comentario no localizado para el solicitante. |
| 409 | application/problem+json → ProblemDetail | WALL_READ_ONLY, COMMENT_IDEMPOTENCY_CONFLICT o COMMENT_DELETED. |
| 415 | application/problem+json → ProblemDetail | Tipo de contenido no admitido. |
| 422 | application/problem+json → ProblemDetail | INVALID_TEXT. |
| 429 | application/problem+json → ProblemDetail | Límite existente de frecuencia del muro (COMMENT_RATE_LIMIT). Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Fallo interno saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 44. `DELETE /api/invitations/{token}/comments/{commentId}`
Elimina un comentario propio
Si la petición incluye sesión autenticada, se exige CSRF. Una cuenta activa vinculada exige su propia sesión para escribir.
**operationId:** `deleteGuest`
**Petición:** sin cuerpo documentado
**Parámetros:** `token` (path, obligatorio), `commentId` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 204 | sin cuerpo documentado | Comentario eliminado. |
| 400 | application/problem+json → ProblemDetail | Formato o parámetros inválidos. |
| 401 | application/problem+json → ProblemDetail | La escritura exige iniciar sesión en la cuenta correspondiente. Código PARTICIPANT_AUTHENTICATION_REQUIRED. |
| 403 | application/problem+json → ProblemDetail | Petición con sesión y CSRF ausente o inválido. |
| 404 | application/problem+json → ProblemDetail | Evento, invitación o comentario no localizado para el solicitante. |
| 409 | application/problem+json → ProblemDetail | WALL_READ_ONLY. |
| 500 | application/problem+json → ProblemDetail | Fallo interno saneado. |

### 45. `GET /api/participations`
Lista las participaciones de la sesión
Devuelve eventos con un invitado vinculado. Solo contiene la respuesta propia vigente, sin votos de terceros ni credenciales de reunión.
**operationId:** `listParticipations`
**Petición:** sin cuerpo documentado

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → ParticipationSummaryResponse[] | Lista de participaciones propias ordenadas por identificador. |
| 401 | application/problem+json → ProblemDetail | Sesión ausente, expirada o inválida. |
| 406 | application/problem+json → ProblemDetail | Representación no aceptable. |
| 500 | application/problem+json → ProblemDetail | Error interno saneado. |

### 46. `GET /api/participations/{eventId}`
Consulta una participación propia
Misma vista que el enlace individual, con votos de la ronda vigente después del plazo inclusivo. No registra apertura.
**operationId:** `getParticipation`
**Petición:** sin cuerpo documentado
**Parámetros:** `eventId` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → ParticipationDetailResponse | Detalle de la participación propia. |
| 401 | application/problem+json → ProblemDetail | Sesión ausente, expirada o inválida. |
| 404 | application/problem+json → ProblemDetail | Evento inexistente, ajeno, borrador o participación eliminada. |
| 406 | application/problem+json → ProblemDetail | Representación no aceptable. |
| 500 | application/problem+json → ProblemDetail | Error interno saneado. |

### 47. `PUT /api/participations/{eventId}/response`
Registra o modifica una respuesta propia
La sesión selecciona al invitado vinculado. Usa scheduleVersion en fecha fija o pollRevision en una consulta. La respuesta actualizada no incluye votos de terceros.
**operationId:** `respondParticipation`
**Petición:** application/json → ParticipationSelectionRequest
**Parámetros:** `eventId` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → ParticipationDetailResponse | Detalle de la participación propia. |
| 400 | application/problem+json → ProblemDetail | Entrada JSON o parámetros inválidos. |
| 401 | application/problem+json → ProblemDetail | Sesión ausente, expirada o inválida. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido. |
| 404 | application/problem+json → ProblemDetail | Evento inexistente, ajeno, borrador o participación eliminada. |
| 406 | application/problem+json → ProblemDetail | Representación no aceptable. |
| 409 | application/problem+json → ProblemDetail | Tipo, estado, plazo, edición o concurrencia incompatibles. Incluye STALE_SCHEDULE o STALE_POLL_REVISION si la planificación está obsoleta. |
| 415 | application/problem+json → ProblemDetail | Tipo de contenido no admitido. |
| 422 | application/problem+json → ProblemDetail | Entrada de negocio inválida. |
| 429 | application/problem+json → ProblemDetail | Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Error interno saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 48. `GET /api/participations/{eventId}/calendar`
Descarga el calendario como invitado
Aplica la misma visibilidad de reunión y ubicación que el enlace personal. No registra apertura.
**operationId:** `getParticipationCalendar`
**Petición:** sin cuerpo documentado
**Parámetros:** `eventId` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | text/calendar → binario | Archivo iCalendar con los datos visibles para el invitado. |
| 401 | application/problem+json → ProblemDetail | Sesión ausente, expirada o inválida. |
| 404 | application/problem+json → ProblemDetail | Evento inexistente, ajeno, borrador o participación eliminada. |
| 406 | application/problem+json → ProblemDetail | Representación no aceptable. |
| 409 | application/problem+json → ProblemDetail | Evento cancelado o tipo DATE_POLL. |
| 500 | application/problem+json → ProblemDetail | Error interno saneado. |

### 49. `GET /api/participations/{eventId}/comments`
Consulta el muro de la participación
Reutiliza la paginación del muro de invitados.
**operationId:** `listParticipationComments`
**Petición:** sin cuerpo documentado
**Parámetros:** `eventId` (path, obligatorio), `limit` (query, opcional), `cursor` (query, opcional)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventCommentPageResponse | Página del muro. |
| 400 | application/problem+json → ProblemDetail | Entrada JSON o parámetros inválidos. |
| 401 | application/problem+json → ProblemDetail | Sesión ausente, expirada o inválida. |
| 404 | application/problem+json → ProblemDetail | Evento inexistente, ajeno, borrador o participación eliminada. |
| 500 | application/problem+json → ProblemDetail | Error interno saneado. |

### 50. `POST /api/participations/{eventId}/comments`
Publica como el invitado vinculado
Conserva el autor, la idempotencia y el límite compartidos con el enlace individual.
**operationId:** `postParticipationComment`
**Petición:** application/json → EventCommentRequest
**Parámetros:** `eventId` (path, obligatorio), `Idempotency-Key` (header, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 200 | application/json → EventCommentResponse | Repetición de la misma publicación. |
| 201 | application/json → EventCommentResponse | Comentario publicado. |
| 400 | application/problem+json → ProblemDetail | Entrada JSON o parámetros inválidos. |
| 401 | application/problem+json → ProblemDetail | Sesión ausente, expirada o inválida. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido. |
| 404 | application/problem+json → ProblemDetail | Evento inexistente, ajeno, borrador o participación eliminada. |
| 409 | application/problem+json → ProblemDetail | Muro de solo lectura o conflicto de idempotencia. |
| 415 | application/problem+json → ProblemDetail | Tipo de contenido no admitido. |
| 422 | application/problem+json → ProblemDetail | Entrada de negocio inválida. |
| 429 | application/problem+json → ProblemDetail | Límite existente de frecuencia del muro (COMMENT_RATE_LIMIT). Límite operativo temporal (OPERATION_RATE_LIMITED). |
| 500 | application/problem+json → ProblemDetail | Error interno saneado. |
| 503 | application/problem+json → ProblemDetail | Operación deshabilitada o pendiente de configuración (OPERATION_DISABLED). |

### 51. `DELETE /api/participations/{eventId}/comments/{commentId}`
Elimina un comentario propio
Puede eliminar comentarios propios publicados desde el enlace individual.
**operationId:** `deleteParticipationComment`
**Petición:** sin cuerpo documentado
**Parámetros:** `eventId` (path, obligatorio), `commentId` (path, obligatorio)

| HTTP | Respuesta / esquema | Descripción |
|---|---|---|
| 204 | sin cuerpo documentado | Comentario eliminado. |
| 400 | application/problem+json → ProblemDetail | Entrada JSON o parámetros inválidos. |
| 401 | application/problem+json → ProblemDetail | Sesión ausente, expirada o inválida. |
| 403 | application/problem+json → ProblemDetail | CSRF ausente o inválido. |
| 404 | application/problem+json → ProblemDetail | Participación no disponible o comentario ajeno o inexistente. |
| 409 | application/problem+json → ProblemDetail | Muro de solo lectura. |
| 500 | application/problem+json → ProblemDetail | Error interno saneado. |
