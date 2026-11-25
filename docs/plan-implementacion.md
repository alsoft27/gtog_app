# Plan incremental de implementación

Propuesta de secuencia; no fechas ni estimaciones comprometidas. Mantener rama de trabajo frontend independiente y coordinación con sesión backend si se detecta un cambio necesario. No modificar backend en esta sesión.

| Rebanada | Entregable | Verificación mínima |
|---|---|---|
| 0 Descubrimiento | Inventario, versiones, repo, contrato real, proxy, configuración y plan de pruebas | Build base reproducible, decisiones pendientes documentadas |
| 1 Fundaciones visuales | Shells, tokens, logo, luna, componentes de formularios y feedback | A01–A04, A43 parcial |
| 2 Cuenta | Bootstrap CSRF, auth, registro, verify/reset, perfil lectura, guards | A05–A08, A41 |
| 3 Dashboard y detalle | Listado, filtros, estados, consulta y rutas host | A09 |
| 4 Creación | Asistente FIXED_DATE/DATE_POLL, Places/acceso, batch, borrador, publicar | A10–A15, A21, A38 |
| 5 Gestión | Datos, opciones/candidatas, plazos, invitados, cancelación, enlace público | A16–A23, A30 |
| 6 Convocatoria y seguimiento | Email y WhatsApp asistido, copia, cuotas, dashboard/availability | A24–A27, A39 |
| 7 Invitación y alta pública | Join, FIXED_DATE, DATE_POLL, resultados, calendario y sala | A28–A38, A04 |
| 8 Endurecimiento | Errores, privacidad, responsive, integración real, regresión visual | A01–A43, bloqueadores revisados |

Para cada rebanada: revisar endpoints y modelos, implementar UI fiel a v5, añadir tests, ejecutar comandos reales, registrar diff y resultados, pedir validación si cambia diseño/contrato. No avanzar con errores críticos conocidos. Documentar limitaciones y tareas no ejecutadas; no introducir landing, muro social ni otras extensiones del MVP. No hay fecha definitiva para consultas, no hay edición perfil ni importadores.

Antes de despliegue, confirmar infraestructura mismo origen, configuración cookies/CORS, no-referrer, TLS, Google Places, Mailjet y todos los bloqueadores del plan backend. La demo no sustituye pruebas reales.
