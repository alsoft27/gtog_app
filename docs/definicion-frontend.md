# Definición funcional frontend

## Actores y navegación
Una cuenta puede organizar eventos y participar en otros. La identidad autenticada prevalece al responder. Los enlaces públicos permiten participar sin cuenta. Escritorio usa la cabecera de Mis eventos y móvil la cabecera compacta con navegación inferior. Las páginas públicas y las de autenticación usan navegación pública. `/r/:token`, `/j/:joinToken`, `/verify-email` y `/reset-password` respetan los enlaces del backend.

El alcance funcional del primer MVP quedó aprobado el 2 de diciembre de 2026. La validación incluye la edición publicada, el muro de texto y los correos transaccionales del backend.

## F01 Cuenta, acceso y perfil

El titular aprobó definitivamente el flujo de cuenta del bloque 8.2 tras la revisión funcional y visual con el backend actualizado.

- El registro solicita nombre y correo. El 202 vacío muestra una confirmación neutral para revisar el buzón. El reenvío público pide el correo y muestra un mensaje uniforme tras el 204 vacío. Se ofrece desde registro, la confirmación de cuenta pendiente y los estados explícitos de activación. Ambas pantallas ofrecen acceso al login habitual, que solo muestra las acciones de acceso, registro y recuperación.
- El enlace de activación retira el fragmento al abrirse y conserva el token en memoria. La consulta previa obtiene el nombre editable y el correo de solo lectura. El formulario pide contraseña y confirmación. Al enviarlo se incluye el nombre definitivo y la zona IANA del navegador, con `UTC` si no está disponible. Con 422 se conserva el token para corregir y reintentar. Con 400 se ofrece el reenvío y el login. Tras el 200 vacío se confirma la activación y se ofrece iniciar sesión.
- El login utiliza correo y contraseña. El 401 muestra el mismo mensaje para credenciales incorrectas, cuenta pendiente o inexistente. Los guards privados comprueban la sesión. El perfil sigue siendo de solo lectura.
- La recuperación usa una confirmación neutra y un token en el fragmento. Activación y recuperación exigen coincidencia de contraseñas, un mínimo de 8 unidades UTF-16 y un máximo de 72 bytes UTF-8. El restablecimiento exige volver a iniciar sesión tras el 200 vacío.

Si se abre una ruta protegida sin sesión, la guarda envía a acceso y el inicio de sesión lleva a `/events`. Se puede volver a abrir el enlace original una vez autenticado. La recuperación automática de ese destino es una mejora futura del frontend.

## F02 Dashboard

Mis eventos abre Organizo en `/events`. Participo se abre con `/events?tab=participo`. Ambas vistas ofrecen Crear evento.

**Organizo.** GET listado sin paginación del servidor. Tarjetas de eventos y filtros locales por estado/tipo; indicadores basados en `totalGuests`, `answered`, `pending`, `attending`. No calcular asistentes de DATE_POLL con votos; presentar disponibilidad separada. Estados DRAFT (retomar), PUBLISHED (seguimiento), CANCELLED (lectura), FINISHED (lectura si llega). La transición automática a FINISHED sigue pendiente en el backend. El dashboard conserva el estado informado y muestra las fechas con la precisión disponible. Al ordenar por inicio, las fechas sin hora quedan después de las horas conocidas del mismo día y las consultas quedan al final. Fecha por definir no tiene inicio definitivo. Vacío con acceso a la creación para el anfitrión autenticado.

**Participo.** La pestaña carga las participaciones de la cuenta al abrirse. Tarjetas con título, anfitrión si está disponible, estado, modalidad, planificación y respuesta vigente. Los filtros de estado, tipo, búsqueda y orden también se aplican aquí. Se incluyen finalizados y cancelados. El backend indica `PENDING` y `ANSWERED`. «Pendiente de responder» cubre participaciones sin respuesta vigente y una disponibilidad explícita sin fechas cuenta como registrada. «Ver evento» abre `/participations/:eventId`, donde se reutilizan la vista personal y los permisos del servidor. El calendario usa la acción autorizada del detalle autenticado.

## F03 Crear evento
Tres etapas aprobadas y pantalla de éxito. En configuración se piden título, descripción, zona IANA, modalidad y ubicación o acceso, seguidos del tipo temporal, respuestas y plazo. En presencial se pide el nombre del lugar y la dirección postal. Las indicaciones son opcionales. Los metadatos técnicos de una ubicación existente se conservan si el lugar y la dirección siguen siendo los mismos. Si cambia cualquiera de ellos, el guardado descarta las coordenadas y el identificador anteriores. En línea, el anfitrión elige Google Meet, Microsoft Teams, Zoom, Webex, Discord u otra plataforma con nombre personalizado. El selector parte sin opción marcada y el enlace HTTP(S) se introduce en un campo independiente. Se mantienen sala, contraseña, instrucciones y visibilidad, con `hoursBefore` solo cuando aplica.

En invitados se incorporan filas con nombre y correo o teléfono, se pueden corregir antes de guardarlas y se configura la intención del enlace público. El teléfono se introduce con selector de país y prefijo más número. En la última etapa se revisa y publica. El borrador conserva su ID y se reconcilian las filas persistidas. Si hay invitados con correo, el último paso y la confirmación informan del intento de envío automático. La publicación confirmada ofrece Gestionar evento y conserva el acceso autorizado a los enlaces. El backend programa los correos en segundo plano tras la escritura y opera de mejor esfuerzo.

| Regla | FIXED_DATE | DATE_POLL |
|---|---|---|
| Fechas | fecha de inicio obligatoria, hora de inicio opcional y fecha/hora de fin opcionales. Sin valores automáticos | 2–10 candidatas distintas por defecto, cada una con fecha obligatoria y hora de inicio opcional. Sin fin |
| Respuesta | 2–5 opciones libres; por defecto Asisto/No asisto | disponibilidad múltiple o ninguna |
| Configuración | countsAsAttendance, allowResponseChange=true por defecto | sin opciones de asistencia |
| Plazo | opcional, no posterior al inicio | obligatorio, sin comparación con inicio inexistente |
| Tipo | inmutable tras creación | inmutable tras creación |

El fin puede tener fecha sin hora. La hora de fin requiere fecha de fin y las 00:00 se conservan cuando se indican expresamente. En fecha definida, «Horas antes» exige hora de inicio. Si se elimina esa hora con la opción seleccionada, el asistente conserva la selección y pide corregirla antes de guardar o publicar.

## F04 Gestión y edición
En `/events/:id/manage`, el anfitrión consulta el evento y accede por secciones a las respuestas o fechas, al plazo, a los invitados y a la inscripción pública. El borrador remite al asistente para editar sus datos generales. El listado de invitados permite buscar por nombre, correo o teléfono y filtrar por origen. `CANCELLED` y `FINISHED` se consultan en modo de lectura.

Datos generales y lugar o conexión se editan en DRAFT y PUBLISHED. El tipo se conserva y la modalidad solo cambia en borrador. Desde un publicado, «Editar evento» abre un formulario único y vuelve al detalle al guardar. FIXED_DATE admite cambiar fecha, hora y zona, incluso tras el inicio, mientras siga publicado. Si el servidor pide confirmación, el anfitrión decide si elimina todas las respuestas, incluidas las recibidas hasta aplicar el cambio. Se conservan invitados, opciones, enlaces e historial de envíos. DATE_POLL conserva zona, candidatas y ronda al editar datos generales. Editar opciones FIXED_DATE DRAFT/PUBLISHED sin borrar opciones usadas ni modificar su countsAsAttendance si usadas. Editar candidatas DATE_POLL DRAFT/PUBLISHED enviando lista completa e IDs existentes y revisión; advertir antes de cambios que invalidan votos, no para mero reordenamiento. No extender plazo automáticamente ni enviar notificaciones por cambio. Plazo FIXED_DATE en borrador/publicado antes de inicio; DATE_POLL borrador/publicado obligatorio incluso si vencido. Edición de invitados DRAFT/PUBLISHED; conservar identidad y token. Eliminar con confirmación; si respuesta existe, confirmar explícitamente su eliminación y enviar confirmDeleteResponse=true. Cancelar solo PUBLISHED, irreversible, confirmación y motivo opcional conforme contrato; lectura después. No ofrecer selección de fecha definitiva ni completar evento.

Desde Organizo y la gestión del evento, el anfitrión puede eliminar definitivamente un evento propio en cualquiera de sus cuatro estados. La papelera abre un diálogo que explica qué datos se perderán y pide una sola confirmación. El evento sigue visible hasta recibir el resultado. Con un 204 se actualizan las métricas de Organizo y, desde Gestión, se vuelve al dashboard. Cancelar un evento conserva su flujo.


En un evento publicado, el alta individual y el lote muestran un aviso cuando los nuevos invitados tienen correo. La confirmación del alta acredita solo la escritura. El backend intenta enviar invitaciones exclusivamente a los nuevos invitados elegibles.

## F05 Invitados y convocatoria
Alta individual o lote atómico (por defecto 100/petición, 500/evento); errores por índice de base cero, destacar fila sin perder contenido. Duplicados se validan en servidor. Prefijo internacional explícito y normalización E.164 del backend. Mostrar enlace individual de invitationPath únicamente a quien corresponda; copiar no envía. Seleccionar canal por invitado; email solo HOST elegible publicado y sin respuesta, WhatsApp si teléfono y estado elegible conforme API. Mostrar resultados individuales, cuotas y razones. PUBLIC_LINK nunca recibe correo GTog aun tras editar. WhatsApp asistido: generar, abrir uno por gesto, confirmar manualmente; alternativa copiar mensaje. No fingir entrega ni confirmación automática.

## F06 Seguimiento
La comparativa es la primera sección de resultados. Fecha definida presenta cada opción personalizada, con porcentaje sobre invitados que respondieron y un aviso si quedan respuestas asociadas a opciones antiguas. La consulta presenta la fecha civil, el día de la semana, la hora disponible y el porcentaje sobre todos los invitados. Destaca máximos positivos y empates. Una respuesta sin disponibilidad cuenta como respuesta, aunque no añada votos a ninguna candidata. Si aún no hay respuestas, se muestran los recuentos y se omiten porcentajes.

GET dashboard de evento: totales, opciones, invitados con nombre, estado, canal, respuesta y enlace según DTO. Filtros locales, búsqueda, lista de pendientes. Para DATE_POLL usar availability.byCandidate y pendingGuests/unavailableGuests; separar votos vacíos de pendientes, usar ronda vigente. No contar candidatos como asistentes ni sumar votos como personas. Mostrar nombres como texto. Estado de invitación y respuesta son conceptos separados; SENT aceptada/marcada, OPENED apertura, no prueba entrega. Mostrar enlace público, cupo joined/limit/open proporcionados por servidor; no usar límite fijo de demo como fuente de verdad.

El panel de seguimiento se actualiza manualmente. Tras publicar o dar de alta a invitados con correo en un publicado, la confirmación consulta temporalmente el registro de los envíos de esa operación. La consulta termina al confirmar todos, al cumplirse diez segundos o al abandonar la pantalla. «Sin envío registrado» informa de la ausencia de registro, sin identificar el resultado de un trabajo automático. Las acciones manuales se mantienen y pueden recuperar los envíos cuando las cuotas y las reglas de elegibilidad lo permiten.

## F07 Alta pública `/j/:joinToken`
Una sola página presenta evento, planificación, ubicación o modalidad y el formulario de respuesta. Con sesión se muestra la cuenta. Sin sesión se pide el nombre cuando hace falta para un alta y se ofrece correo opcional para consultar los eventos y gestionar las respuestas. FIXED_DATE admite múltiples opciones y DATE_POLL admite múltiples candidatas o «Ninguna de las fechas». La página comienza con la selección vacía.

`acceptsResponses` señala la ventana y `canJoin` la posibilidad de alta. Con el cupo completo, una participación existente puede actualizarse si el servidor lo permite. El POST registra identidad y respuesta conjuntamente. El 201 devuelve enlace individual y cookie HttpOnly. Un 200 puede incluir enlace propio o un acuse sin enlace. La confirmación permite copiar la credencial autorizada cuando existe. El mensaje de activación es condicional. Con sesión se ofrece Mis eventos. Cancelados y finalizados pueden seguir visibles, y un enlace desconocido, revocado o de borrador recibe 404.

## F08 Invitación individual y participación autenticada

El detalle muestra información, respuesta propia y acciones según el acceso y la proyección. Permite aportar correo opcional en ambos tipos de respuesta individual. Con sesión, la identidad de cuenta prevalece. Un simple acuse confirma el registro y no muestra el detalle anterior. Una cuenta ajena recibe el rechazo del backend. Los detalles admiten cambios conforme a `canRespond` y `canChangeResponse`. Se mantienen la precisión civil, los avisos sobre opciones históricas y las acciones de reunión y calendario autorizadas.

Ante un 401 que requiere la cuenta del participante, el formulario conserva la selección y la revisión en memoria. Si existe correo esperado, se coteja con la sesión. Si el alta llega sin correo, solo puede continuar mediante un enlace individual autorizado por la cookie. Tras el login se reconsulta la planificación y el usuario confirma. Al cambiar la revisión, el usuario elige de nuevo.

La acción «Ver mapa» usa las coordenadas del servidor cuando son válidas y completas. Si faltan, Search Box busca por nombre y dirección, luego por dirección y finalmente por nombre si hace falta. Se omiten las consultas vacías y repetidas. Se usa el primer resultado con coordenadas válidas. Las búsquedas textuales son orientativas y «Cómo llegar» queda reservado a las coordenadas válidas del servidor. Toda imagen muestra el aviso de ubicación orientativa. La dirección original y las indicaciones permanecen visibles cuando la búsqueda o la imagen fallan. Los resultados de la búsqueda se usan temporalmente en la vista.

En el aviso de inicio de sesión, la primera tarjeta indica que la respuesta todavía no se ha registrado. Explica si la autenticación viene del correo indicado o del vínculo de la participación. La entrada a login conserva el flujo de continuación y su confirmación explícita. Si el alta no puede recuperar un enlace individual autorizado, ofrece Mis eventos.

Tras una escritura confirmada con correo y sin sesión, la confirmación y la invitación a activar la cuenta se presentan en tarjetas distintas. La activación es opcional y «Solicitar correo de activación» abre el reenvío público existente. La confirmación conserva el acceso autorizado al evento. Un acuse sin credencial muestra información general del evento y ninguna acción de acceso individual. En ambos estados se sitúan al final los detalles compactos.

## F09 Resultados de consulta
Solo cuando GET personal incluya `pollResults`. Vista inicial comparativa aprobada, matriz de nombres y candidatas con totales por fecha, alternativa por fecha. Paginación de columnas adaptable (2/3/5/10 como referencia v6) sin desbordar; mantener identidad de fechas por ID. `answered=false` pendiente; `answered=true` + [] ninguna; marcar disponibilidad sin confundir ambos. Usar revisión de servidor y nombres (pueden repetirse), nunca inventar IDs de votantes. No exponer votos en alta pública ni en FIXED_DATE. No anticipar cierre por reloj local o por haber respondido todos: el plazo es inclusivo y el aviso anticipado no cierra. No acción de elección definitiva.

## F10 Muro del evento

El anfitrión accede desde su detalle y el invitado desde el enlace individual o desde Participo. Una cuenta activa enlazada puede leer el muro mediante el enlace, y necesita su propia sesión para escribir. El muro funciona durante el borrador para su anfitrión, en publicado y finalizado para los participantes y en modo de consulta tras cancelar. Los permisos proceden de `canPost` y `canDelete`. Las publicaciones son independientes de las respuestas y la inscripción. El visitante del enlace de alta accede al muro desde su invitación individual una vez inscrito.

El muro presenta texto plano, autor, tipo, fecha, páginas por cursor y actualización manual. Publicar acepta hasta 500 puntos de código Unicode. El anfitrión puede moderar y el invitado puede eliminar lo propio cuando el servidor lo permite.

## Estados transversales
Carga, vacío, error recuperable, no encontrado genérico, sin permisos, conflicto, guardado pendiente, éxito y confirmación irreversible; no perder datos al alternar tema ni durante un error recuperable. Formularios con errores junto a control, foco en error, resumen de lote y bloqueo de doble submit. Los controles de demo nunca se implementan en producción.

Ante un límite o una suspensión operativa, el aviso explica cuándo volver a intentarlo si el servidor indica un plazo. El formulario o la selección permanecen disponibles y el usuario confirma cada intento. En un envío manual con resultado parcial, la convocatoria muestra los correos aceptados y las omisiones por separado. Los destinatarios omitidos por suspensión siguen seleccionados para un reintento explícito.

El asistente de creación, la edición de publicados y la gestión mantienen los cambios pendientes en memoria. Antes de salir avisan si se van a descartar. En gestión, el guardado actualiza la sección afectada y conserva los cambios pendientes de las demás. Al recargar por un conflicto se actualiza la referencia del servidor y se mantienen los valores locales editables para que el anfitrión los revise antes de guardar.

Tras un alta pública de resultado incierto, el invitado conserva los datos introducidos en la vista actual. Un enlace individual reconocido permite recuperar la invitación. Si el resultado no se puede confirmar, ofrece consultar el enlace autorizado o Mis eventos y evita repetir la escritura. Las consultas de estado usan GET.

Las consultas de fechas explican que «Horas antes» depende de un inicio definitivo y que responder con disponibilidad no confirma asistencia. El invitado recibe esa explicación cuando la API indica la configuración y todavía no entrega la sala. Un 401 de un muro autenticado sigue el flujo de sesión caducada. Los errores del muro de la invitación se muestran en la vista pública.
