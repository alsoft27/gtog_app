# Prompt inicial para una nueva sesión Codex

Copia el texto siguiente en Codex desde el repositorio donde se desarrollará el frontend. Ajusta únicamente la ruta de la carpeta si es distinta.

---

Vamos a implementar el frontend Angular de GTog. El backend ya está desarrollado y no quiero que lo modifiques. El diseño global v6 y la tipografía Inter están aprobados. La referencia es `docs/prototype/gtog-fresh-prototipo-global-v6.html`.

Primero lee el AGENTS.md de la raíz y la documentación de `docs/`, incluidos el seguimiento de implementación y OpenAPI. Consulta `docs/backend-reference/` para las reglas y casos de uso y verifica el estado actual del repositorio.

El titular instala Node.js manualmente, ejecuta `npm ci` y realiza las comprobaciones visuales, funcionales y de navegación. El asistente valida con compilación, análisis estático y pruebas unitarias sin navegador. Consulta el README de la raíz y AGENTS.md.

GTog debe escribirse exactamente así. Respeta la identidad aprobada, logo original, mobile-first y tema claro por defecto con icono de luna para alternar a oscuro. No inventes diseños, endpoints o funcionalidades, ni reproduzcas la lógica simulada del HTML. OpenAPI y los modelos definen el contrato y comportamiento real; el prototipo es referencia visual. Conserva la seguridad basada en sesión y CSRF, y la privacidad de enlaces públicos.

En esta primera intervención NO implementes código, NO instales dependencias, NO modifiques backend ni hagas commits. Quiero que:
1. Inspecciones el repositorio y verifiques si existe frontend, versiones de herramientas, convenciones y restricciones.
2. Contrastes los documentos con el contrato disponible en el repo; identifica discrepancias, dependencias y decisiones pendientes (Angular/Node, proxy, Google Places, despliegue).
3. Propongas la arquitectura concreta para este repositorio, la organización de carpetas y estrategia de pruebas, justificando diferencias frente a la propuesta.
4. Presentes el plan de la primera rebanada de implementación, archivos previstos, pruebas y criterios de aceptación.

Devuelve un informe conciso con evidencias de fichero/ruta, hallazgos y preguntas que realmente bloqueen. Separa lo verificado de lo propuesto. Espera mi autorización para empezar a implementar la primera rebanada. Trabajaremos incrementalmente y validaremos cada bloque.

---
