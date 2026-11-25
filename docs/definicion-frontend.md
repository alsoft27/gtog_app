# Definición funcional frontend

## Actores y navegación
Anfitrión con cuenta y sesión; invitado sin cuenta con enlace personal; persona con enlace público que se registra como invitado sin crear cuenta. Desktop cabecera con navegación del anfitrión, móvil cabecera compacta y navegación inferior. Páginas públicas y autenticación sin navegación privada. Propuesta de rutas Angular en arquitectura-frontend.md; `/r/:token`, `/j/:joinToken`, `/verify-email` y `/reset-password` respetan los enlaces del backend.

## F01 Cuenta, acceso y perfil
- Login correo/contraseña, mostrar error genérico ante 401 de login; conservar correo, no contraseña. Registro nombre, correo, contraseña (mínimo 8 según modelo), zona IANA; confirmar instrucciones de verificación, no asumir sesión. El bypass local backend puede devolver cuenta verificada: respetar respuesta.
- Usuario sin verificar puede acceder y listar/consultar; bloquear creación y ofrecer reenviar verificación (204 uniforme, sin prometer entrega). Verificar leyendo token del fragmento, quitarlo de URL, POST con CSRF; si ya hay sesión, refrescar `/me`. Reset desde fragmento, nueva contraseña, 200 vacío, login posterior. Recuperación muestra mensaje uniforme para correo existente/no existente. Logout y perfil de solo lectura (nombre, correo, zona y verificación). No hay edición de perfil.
- Mostrar estados de carga, error y sesión expirada, preservar formulario no secreto cuando sea viable.

## F02 Dashboard
GET listado sin paginación del servidor. Tarjetas de eventos y filtros locales por estado/tipo; indicadores basados en `totalGuests`, `answered`, `pending`, `attending`. No calcular asistentes de DATE_POLL con votos; presentar disponibilidad separada. Estados DRAFT (retomar), PUBLISHED (seguimiento), CANCELLED (lectura), FINISHED (lectura si llega). No transición a FINISHED ni borrado de borrador. Fecha por definir no tiene inicio definitivo. Vacío con CTA crear si verificado.

## F03 Crear evento
Tres etapas aprobadas y pantalla de éxito. 1: título, descripción, zona IANA, modalidad y ubicación/acceso, después tipo temporal y respuestas/plazo. Presencial: Google Places autocompletado y marcador ajustable, placeName/address/latitude/longitude/placeId/directions. Online: platform/url HTTP(S)/roomId/password/instructions/linkVisibility y hoursBefore solo cuando aplica. No enviar ambos bloques. Confirmación/horas previas no revelan sala en consulta sin inicio; ALWAYS depende del servidor. 2: invitados en serie, nombre + correo o teléfono internacional (uno mínimo), editar/eliminar filas antes de guardar, intención enlace público. 3: revisión y publicar. Guardar borrador según secuencia de integración, retomar con ID real y reconciliar filas persistidas; publicación no envía invitaciones. Éxito: enviar invitaciones como CTA y ver evento como secundario. No incluir frase explicativa descartada en el diseño.

| Regla | FIXED_DATE | DATE_POLL |
|---|---|---|
| Fechas | inicio/fin locales obligatorios, fin posterior | 2–10 candidatas distintas por defecto, fecha y hora opcional, sin fin |
| Respuesta | 2–5 opciones libres; por defecto Asisto/No asisto | disponibilidad múltiple o ninguna |
| Configuración | countsAsAttendance, allowComment=false, allowResponseChange=true por defecto | sin opciones de asistencia ni comentarios de respuesta |
| Plazo | opcional, no posterior al inicio | obligatorio, sin comparación con inicio inexistente |
| Tipo | inmutable tras creación | inmutable tras creación |

## F04 Gestión y edición
Datos generales, modalidad y lugar/acceso únicamente DRAFT. Mantener candidatas al editar datos generales de consulta. Editar opciones FIXED_DATE DRAFT/PUBLISHED sin borrar opciones usadas ni modificar su countsAsAttendance si usadas. Editar candidatas DATE_POLL DRAFT/PUBLISHED enviando lista completa e IDs existentes y revisión; advertir antes de cambios que invalidan votos, no para mero reordenamiento. No extender plazo automáticamente ni enviar notificaciones por cambio. Plazo FIXED_DATE en borrador/publicado antes de inicio; DATE_POLL borrador/publicado obligatorio incluso si vencido. Edición de invitados DRAFT/PUBLISHED; conservar identidad y token. Eliminar con confirmación; si respuesta existe, confirmar explícitamente su eliminación y enviar confirmDeleteResponse=true. Cancelar solo PUBLISHED, irreversible, confirmación y motivo opcional conforme contrato; lectura después. No ofrecer selección de fecha definitiva, completar evento o eliminar borrador.

## F05 Invitados y convocatoria
Alta individual o lote atómico (por defecto 100/petición, 500/evento); errores por índice de base cero, destacar fila sin perder contenido. Duplicados se validan en servidor. Prefijo internacional explícito y normalización E.164 del backend. Mostrar enlace individual de invitationPath únicamente a quien corresponda; copiar no envía. Seleccionar canal por invitado; email solo HOST elegible publicado y sin respuesta, WhatsApp si teléfono y estado elegible conforme API. Mostrar resultados individuales, cuotas y razones. PUBLIC_LINK nunca recibe correo GTog aun tras editar. WhatsApp asistido: generar, abrir uno por gesto, confirmar manualmente; alternativa copiar mensaje. No fingir entrega ni confirmación automática.

## F06 Seguimiento
GET dashboard de evento: totales, opciones, invitados con nombre, estado, canal, respuesta y enlace según DTO. Filtros locales, búsqueda, lista de pendientes. Para DATE_POLL usar availability.byCandidate y pendingGuests/unavailableGuests; separar votos vacíos de pendientes, usar ronda vigente. No contar candidatos como asistentes ni sumar votos como personas. Mostrar nombres como texto. Estado de invitación y respuesta son conceptos separados; SENT aceptada/marcada, OPENED apertura, no prueba entrega. Mostrar enlace público, cupo joined/limit/open proporcionados por servidor; no usar límite fijo de demo como fuente de verdad.

## F07 Alta pública `/j/:joinToken`
GET preview antes de mostrar formulario. Nombre obligatorio, email/teléfono opcionales; contacto duplicado se descarta silenciosamente, no desvelar identidad. `alreadyJoined` con `invitationPath` propio permite volver al enlace; `canJoin=false` muestra cierre/cupo según datos disponibles, no inventar motivo. POST 201 redirige a invitationPath validado, cookie HttpOnly gestionada por navegador. 404 genérico para desconocido/revocado/borrador; cancelado/finalizado pueden dar 200 de lectura. No mostrar credenciales online ni votos de otros. Cookie no es garantía de unicidad personal. Anfitrión configura intención DRAFT, enlace nace al publicar; desactivar/recrear genera otro enlace sin eliminar invitados. No editar cupo (sin API).

## F08 Invitación individual `/r/:token`
GET personal: saludo y datos permitidos, sin cuenta, diseño primero móvil. FIXED_DATE usa opciones por ID, una selección; comentario si permitido, máximo 500, email opcional con texto «Opcional. Se guarda con tu respuesta; el organizador no lo ve.»; no afirmar que se enviará correo. Mostrar respuesta propia y edición solo cuando permisos lo permitan. Calendario del endpoint, nunca ICS fabricado; no en cancelado ni DATE_POLL; manejar 409. Mostrar fechas en zona del invitado usando instantes devueltos, indicar zona original cuando ayude. DATE_POLL muestra candidatas locales con zona del evento y hora opcional; disponibilidad múltiple, o opción explícita «Ninguna de las fechas» excluyente; no preseleccionarla para un invitado pendiente. Enviar IDs y revisión, reconsultar en conflicto. Mostrar mi disponibilidad vigente; no reconstruir votos viejos.

## F09 Resultados de consulta
Solo cuando GET personal incluya `pollResults`. Vista inicial comparativa aprobada, matriz de nombres y candidatas con totales por fecha, alternativa por fecha. Paginación de columnas adaptable (2/3/5/10 como referencia v5) sin desbordar; mantener identidad de fechas por ID. `answered=false` pendiente; `answered=true` + [] ninguna; marcar disponibilidad sin confundir ambos. Usar revisión de servidor y nombres (pueden repetirse), nunca inventar IDs de votantes. No exponer votos en alta pública ni en FIXED_DATE. No anticipar cierre por reloj local o por haber respondido todos: el plazo es inclusivo y el aviso anticipado no cierra. No acción de elección definitiva.

## Estados transversales
Carga, vacío, error recuperable, no encontrado genérico, sin permisos, conflicto, guardado pendiente, éxito y confirmación irreversible; no perder datos al alternar tema ni durante un error recuperable. Formularios con errores junto a control, foco en error, resumen de lote y bloqueo de doble submit. Los controles de demo nunca se implementan en producción.
