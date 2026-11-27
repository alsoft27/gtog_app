# Criterios de aceptación verificables

Registrar por separado la evidencia técnica automatizada y la revisión manual. Los criterios conservan el resultado esperado de cada recorrido. Marcar como pendiente cualquier comprobación sin ejecutar. Usar fixtures ficticios y omitir tokens reales de los reportes.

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
| A09 | Listado sin eventos, error, estados variados | Vacío, reintento GET, filtros y totales de API; sin borrado borrador o finalizar |
| A10 | Crear FIXED_DATE presencial válido | POST 201 con lugar completo, fechas locales + IANA, 2–5 opciones; sin datePoll ni onlineAccess |
| A11 | Crear DATE_POLL online | 2–10 fechas distintas por defecto, horas opcionales, plazo obligatorio; sin inicio/fin/opciones asistencia |
| A12 | Datos inválidos, modalidad cambiada | Validar campos; no enviar bloque incompatible; hoursBefore solo cuando aplica |
| A13 | Borrador + lote fallido y reintento | ID conservado, lote atómico, errors[index,code] ligado a fila; reintento no duplica |
| A14 | Volver atrás, editar, retomar borrador | IDs conservados, no POST de evento repetido; tipo no convertible |
| A15 | Publicar | POST publish, éxito con enviar/ver; no envío automático; enlace nace si solicitado |
| A16 | Editar general PUBLISHED o CANCELLED | Bloqueado; 409 si carrera, recargar |
| A17 | Opciones usadas en evento publicado | No eliminar ni cambiar countsAsAttendance de usadas; preservar ids y manejar conflicto |
| A18 | Candidatas cambio real vs reordenar | Confirmación si invalida; pollRevision correcto; cambio deja votos anteriores fuera, reorder conserva |
| A19 | Revisión obsoleta o candidata eliminada | 409, recarga y selección revisada por usuario, sin reenvío automático |
| A20 | Cambio plazo FIXED antes/después inicio; DATE_POLL vencido | Permisos por contrato; DATE_POLL no permite null; cambiar candidatas no amplía plazo |
| A21 | Invitados individuales y lote | Nombre + al menos contacto HOST, prefijo explícito; duplicados y límites tratados |
| A22 | Editar y eliminar invitado respondido | Conserva token en edición; confirmación explícita y query confirmDeleteResponse=true al borrar respuesta |
| A23 | Cancelar publicado | Confirmación irreversible, motivo si procede; lectura posterior, no escrituras |
| A24 | Correo mezcla SENT/FAILED/SKIPPED | Cada invitado y razón visible; SENT no significa entrega; recorded=false advertido; cuota real |
| A25 | PUBLIC_LINK con email añadido | Correo GTog nunca disponible; WhatsApp según teléfono y elegibilidad |
| A26 | WhatsApp generar/abrir/confirmar | No marca al generar/abrir; un enlace por gesto; confirmación manual y resultados individuales |
| A27 | Copiar enlaces | Solo copiar; no cambia estado de envío; no log de URL |
| A28 | Alta pública, nombre sin contacto y contacto duplicado | 201 redirige a invitación propia, cookie enviada; no revelar otros titulares |
| A29 | alreadyJoined, cerrado, revocado, cupo agotado | CTA propia cuando proceda; no alta si canJoin=false; 404 genérico, 409 recuperable |
| A30 | Desactivar y reactivar enlace público | Nuevo enlace, invitados previos conservados; no editar cupo desde UI |
| A31 | FIXED_DATE invitado nuevo, respuesta y edición | Radio por id, comentario permitido ≤500, correo opcional privado; permisos de API respetados |
| A32 | FIXED_DATE cerrado/cancelado/404 | Lectura o error seguro; sin respuestas ajenas, sin acción de escritura |
| A33 | DATE_POLL pendiente, múltiple y ninguna explícita | No preselección; enviar IDs/revisión; [] válido solo tras elección explícita; distinguir pendiente |
| A34 | GET personal antes/al plazo y después | Comparativa solo si pollResults presente; no anticipar por reloj; PUT no muestra votos |
| A35 | Resultados con nombres repetidos, 10 fechas y votos vacíos | Matriz inicial, totales correctos, paginación de columnas, pendiente distinto de ninguna |
| A36 | Sala ALWAYS/ON_CONFIRMATION/HOURS_BEFORE y cancelación | Mostrar solo onlineAccess devuelto; preview plataforma sin secretos; disponibilidad no confirma asistencia |
| A37 | Calendario fecha fija y consulta | Descargar blob real text/calendar; no generar en cliente; consulta no CTA, 409 tratado |
| A38 | Zona distinta, horario verano y candidata sin hora | Local+IANA al escribir, instantes al presentar fecha fija, no convertir candidata sin hora a medianoche |
| A39 | Dashboard de consulta | availability vigente, pendientes y sin disponibilidad distintos; sin sumar votos como asistentes |
| A40 | Error red/422/409/500, doble clic | No duplicar mutación ni auto-reintento; preservar datos, mensajes seguros, foco y recarga si conflicto |
| A41 | XSRF y sesión real, invitación pública | Mutaciones auth/host con cabecera correcta; pública sin XSRF, join con cookie, no JWT |
| A42 | Texto malicioso en nombre/comentario y URL | Texto escapado; no ejecución ni URL insegura, no token en telemetry/cache |
| A43 | Comparación visual manual con v6 | Mantener logo, colores, formularios, layout y CTA; diferencias justificadas y aceptadas |

## Cierre

- **Validación técnica automatizada.** Compilar, revisar código y configuración, y ejecutar las pruebas unitarias sin navegador. Registrar resultados, alcance, limitaciones y bloqueadores.
- **Validación manual del titular.** Comprobar los criterios visuales, funcionales y de navegación del bloque. Incluir escritorio, tablet y móvil, temas y teclado cuando correspondan. Con el backend operativo, comprobar la integración HTTP y los errores previstos en OpenAPI.
- **Aprobación.** El titular valida el bloque y aprueba expresamente el avance. Playwright y las capturas automatizadas quedan fuera de los requisitos de aceptación. Mantener abiertos los bloqueadores de despliegue hasta su resolución.
