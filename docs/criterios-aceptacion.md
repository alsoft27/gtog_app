# Criterios de aceptación verificables

Registrar por separado la evidencia técnica automatizada y la revisión manual. Los criterios conservan el resultado esperado de cada recorrido. Marcar como pendiente cualquier comprobación sin ejecutar. Usar fixtures ficticios y omitir tokens reales de los reportes. El titular aprobó el alcance funcional del primer MVP, incluidas las ampliaciones de edición publicada y muro social. La validación real de los correos transaccionales está registrada en la [referencia del backend](backend-reference/correos-transaccionales.md).

| ID | Caso | Resultado esperado |
|---|---|---|
| A01 | Primera visita con SO oscuro y sin preferencia | Claro, luna contorno; una pulsación oscurece y otra aclara, sin recargar ni perder inputs |
| A02 | Recargar con preferencia oscura; almacenamiento inválido/bloqueado | Restaura oscura si válida; claro si inválida, app usable |
| A03 | Pantallas 320/375/768/1280 px, teclado y zoom 200% | Logo exacto, espaciado homogéneo, sin desbordamiento de página, nav no tapa CTA; foco visible |
| A04 | Ruta pública directa con token | No login ni navegación anfitrión, no recursos privados solicitados, no referrer ni token en logs |
| A05 | GET me anónimo y POST login | 401 inicial normal, CSRF disponible, login usa cookie; error login no redirige en bucle |
| A06 | Registro, verificación, reset, logout | Registro no login; fragmento leído y retirado; 200 vacío/204 tratados; reset exige nuevo login |
| A07 | Cuenta no verificada | Consulta/listado permitidos; crear bloqueado, 403 EMAIL_NOT_VERIFIED tratado; reenviar mensaje neutro |
| A08 | Forgot existente/no existente y 202 | Misma presentación sin enumerar cuentas |
| A09 | Listado y detalle del anfitrión | Listado con vacío, reintento, filtros y totales de API. Detalle con la estética del resumen, estado real, acciones según estado, invitados persistidos y enlace público solo cuando el evento está publicado y el servidor lo ofrece. Una lectura complementaria fallida conserva los datos generales visibles. |
| A10 | Configurar FIXED_DATE y ubicación presencial | Fecha de inicio independiente, horas y fin vacíos hasta que se indiquen, y lugar/dirección con indicaciones opcionales. Guardar, reabrir y publicar con solo fecha de inicio y ubicación textual. Admitir fin sin hora y medianoche explícita. Al editar, conservar metadatos del mismo lugar y descartarlos si cambia nombre o dirección. |
| A11 | Crear DATE_POLL online | 2–10 fechas distintas por defecto, hora de cada candidata opcional y borrable, plazo obligatorio. Plataforma seleccionada o personalizada y URL independiente. Sin inicio/fin definitivos ni opciones de asistencia. Icono neutro de videollamada junto al nombre en selector, resumen y detalle. Los cinco logotipos oficiales quedan pendientes. |
| A12 | Datos inválidos, modalidad cambiada | Validar campos y omitir el bloque de la otra modalidad. En fecha definida, deshabilitar «Horas antes» sin hora de inicio. Si ya estaba seleccionada, conservarla y bloquear guardado y publicación hasta corregirla. |
| A13 | Borrador + lote fallido y reintento | ID conservado, lote atómico, errors[index,code] ligado a fila; reintento no duplica |
| A14 | Volver atrás, editar, retomar borrador | IDs conservados, no POST de evento repetido; tipo no convertible |
| A15 | Revisar y publicar | Vista previa de ambos tipos con modalidad, precisión temporal, ubicación o conexión, opciones o candidatas y plazo. Invitados persistidos con contador, iniciales, contactos, estado vacío y expansión desde cinco. Si la inscripción está habilitada, mostrar el cupo del servidor y presentar el enlace tras publicar. Navegar a edición conservando los datos. POST publish separado y estado de error. |
| A16 | Editar general PUBLISHED o CANCELLED | Bloqueado; 409 si carrera, recargar |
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
| A28 | Alta pública, nombre sin contacto y contacto duplicado | 201 redirige a invitación propia, cookie enviada; no revelar otros titulares |
| A29 | alreadyJoined, cerrado, revocado, cupo agotado | CTA propia cuando proceda; no alta si canJoin=false; 404 genérico, 409 recuperable |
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
| A41 | XSRF y sesión real, invitación pública | Mutaciones auth/host con cabecera correcta; pública sin XSRF, join con cookie, no JWT |
| A42 | Texto malicioso en nombre/comentario y URL | Texto escapado; no ejecución ni URL insegura, no token en telemetry/cache |
| A43 | Comparación visual manual con v6 | Mantener logo, colores, formularios, layout y CTA; diferencias justificadas y aceptadas |
| A44 | Ubicación del invitado, bloque 7 | «Ver mapa» usa coordenadas completas del servidor o búsqueda temporal por dirección postal. La coincidencia fiable muestra marcador e indicaciones de navegación. La aproximada justificada muestra un mapa de zona con aviso. Si hay ambigüedad, contradicción en los componentes principales, falta configuración o falla el proveedor, conservar dirección, indicaciones y operaciones. Verificar el fichero externo al código, el referente limitado al origen y los enlaces externos sin referente. |
| A45 | Patrón común de invitados | Convocatoria, seguimiento, gestión, creación, detalle y resumen comparten avatar, identidad, contactos informados y tratamiento de filas. Cada lista conserva sus acciones y filtros. Revisar nombres largos, expansión, foco de teclado, contraste en ambos temas y ajuste a móvil. |
| A46 | Selección múltiple FIXED_DATE y seguimiento | Aceptar una o varias opciones en una única respuesta, recuperar todas al volver, editar según permiso y conservar respuestas históricas. Mostrar las etiquetas elegidas por invitado, el recuento de personas y el de selecciones. El porcentaje de cada opción usa como base a quienes respondieron y la suma puede superar el 100 %. Los flujos DATE_POLL conservan su semántica. |
| A47 | Editar evento publicado | Acción desde detalle y gestión, formulario único, tipo y modalidad de solo lectura y retorno al detalle. Cambiar datos generales, lugar o conexión conserva temporalidad y respuestas. Cambiar horario FIXED_DATE respeta valores parciales, zona y semántica del plazo. |
| A48 | Confirmar borrado y revisar horario cambiante | Mostrar contador solo ante 409 de confirmación, conservar borrador local al cancelar y reenviar el mismo cuerpo con confirmación expresa. Invitación FIXED_DATE envía la versión vista y ante STALE_SCHEDULE recarga sin reenvío. DATE_POLL conserva su ronda en la edición general. |
| A49 | Lectura, publicación y moderación del muro | GET y POST según contexto, DELETE confirmado y solo con permiso, autor y fecha visibles, comentarios en texto plano, 500 puntos de código Unicode, paginación opaca y actualización manual. |
| A50 | Idempotencia y permisos del muro | 200/201 sin duplicar, clave estable para el mismo reintento, 429 con Retry-After y borrador conservado. DRAFT solo para anfitrión, PUBLISHED y FINISHED activos, CANCELLED de consulta. Alta pública sin muro hasta llegar a la invitación individual. |

## Cierre

- **Validación técnica automatizada.** Compilar, revisar código y configuración, y ejecutar las pruebas unitarias sin navegador. Registrar resultados, alcance, limitaciones y bloqueadores.
- **Validación manual del titular.** Comprobar los criterios visuales, funcionales y de navegación del bloque. Incluir escritorio, tablet y móvil, temas y teclado cuando correspondan. Con el backend operativo, comprobar la integración HTTP y los errores previstos en OpenAPI.
- **Aprobación.** El titular valida el bloque y aprueba expresamente el avance. Playwright y las capturas automatizadas quedan fuera de los requisitos de aceptación. Mantener abiertos los bloqueadores de despliegue hasta su resolución.
