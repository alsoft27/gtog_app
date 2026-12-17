# Plan incremental de implementación

Alcance funcional del primer MVP cerrado el 2 de diciembre de 2026. El titular aprobó los bloques 1–7, la edición de eventos publicados, el muro social y los envíos reales de correos transaccionales. Cada rebanada del bloque 8 y cualquier ampliación requieren autorización expresa. [Evidencia del cierre](seguimiento-implementacion.md#cierre-funcional-del-primer-mvp--2-de-diciembre-de-2026)

| Rebanada | Entregable | Verificación mínima |
|---|---|---|
| 0 Descubrimiento | Inventario, versiones, repo, contrato real y plan de pruebas | Diagnóstico y decisiones documentados |
| 1 Inicialización y fundaciones visuales | Workspace, proxy de desarrollo, shells, tokens, logo, luna, estilos de formulario y feedback | Build base y visual, análisis estático, Vitest. Revisión manual de A01–A03 y del alcance del bloque de A04 y A43 |
| 2 Cuenta | Bootstrap CSRF, auth, registro, verify/reset, perfil lectura, guards | A05–A08, A41 |
| 3 Dashboard y detalle | Listado, filtros, estados, consulta y rutas host | A09 |
| 4 Creación | Asistente FIXED_DATE/DATE_POLL, ubicación textual, selector de plataformas, teléfono internacional, lote, borrador y publicación | A10–A15, A21, A38 con fechas parciales y ubicación textual verificadas contra el contrato sincronizado |
| 5 Gestión | Datos, opciones/candidatas, plazos, invitados, cancelación, enlace público | A16–A23, A30 |
| 6 Convocatoria y seguimiento | Email y WhatsApp asistido, copia, cuotas y comparativas previas al detalle para ambos tipos de evento | A24–A27, A39 |
| 7 Invitación y alta pública | Alta por cookie, respuesta múltiple FIXED_DATE, DATE_POLL, resultados, calendario ICS, sala y mapa bajo demanda. Mapbox mediante adaptador con token público opcional | A28–A38, A04, A44 y A46. Disponibilidad basada en los indicadores de la API |
| Ampliaciones previas al bloque 8 | Edición de eventos publicados y muro de texto | A47–A50. Validación funcional y visual aprobada |
| 8.1 Revisión final del frontend | Protección de cambios locales, recuperación del alta pública, sesión del muro, avisos de reunión y contraste de campos | Cerrado y aprobado. Validación técnica, funcional y visual satisfactoria. [Evidencia y recorridos manuales](seguimiento-implementacion.md#bloque-81--revisión-final-del-frontend) |
| 8.2 Seguridad de cuenta | Adaptar registro, activación, reenvío público y recuperación al contrato actualizado | Cerrado y aprobado. A05–A08 y A41 con verificación técnica y validación funcional y visual satisfactorias. [Evidencia](seguimiento-implementacion.md#bloque-82--seguridad-de-cuenta) |
| 8.3 Preparación del despliegue | Protección de enlaces con token en el alojamiento y [demás requisitos de publicación](backend-reference/plan-iteracion-1.md#bloque-83--requisitos-previos-a-publicar) | 8.3.1, 8.3.2 y la implementación de 8.3.3.1 cerrados. Los pipelines verificaron las imágenes. Pendientes la consolidación de contratos y la validación del despliegue. |
| 8.3.3.2 Dockerización del frontend | Imagen Angular de producción, configuración pública obligatoria en runtime y [contrato para infraestructura](despliegue-frontend.md) | Implementación cerrada y aprobada por el titular. Imagen validada en 8.3.4.1.2. Pendientes las [comprobaciones de integración y despliegue](despliegue-frontend.md#validaciones-pendientes-de-integración-y-despliegue). |
| 8.3.4.1.2 Pipeline del frontend | Construcción, pruebas, Trivy y publicación por digest mediante [GitHub Actions](pipeline-frontend.md) | Cerrado y aprobado el 15 de diciembre de 2026. La ejecución #2 verificó la publicación y el propietario confirmó la visibilidad privada. |
| 8.3.4.1.3 Consolidación de contratos de publicación | Consolidar las referencias y evidencias de las imágenes en `gtog_infra`. | Siguiente bloque, a realizar desde `gtog_infra`. |
| 8.3.5.2.4 Protección operativa en Angular | Avisos, espera indicada por el servidor, reintento manual y omisiones por destinatario | A63. Validación técnica realizada con HTTP simulado. Pendiente la revisión funcional y visual del titular. |
| 8.4.4 Experiencia del invitado | Alta con respuesta, invitación individual, continuidad segura y activación con vista previa | A06–A08, A28–A38, A40–A42, A51 y A52. Cerrada y aprobada tras la validación de 8.4.6. |
| 8.4.5 Dashboard de participaciones | Organizo y Participo, detalle, respuesta, calendario y muro con sesión | A09, A41, A49–A50 y A53–A55. Cerrada y aprobada tras la validación de 8.4.6. |
| 8.4.6 Validación integral | Recorridos y ajustes finales de autenticación, confirmación y activación | Cerrada y aprobada el 11 de diciembre de 2026, incluidos los ajustes A56–A57. [Ajustes](seguimiento-implementacion.md#ajustes-finales-de-846) |
| 8.4.7 Eliminación definitiva en backend | Operación de borrado y sus dependencias | Cerrada y aprobada en backend `d9185ca`. |
| 8.4.8 Eliminación definitiva en frontend | Organizo, Gestión, confirmación y recuperación ante errores | A58 y A59. Cerrada y aprobada tras la validación funcional y visual del titular. |
| 8.4.9 Correcciones previas a la publicación | Reenvío acotado a la activación y migración del mapa a Search Box | A07 y A44. Cerrada y aprobada tras la validación funcional y visual del titular. |
| 8.4.10 Invitaciones automáticas | Avisos de publicación y altas, comprobación temporal en confirmación y actualización manual de Seguimiento | A60–A62. Cerrada y aprobada tras validar los envíos con Mailjet y la comprobación temporal. |

La ampliación autorizada de eliminación definitiva queda consolidada con el cierre de 8.4.8. 8.4.9 corrigió dos recorridos existentes. Con la aprobación de 8.4.10 se cierra definitivamente el bloque 8.4 y se congela el alcance funcional del MVP para la primera publicación. Las mejoras evolutivas siguen en el backlog. Los bloques posteriores a 8.3.3.2 requieren su propia autorización.

La implementación conjunta de 8.4.4 y 8.4.5 siguió este orden.

1. Referencias verificadas, DTO y servicios.
2. Inscripción e invitación con selector compartido.
3. Continuación tras login y activación.
4. Organizo y listado de Participo.
5. Detalle, calendario y muro.

## Validación por rebanada

- Ante cambios del backend se aplica la política de sincronización, integridad y análisis de impacto de AGENTS.md.
- El asistente revisa los endpoints y modelos aplicables, implementa la rebanada y registra el build, el análisis estático y las pruebas unitarias sin navegador, con sus resultados y limitaciones.
- El titular comprueba manualmente la fidelidad a v6, accesibilidad, responsive, navegación y recorridos funcionales. En los bloques que consumen API, valida la integración real cuando el backend esté operativo.
- La configuración y las pruebas de Playwright quedan disponibles para uso futuro opcional. La aceptación de cada bloque requiere la revisión manual y la aprobación expresa del titular antes de avanzar.

La landing, la elección de fecha definitiva, la edición del perfil y los importadores quedan fuera del alcance cerrado. Las [mejoras futuras](seguimiento-implementacion.md#mejoras-futuras) quedan registradas para priorización posterior.

Antes de despliegue, confirmar infraestructura mismo origen, configuración cookies/CORS, no-referrer, TLS, Mailjet y todos los bloqueadores del plan backend. La configuración cartográfica opcional se validó en el bloque 7. El proceso de creación prescinde de proveedores de mapas.
