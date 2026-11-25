# AGENTS.md — GTog frontend

## Mandato
Implementar el frontend Angular de **GTog** (G y T mayúsculas), manteniendo GTog Fresh y el prototipo v5 aprobado. Esta documentación no autoriza cambios al backend. Trabajar por rebanadas pequeñas, sin refactorizaciones ajenas. Antes de iniciar, leer README, OpenAPI, definición, integración, criterios y las notas frontend del plan backend. Si estas instrucciones están en docs, incorporarlas al AGENTS.md aplicable al código sin borrar reglas existentes.

## Reglas obligatorias
- Prototipo v5 es referencia visual; reproducir la interfaz, no su lógica de demo. No incluir controles de demostración, datos ficticios ni links inventados en producción.
- Usar el logo PNG oficial extraído de v5; no redibujar, alterar proporciones ni duplicar wordmark. Claro por defecto, luna única accesible (activa=oscuro), persistir solo preferencia visual. Sin automático. Mobile-first.
- API relativa `/api`, sesión JSESSIONID HttpOnly, CSRF XSRF-TOKEN/X-XSRF-TOKEN para mutaciones fuera de `/api/invitations/**`. No JWT, no lectura de cookie HttpOnly. Obtener CSRF antes de escrituras incluso anónimas; proxy dev mismo origen. Join con credenciales. No almacenar tokens, contactos o datos privados en persistencia del navegador, ni telemetría, ni console. Referrer-Policy no-referrer en rutas públicas; preferir también cabecera HTTP.
- Contrato original: 36 operaciones. Respetar DTO, IDs, enum, cuerpos sin contenido, códigos, fechas locales+IANA y proyecciones. No inventar endpoints. No seleccionar fecha definitiva, finalizar, borrar borradores, editar perfil ni importar CSV/agenda. No automatizar WhatsApp.
- Usar `canRespond`, `canChangeResponse`, `canJoin` del servidor. Mostrar `pollResults` únicamente cuando llegue en GET personal. Nunca derivar privilegios de UI o reloj cliente. El backend es autoridad.
- `DATE_POLL` usa IDs de candidata, `pollRevision`, lista vacía explícita; cambios de ronda invalidan votos; no reinterpretar disponibilidad como asistencia. `FIXED_DATE` usa IDs de opción y selección única. Tipo inmutable tras crear.
- Renderizar texto no confiable como texto. No innerHTML para nombres/comentarios, no bypass de sanitización, no URL insegura. No exponer email opcional de respuesta ni secretos de reunión fuera de la proyección recibida.
- Errores ProblemDetail centralizados, código estable cuando existe, índice/field si viene; no perder formulario ni repetir automáticamente escrituras. No asumir cuerpo JSON para 204 o 200 vacío; no confundir correo SENT con entrega. Manejar resultados parciales y recargar ante conflictos.
- Preferir Angular standalone, formularios reactivos tipados, separación por features y servicios HTTP tipados; confirmar versiones y convenciones del repo antes de instalar. No introducir state manager global o UI framework sin necesidad y aprobación. No modificar backend para simplificar frontend.

## Modo de trabajo
1. Inspeccionar repo, AGENTS aplicables, herramientas y contrato real. Informar de diferencias y dependencias pendientes.
2. Proponer alcance y archivos de la rebanada. Implementarla tras autorización del usuario si implica decisiones no acordadas.
3. Pruebas unitarias, HTTP, navegación y responsive (incluido teclado, tema y accesibilidad); ejecutar build/lint/tests realmente disponibles. No inventar resultados. Registrar comandos y fallos.
4. Documentar decisiones, evidencias y asuntos pendientes. No hacer commit, push ni despliegue sin autorización. No iniciar la siguiente rebanada sin cerrar los criterios de la actual.
