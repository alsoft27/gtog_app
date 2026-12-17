# Criterios de aceptación verificables

Registrar por separado la evidencia técnica automatizada y la revisión manual. Los criterios conservan el resultado esperado de cada recorrido. Marcar como pendiente cualquier comprobación sin ejecutar. Usar fixtures ficticios y omitir tokens reales de los reportes. El titular aprobó el alcance funcional del primer MVP, incluidas las ampliaciones de edición publicada y muro social. La validación real de los correos transaccionales está registrada en la [referencia del backend](backend-reference/correos-transaccionales.md).

| ID | Caso | Resultado esperado |
|---|---|---|
| A01 | Primera visita con SO oscuro y sin preferencia | Claro, luna contorno; una pulsación oscurece y otra aclara, sin recargar ni perder inputs |
| A02 | Recargar con preferencia oscura; almacenamiento inválido/bloqueado | Restaura oscura si válida; claro si inválida, app usable |
| A03 | Pantallas 320/375/768/1280 px, teclado y zoom 200% | Logo exacto, espaciado homogéneo, sin desbordamiento de página, nav no tapa CTA; foco visible |
| A04 | Ruta pública directa con token | No login ni navegación anfitrión, no recursos privados solicitados, no referrer ni token en logs |
| A05 | GET me anónimo y POST login | 401 inicial normal y CSRF disponible. Login usa cookie y presenta el mismo error para cuenta pendiente, inexistente o credenciales incorrectas. |
| A06 | Registro, activación, recuperación y cierre de sesión | Registro envía nombre y correo y trata 202 vacío uniforme. Activación y recuperación retiran el fragmento, requieren confirmación explícita de contraseña, validan el mínimo de 8 unidades UTF-16 y el máximo de 72 bytes UTF-8, y conservan el token ante 422. Activación envía zona IANA o UTC y ofrece login después del 200 vacío. Recuperación exige nuevo login. Logout trata 204 vacío. |
| A07 | Reenvío público y enlace de activación inválido | Reenvío accesible desde registro, confirmación de cuenta pendiente y estados explícitos de activación, incluido enlace inválido. El login habitual conserva el mensaje genérico de credenciales. Incluye CSRF y muestra un mensaje uniforme con 204 vacío. Activación con 400 ofrece reenvío o login. |
| A08 | Forgot existente/no existente y 202 | Misma presentación sin enumerar cuentas |
| A09 | Listado y detalle del anfitrión | Listado con vacío, reintento, filtros y totales de API. Detalle con la estética del resumen, estado real, acciones según estado, invitados persistidos y enlace público solo cuando el evento está publicado y el servidor lo ofrece. Una lectura complementaria fallida conserva los datos generales visibles. |
| A10 | Configurar FIXED_DATE y ubicación presencial | Fecha de inicio independiente, horas y fin vacíos hasta que se indiquen, y lugar/dirección con indicaciones opcionales. Guardar, reabrir y publicar con solo fecha de inicio y ubicación textual. Admitir fin sin hora y medianoche explícita. Al editar, conservar metadatos del mismo lugar y descartarlos si cambia nombre o dirección. |
| A11 | Crear DATE_POLL online | 2–10 fechas distintas por defecto, hora de cada candidata opcional y borrable, plazo obligatorio. Plataforma seleccionada o personalizada y URL independiente. Sin inicio/fin definitivos ni opciones de asistencia. Icono neutro de videollamada junto al nombre en selector, resumen y detalle. Los cinco logotipos oficiales quedan pendientes. |
| A12 | Datos inválidos, modalidad cambiada | Validar campos y omitir el bloque de la otra modalidad. En fecha definida, deshabilitar «Horas antes» sin hora de inicio. Si ya estaba seleccionada, conservarla y bloquear guardado y publicación hasta corregirla. |
| A13 | Borrador + lote fallido y reintento | ID conservado, lote atómico, errors[index,code] ligado a fila; reintento no duplica |
| A14 | Volver atrás, editar, retomar borrador | IDs conservados, no POST de evento repetido; tipo no convertible |
| A15 | Revisar y publicar | Vista previa de ambos tipos con modalidad, precisión temporal, ubicación o conexión, opciones o candidatas y plazo. Invitados persistidos con contador, iniciales, contactos, estado vacío y expansión desde cinco. Si la inscripción está habilitada, mostrar el cupo del servidor y presentar el enlace tras publicar. Navegar a edición conservando los datos. POST publish separado y estado de error. |
| A16 | Editar datos generales según el estado del evento | DRAFT permite retomar la edición. PUBLISHED permite la edición descrita en A47 y A48. CANCELLED queda en lectura. Ante un 409 por un cambio de estado concurrente, recargar. |
| A17 | Opciones usadas en evento publicado | No eliminar ni cambiar countsAsAttendance de usadas; preservar ids y manejar conflicto |
| A18 | Candidatas cambio real vs reordenar | Confirmación si invalida; pollRevision correcto; cambio deja votos anteriores fuera, reorder conserva |
| A19 | Revisión obsoleta o candidata eliminada | 409, recarga y selección revisada por usuario, sin reenvío automático |
| A20 | Cambio de plazo FIXED antes y después del inicio y DATE_POLL vencido | El servidor autoriza la edición temporal del FIXED publicado. Mostrar un conflicto sin cambiar su estado. DATE_POLL requiere plazo y cambiar candidatas no lo amplía. |
| A21 | Invitados individuales y lote | Nombre + al menos un contacto HOST. Selector de país con bandera y prefijo buscable, España por defecto, prefijo recuperado, pegado internacional sin duplicación y teléfono vacío sin prefijo. Duplicados y límites tratados. |
| A22 | Editar y eliminar invitado respondido | Conserva token en edición. Confirmación explícita y query `confirmDeleteResponse=true` para borrar respuesta o disponibilidad vigente. Si se recibe un 409 por un cambio concurrente, recargar y confirmar con los datos actuales. |
| A23 | Cancelar publicado | Confirmación irreversible, motivo si procede; lectura posterior, no escrituras |
| A24 | Selección, exclusiones y resultado parcial | Seleccionar uno o todos los filtrados, indicar los seleccionados fuera del filtro y contar destinatarios aptos por canal. Advertir exclusiones y límite de lote antes de confirmar. Mostrar resultado y razón individual, cuota y `recorded=false`. |
| A25 | Disponibilidad y estado de invitación | Disponibilidad de correo y WhatsApp con texto y motivo, aparte del estado de invitación. Inscripción pública excluida del correo. Las respuestas existentes excluyen a la persona de ambos canales. WhatsApp requiere teléfono válido. |
| A26 | WhatsApp generar/abrir/confirmar | No marca al generar/abrir; un enlace por gesto; confirmación manual y resultados individuales |
| A27 | Copiar enlaces y mensajes | Al finalizar correctamente, confirmación temporal con icono, texto y aviso accesible. En error, alternativa de copia manual. La copia conserva el estado de envío y la credencial queda en memoria. |
| A28 | Alta pública y respuesta conjunta | Nombre cuando se necesita, correo opcional. 201 con cookie y enlace, 200 con enlace autorizado o acuse. |
| A29 | alreadyJoined, ventana y cupo | Mostrar el acceso permitido, distinguir acceptsResponses y canJoin, conservar las actualizaciones de participaciones con cupo lleno, y tratar 404 y 409. |
| A30 | Desactivar y reactivar enlace público | Confirmar revocación. Copiar el enlace publicado devuelto por el servidor, mostrando total inscrito y cupo de lectura. Reactivar genera un enlace nuevo y conserva los invitados previos. |
| A31 | FIXED_DATE invitado nuevo, respuesta y edición | Una o varias opciones por ID, contador, guardado bloqueado con selección vacía, correo opcional privado y permisos de API respetados. |
| A32 | FIXED_DATE cerrado/cancelado/404 | Lectura o error seguro; sin respuestas ajenas, sin acción de escritura |
| A33 | DATE_POLL pendiente, múltiple y ninguna explícita | No preselección; enviar IDs/revisión; [] válido solo tras elección explícita; distinguir pendiente |
| A34 | GET personal antes/al plazo y después | Comparativa solo si pollResults presente; no anticipar por reloj; PUT no muestra votos |
| A35 | Resultados con nombres repetidos, 10 fechas y votos vacíos | Matriz inicial, totales correctos, paginación de columnas, pendiente distinto de ninguna |
| A36 | Sala ALWAYS/ON_CONFIRMATION/HOURS_BEFORE y cancelación | Mostrar solo onlineAccess devuelto; preview plataforma sin secretos; disponibilidad no confirma asistencia |
| A37 | Calendario fecha fija y consulta | Descargar blob real text/calendar; no generar en cliente; consulta no CTA, 409 tratado |
| A38 | Zona distinta, horario verano y candidata sin hora | Fecha y hora civiles separadas + IANA al escribir. La hora de candidata se abre por elección, puede borrarse y se envía como `null` si queda vacía. La medianoche explícita se conserva. Las vistas muestran la precisión informada y solo convierten zonas con un instante UTC de la API. Ordenar por fecha y luego por hora conocida, con consultas al final. |
| A39 | Comparativa antes del listado individual | Fecha fija con opciones personalizadas y porcentajes sobre respuestas. Consulta con disponibilidad vigente, fechas civiles, máximos y empates, porcentajes sobre el total de invitados y detalle por persona. Mostrar las dos primeras candidatas elegidas y permitir desplegar el resto. Distinguir pendientes y respuestas sin disponibilidad. Mostrar opción, fecha de respuesta y hora de candidata cuando el contrato las proporcione. Mostrar carga, vacío, error y respuesta completa. |
| A40 | Error red/422/409/500, doble clic | No duplicar mutación ni auto-reintento; preservar datos, mensajes seguros, foco y recarga si conflicto |
| A41 | XSRF y sesión real | Cabecera en mutaciones con sesión, incluidas las de invitación, y en los POST de autenticación. Exención de la invitación solo cuando llega sin sesión. |
| A42 | Texto malicioso en nombre/comentario y URL | Texto escapado; no ejecución ni URL insegura, no token en telemetry/cache |
| A43 | Comparación visual manual con v6 | Mantener logo, colores, formularios, layout y CTA; diferencias justificadas y aceptadas |
| A44 | Ubicación del invitado | Al pulsar «Ver mapa», usar coordenadas válidas del servidor o el primer resultado válido de Search Box. Buscar por nombre y dirección, dirección o nombre, con un máximo de tres consultas distintas y sin alternar tras un error. Mostrar siempre el aviso debajo de la imagen. Ofrecer navegación externa solo con coordenadas del servidor. Mantener dirección e indicaciones cuando falle la búsqueda o la imagen. |
| A45 | Patrón común de invitados | Convocatoria, seguimiento, gestión, creación, detalle y resumen comparten avatar, identidad, contactos informados y tratamiento de filas. Cada lista conserva sus acciones y filtros. Revisar nombres largos, expansión, foco de teclado, contraste en ambos temas y ajuste a móvil. |
| A46 | Selección múltiple FIXED_DATE y seguimiento | Aceptar una o varias opciones en una única respuesta, recuperar todas al volver, editar según permiso y conservar respuestas históricas. Mostrar las etiquetas elegidas por invitado, el recuento de personas y el de selecciones. El porcentaje de cada opción usa como base a quienes respondieron y la suma puede superar el 100 %. Los flujos DATE_POLL conservan su semántica. |
| A47 | Editar evento publicado | Acción desde detalle y gestión, formulario único, tipo y modalidad de solo lectura y retorno al detalle. Cambiar datos generales, lugar o conexión conserva temporalidad y respuestas. Cambiar horario FIXED_DATE respeta valores parciales, zona y semántica del plazo. |
| A48 | Confirmar borrado y revisar horario cambiante | Mostrar contador solo ante 409 de confirmación, conservar borrador local al cancelar y reenviar el mismo cuerpo con confirmación expresa. Invitación FIXED_DATE envía la versión vista y ante STALE_SCHEDULE recarga sin reenvío. DATE_POLL conserva su ronda en la edición general. |
| A49 | Lectura, publicación y moderación del muro | GET y POST según contexto, DELETE confirmado y solo con permiso, autor y fecha visibles, comentarios en texto plano, 500 puntos de código Unicode, paginación opaca y actualización manual. |
| A50 | Idempotencia y permisos del muro | 200/201 sin duplicar, clave estable para el mismo reintento, 429 con Retry-After y borrador conservado. DRAFT solo para anfitrión, PUBLISHED y FINISHED activos, CANCELLED de consulta. Alta pública sin muro hasta llegar a la invitación individual. |
| A51 | Continuación de invitado con sesión | Conservar selección y versión en memoria. Identidad esperada si hay correo, enlace individual autorizado si falta. Confirmación explícita, rechazo de cuenta incorrecta y renovación de selección si cambió la planificación. |
| A52 | Consulta previa y activación | Fragmento retirado, nombre editable, correo de solo lectura, contraseña validada, token disponible tras 422 y acceso independiente después de activar. |
| A53 | Organizo y Participo | Organizo por defecto, creación disponible en ambas pestañas, filtros y carga de Participo bajo demanda. Estados y respuestas conforme al listado, incluidos finalizados, cancelados y disponibilidad vacía. |
| A54 | Detalle de participación | Vista personal reutilizada. Respuesta y calendario mediante sesión. Votos y conexión sujetos a proyección. |
| A55 | Muro de Participo y sesión individual | Autorización del servidor en los tres accesos, autoría histórica, borrado autorizado, idempotencia, paginación y límite compartido. Lectura en cancelados y escritura en finalizados cuando el servidor la permite. |
| A56 | Prioridad del aviso de autenticación | El aviso antecede a los detalles compactos. Explica el origen por correo o vínculo, indica que la respuesta aún no está registrada y ofrece el login mediante la continuidad existente. |
| A57 | Confirmación y activación opcional | Tras la escritura confirmada con correo y sin sesión, mostrar confirmación y activación en tarjetas separadas. Acceso al reenvío público existente y a enlaces autorizados cuando corresponda. Para invitado sin correo o con sesión, conservar la confirmación sin tarjeta de activación. |
| A58 | Eliminación definitiva de eventos propios | Papelera en Organizo y Gestión para los cuatro estados, confirmación única y DELETE con sesión y CSRF. Solo un 204 muestra éxito. Conservar filtros y métricas en Organizo y volver desde Gestión. |
| A59 | Errores de eliminación | Distinguir sesión, CSRF, indisponibilidad, conflicto y resultado incierto. Verificar con GET cuando corresponda y pedir confirmación explícita de nuevo. |
| A60 | Publicación e invitaciones automáticas | Con invitados con correo, aviso antes y después de publicar. El 200 confirma el evento. Gestionar evento es la acción principal y Angular no envía invitaciones al publicar. |
| A61 | Altas y seguimiento de invitaciones | Las altas con correo en un evento publicado muestran aviso para los nuevos invitados. El 201 confirma el alta. El panel muestra «Sin envío registrado», ofrece recarga manual y conserva el envío manual y sus cuotas. |
| A62 | Comprobación temporal del correo automático | Después de confirmar una publicación o alta con correo, consultar el seguimiento cada dos segundos dentro de una ventana de diez, solo para los invitados de la operación. Confirmar con canal EMAIL y estado SENT u OPENED. Mostrar resultado completo, parcial o sin confirmar. Terminar al confirmar todos, al vencer la ventana o al salir de la pantalla. Sin consultas concurrentes ni envío manual automático. |

## Protección operativa

| ID | Escenario | Resultado esperado |
|---|---|---|
| A63 | Límite o suspensión al enviar un formulario, publicar en el muro o invitar por correo | `429 OPERATION_RATE_LIMITED` y `503 OPERATION_DISABLED` muestran un aviso y el plazo cuando `Retry-After` es válido. Se conservan los datos y la siguiente escritura requiere una acción del usuario. El muro conserva `COMMENT_RATE_LIMIT` y la clave de idempotencia para el mismo texto. El resultado parcial conserva los correos aceptados y los destinatarios suspendidos quedan seleccionados para otro envío manual. |

## Cierre

- **Validación técnica automatizada.** Compilar, revisar código y configuración, y ejecutar las pruebas unitarias sin navegador. Registrar resultados, alcance, limitaciones y bloqueadores.
- **Validación manual del titular.** Comprobar los criterios visuales, funcionales y de navegación del bloque. Incluir escritorio, tablet y móvil, temas y teclado cuando correspondan. Con el backend operativo, comprobar la integración HTTP y los errores previstos en OpenAPI.
- **Aprobación.** El titular valida el bloque y aprueba expresamente el avance. Playwright y las capturas automatizadas quedan fuera de los requisitos de aceptación. Mantener abiertos los bloqueadores de despliegue hasta su resolución.

### Aprobación del bloque 8.4

El 11 de diciembre de 2026, el titular aprobó definitivamente las etapas 8.4.4, 8.4.5 y 8.4.6 tras la validación funcional y visual, incluidos A56 y A57. El titular aprobó también 8.4.8 tras la validación funcional y visual de A58 y A59, sin ajustes adicionales. Con esta aprobación se cierra definitivamente el bloque 8.4 y se mantiene congelado el alcance funcional del MVP para la primera publicación. Los requisitos de infraestructura, seguridad y publicación siguen en el bloque 8.3, pendiente de autorización. [Evidencia de cierre](seguimiento-implementacion.md#cierre-definitivo-tras-848)

### Aprobación de 8.4.9

El titular aprobó funcional y visualmente las correcciones de A07 y A44 tras completar las pruebas manuales. El cierre conserva las verificaciones técnicas de la implementación. La identificación automática de invitados por correo sigue en el backlog evolutivo y queda fuera del MVP. [Evidencia de 8.4.9](seguimiento-implementacion.md#bloque-849--correcciones-previas-a-la-publicación)


### Aprobación de 8.4.10

El titular aprobó funcional y visualmente A60–A62. Validó el envío real con Mailjet al publicar y al confirmar altas en eventos publicados, así como la confirmación automática de los envíos registrados. El procesamiento sigue siendo de mejor esfuerzo. El 200 o 201 confirma la escritura, y la aceptación del proveedor acredita el envío registrado cuando consta en los datos del servidor. Este registro no acredita la entrega en el buzón. Quedan cerrados 8.4.10 y el bloque 8.4. [Evidencia de cierre](seguimiento-implementacion.md#cierre-definitivo-tras-8410)
