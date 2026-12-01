# Plan incremental de implementación

Propuesta de secuencia; no fechas ni estimaciones comprometidas. Mantener rama de trabajo frontend independiente y coordinación con sesión backend si se detecta un cambio necesario. No modificar backend en esta sesión.

| Rebanada | Entregable | Verificación mínima |
|---|---|---|
| 0 Descubrimiento | Inventario, versiones, repo, contrato real y plan de pruebas | Diagnóstico y decisiones documentados |
| 1 Inicialización y fundaciones visuales | Workspace, proxy de desarrollo, shells, tokens, logo, luna, estilos de formulario y feedback | Build base y visual, análisis estático, Vitest. Revisión manual de A01–A03 y del alcance del bloque de A04 y A43 |
| 2 Cuenta | Bootstrap CSRF, auth, registro, verify/reset, perfil lectura, guards | A05–A08, A41 |
| 3 Dashboard y detalle | Listado, filtros, estados, consulta y rutas host | A09 |
| 4 Creación | Asistente FIXED_DATE/DATE_POLL, ubicación textual, selector de plataformas, teléfono internacional, lote, borrador y publicación | A10–A15, A21, A38 con fechas parciales y ubicación textual verificadas contra el contrato sincronizado |
| 5 Gestión | Datos, opciones/candidatas, plazos, invitados, cancelación, enlace público | A16–A23, A30 |
| 6 Convocatoria y seguimiento | Email y WhatsApp asistido, copia, cuotas y comparativas previas al detalle para ambos tipos de evento | A24–A27, A39 |
| 7 Invitación y alta pública | Alta por cookie, respuesta múltiple FIXED_DATE, DATE_POLL, resultados, calendario ICS, sala y mapa bajo demanda. Mapbox Geocoding v6 temporal y Static Images mediante adaptador, con token público opcional | A28–A38, A04, A44 y A46. Disponibilidad basada en los indicadores de la API |
| 8 Endurecimiento | Errores, privacidad, responsive, integración real, regresión visual | A01–A44, bloqueadores revisados |

## Validación por rebanada

- Ante cambios del backend se aplica la política de sincronización, integridad y análisis de impacto de AGENTS.md.
- El asistente revisa los endpoints y modelos aplicables, implementa la rebanada y registra el build, el análisis estático y las pruebas unitarias sin navegador, con sus resultados y limitaciones.
- El titular comprueba manualmente la fidelidad a v6, accesibilidad, responsive, navegación y recorridos funcionales. En los bloques que consumen API, valida la integración real cuando el backend esté operativo.
- La configuración y las pruebas de Playwright quedan disponibles para uso futuro opcional. La aceptación de cada bloque requiere la revisión manual y la aprobación expresa del titular antes de avanzar.

Mantener el alcance del MVP. La landing, el muro social, la elección de fecha definitiva, la edición del perfil y los importadores quedan fuera del plan.

Antes de despliegue, confirmar infraestructura mismo origen, configuración cookies/CORS, no-referrer, TLS, Mailjet y todos los bloqueadores del plan backend. La configuración cartográfica se revisará en el bloque 7. El proceso de creación prescinde de proveedores de mapas.
