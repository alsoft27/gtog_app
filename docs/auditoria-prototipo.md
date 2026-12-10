# Auditoría y límites de la referencia visual

La v6 con Inter es la referencia visual definitiva. Esta revisión estática contrasta el prototipo con OpenAPI, la definición funcional, los casos de uso y los modelos. Los datos simulados y controles de demostración se usan solo en el prototipo.

| Diferencia observada / riesgo | Acción Angular | Prioridad |
|---|---|---|
| Borrador e invitados de demo se reconstruyen en memoria | Conservar IDs, recuperar borrador y reconciliar filas, no duplicar altas | Alta |
| Lugar y sala simplificados | Ubicación textual en creación, selector de plataforma y visibilidad según proyección. Mapa del invitado en el bloque 7. | Alta |
| Opciones/votos por índice en demo | IDs de servidor, revisión, conflicto y recarga | Alta |
| Cierre manual simulado y fechas ficticias | Separar ventana y cupo con acceptsResponses y canJoin. Consultar permisos de respuesta y votos en la vista correspondiente. | Alta |
| Enlaces, cupos y altas simulados | Alta y respuesta conjunta, cookie real, ruta autorizada y tratamiento de acuses | Alta |
| Panel centrado en el anfitrión | Incorporar las pestañas aprobadas con el estilo del dashboard y el detalle personal compartido | Alta |
| Envíos simulados | Resultados por invitado, cuotas, estados precisos y confirmación manual | Alta |
| Calendario construido localmente | GET calendar blob; no ofrecer para consulta | Alta |
| Formatos, prefijos y timezone simplificados | E.164 explícito, IANA y fechas locales/instantes | Alta |
| Formularios y estado de errores incompletos | ProblemDetail, foco, feedback, conservar datos, no duplicar submit | Alta |
| Tema aprobado sin validación completa de navegador | Test de luna, persistencia, teclado y no pérdida de formulario | Media |
| No pruebas reales API ni accesibilidad exhaustiva | Integración y E2E por rebanada antes de cierre | Alta |

## Decisiones no cerradas
La configuración de Mapbox se revisará en el bloque 7. Las versiones, el entorno de desarrollo y el alojamiento local de Inter se recogen en el [seguimiento](seguimiento-implementacion.md). El contrato separa el PUT general del reemplazo de opciones y candidatas. Las reglas de plazo de FIXED_DATE y DATE_POLL están recogidas en OpenAPI y en el modelo de evento. Si la API en ejecución discrepa, registrar el hallazgo.

## Bloqueadores de despliegue público (plan backend §7)
Rate limits registro y general, abuso alta pública por IP, Secure/SameSite cookies, rebotes/quejas, Swagger público, secure cookie, exposición Actuator, referrer frontend, validación Mailjet y SPF/DKIM/DMARC. Ninguno se considera resuelto por este paquete. Revisar deuda completa del plan original.
