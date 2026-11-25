# Prompt inicial para una nueva sesión Codex

Copia el texto siguiente en Codex desde el repositorio donde se desarrollará el frontend. Ajusta únicamente la ruta de la carpeta si es distinta.

---

Vamos a implementar el frontend Angular de GTog. El backend ya está desarrollado y no quiero que lo modifiques. El diseño visual está aprobado; la referencia es `docs/gtog-frontend-design/prototype/gtog-fresh-prototipo-global-v5.html`.

Primero asimila el contexto completo de `docs/gtog-frontend-design/`: README, AGENTS.md, definición frontend, sistema de diseño, arquitectura propuesta, integración API, auditoría, criterios de aceptación, plan y OpenAPI. Consulta `backend-reference/` para las reglas y casos de uso; inspecciona también los AGENTS.md del repositorio y su estructura actual. Si el AGENTS.md del paquete está dentro de docs, úsalo explícitamente como instrucciones de esta sesión y propón cómo integrarlo en el AGENTS.md de la raíz sin borrar normas existentes.

GTog debe escribirse exactamente así. Respeta la identidad aprobada, logo original, mobile-first y tema claro por defecto con icono de luna para alternar a oscuro. No inventes diseños, endpoints o funcionalidades, ni reproduzcas la lógica simulada del HTML. OpenAPI y los modelos definen el contrato y comportamiento real; el prototipo es referencia visual. Conserva la seguridad basada en sesión y CSRF, y la privacidad de enlaces públicos.

En esta primera intervención NO implementes código, NO instales dependencias, NO modifiques backend ni hagas commits. Quiero que:
1. Inspecciones el repositorio y verifiques si existe frontend, versiones de herramientas, convenciones y restricciones.
2. Contrastes los documentos con el contrato disponible en el repo; identifica discrepancias, dependencias y decisiones pendientes (Angular/Node, proxy, Google Places, despliegue).
3. Propongas la arquitectura concreta para este repositorio, la organización de carpetas y estrategia de pruebas, justificando diferencias frente a la propuesta.
4. Presentes el plan de la primera rebanada de implementación, archivos previstos, pruebas y criterios de aceptación.

Devuelve un informe conciso con evidencias de fichero/ruta, hallazgos y preguntas que realmente bloqueen. Separa lo verificado de lo propuesto. Espera mi autorización para empezar a implementar la primera rebanada. Trabajaremos incrementalmente y validaremos cada bloque.

---
