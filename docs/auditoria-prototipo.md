# Auditoría y límites de la referencia visual

La v6 con Inter es la referencia visual definitiva. Esta revisión estática contrasta el prototipo con OpenAPI, la definición funcional, los casos de uso y los modelos. Los datos simulados y controles de demostración se usan solo en el prototipo.

| Diferencia observada / riesgo | Acción Angular | Prioridad |
|---|---|---|
| Borrador e invitados de demo se reconstruyen en memoria | Conservar IDs, recuperar borrador y reconciliar filas, no duplicar altas | Alta |
| Lugar y sala simplificados | DTO completo, Places y visibilidad según proyección | Alta |
| Opciones/votos por índice en demo | IDs de servidor, revisión, conflicto y recarga | Alta |
| Cierre manual simulado y fechas ficticias | canRespond/canChangeResponse/canJoin, GET pollResults | Alta |
| Links, cupos y altas simulados | invitationPath, cookie real, cupos del servidor y revocación | Alta |
| Envíos simulados | Resultados por invitado, cuotas, estados precisos y confirmación manual | Alta |
| Calendario construido localmente | GET calendar blob; no ofrecer para consulta | Alta |
| Formatos, prefijos y timezone simplificados | E.164 explícito, IANA y fechas locales/instantes | Alta |
| Formularios y estado de errores incompletos | ProblemDetail, foco, feedback, conservar datos, no duplicar submit | Alta |
| Tema aprobado sin validación completa de navegador | Test de luna, persistencia, teclado y no pérdida de formulario | Media |
| No pruebas reales API ni accesibilidad exhaustiva | Integración y E2E por rebanada antes de cierre | Alta |

## Decisiones no cerradas
Quedan por confirmar el entorno real de backend, la configuración de Google Places y la estrategia de despliegue. Las versiones, el entorno de desarrollo y el alojamiento local de Inter se recogen en el [seguimiento](seguimiento-implementacion.md). El contrato describe PUT general de forma amplia; su DTO y modelos separan reemplazo de opciones/candidatas. Respetar esta separación. La regla específica de plazo DATE_POLL se documenta en modelo-evento, aunque la descripción breve del endpoint esté redactada para fecha fija. Si la API en ejecución discrepa, informar y no cambiarla por cuenta propia.

## Bloqueadores de despliegue público (plan backend §7)
Rate limits registro y general, abuso alta pública por IP, Secure/SameSite cookies, rebotes/quejas, Swagger público, secure cookie, exposición Actuator, referrer frontend, validación Mailjet y SPF/DKIM/DMARC. Ninguno se considera resuelto por este paquete. Revisar deuda completa del plan original.
