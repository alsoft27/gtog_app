# GTog Fresh | Paquete de implementación frontend

**Versión 1.0 — 25 de noviembre de 2026.** Diseño global v5 aprobado. Backend MVP R1–R12 y consulta de fechas implementados según la documentación entregada. Frontend Angular por iniciar.

## Cómo utilizarlo

1. Descomprimir en una carpeta de documentación del repositorio frontend (propuesta: `docs/gtog-frontend-design/`). Mantener el ZIP original como referencia.
2. Abrir `prototype/gtog-fresh-prototipo-global-v5.html` en un navegador. Es la simulación visual aprobada; no tiene conexión con el backend.
3. Leer `AGENTS.md` y usar `prompt-inicial-codex.md` en una sesión nueva de Codex dedicada al frontend. Si ya existe AGENTS.md en la raíz, integrar estas directrices sin sustituir las del repositorio. El archivo incluido en docs no gobierna automáticamente archivos Angular fuera de esa carpeta.
4. Pedir a Codex un diagnóstico inicial del repositorio y una propuesta de primera rebanada. Verificar contrato y entorno reales antes de instalar dependencias o cambiar código.
5. Ejecutar las rebanadas de `plan-implementacion.md`, verificando cada una contra `criterios-aceptacion.md`.

## Fuentes de verdad

- Diseño: prototipo v5, recurso de logo extraído de su cabecera y sistema de diseño. No reinterpretar.
- HTTP: `openapi.json` original (36 operaciones). Leer también las reglas de dominio y casos de uso en `backend-reference/`; un esquema opcional no invalida una regla de negocio documentada.
- Comportamiento: `definicion-frontend.md` y `integracion-api.md`, derivados del contrato y de los modelos.
- Si hay contradicción entre fuentes, contrastar con el backend y sus tests; documentar el hallazgo y consultar antes de cambiar contrato o diseño. No implementar literalmente las simulaciones de JS.

## Contenido

| Archivo | Propósito |
|---|---|
| AGENTS.md | Restricciones para el agente |
| definicion-frontend.md | Recorridos, pantallas, permisos y estados |
| sistema-diseno.md | Identidad, tokens, componentes y responsive |
| arquitectura-frontend.md | Propuesta Angular, no arquitectura ya implantada |
| integracion-api.md | Orquestación, errores y matriz completa de HTTP |
| criterios-aceptacion.md | Casos verificables |
| plan-implementacion.md | Rebanadas y condiciones de salida |
| auditoria-prototipo.md | Diferencias conocidas y límites de la revisión |
| prompt-inicial-codex.md | Inicio de sesión de implementación |
| openapi.json | Contrato entregado, sin modificaciones |
| backend-reference/ | Documentación fuente (definición funcional actualizada, casos, modelos, plan y copia idéntica de OpenAPI para enlaces relativos) |
| assets/ | Logo exacto extraído de v5 |
| prototype/ | HTML aprobado intacto |

## Límites

No incluye una aplicación Angular implementada ni resultados de integración en vivo. La tipografía del prototipo se carga desde Google Fonts; en producción se propone servirla localmente respetando su licencia. No se distribuyen fuentes. No se han confirmado versiones de Angular/Node, estructura de repositorio, URL API, clave de Google Places ni configuración de despliegue. Los bloqueadores de publicación del backend siguen vigentes. Los datos del HTML son ficticios.
