# GTog Fresh | Paquete de implementación frontend

Diseño global v6 e Inter aprobados como referencia definitiva. El paquete vive en `docs/` y documenta el backend MVP R1–R12, la consulta de fechas y el muro de texto. El alcance funcional del primer MVP está cerrado. El inventario de correos y su validación se mantienen en la [referencia del backend](backend-reference/correos-transaccionales.md). El estado del frontend se registra en el [seguimiento de implementación](seguimiento-implementacion.md).

## Cómo utilizarlo

1. Consultar [AGENTS.md](../AGENTS.md) y el [README del repositorio](../README.md) para preparar el entorno.
2. Abrir `prototype/gtog-fresh-prototipo-global-v6.html` en el navegador para explorar la referencia visual con sus datos ficticios.
3. Ejecutar cada rebanada de `plan-implementacion.md` según `criterios-aceptacion.md` y registrar la evidencia en `seguimiento-implementacion.md`.

## Fuentes de verdad

- Diseño: prototipo v6, recurso de logo extraído de su cabecera y sistema de diseño. No reinterpretar.
- HTTP: `openapi.json` sincronizado desde el backend (51 operaciones en 41 rutas). Leer también las reglas de dominio y casos de uso en `backend-reference/`. Comprobar la integridad con `shasum -a 256 -c SHA256SUMS.txt` desde `docs/`.
- Comportamiento: `definicion-frontend.md` y `integracion-api.md`, derivados del contrato y de los modelos.
- Si hay contradicción entre fuentes, contrastar con el backend y sus tests; documentar el hallazgo y consultar antes de cambiar contrato o diseño. No implementar literalmente las simulaciones de JS.

## Referencias del backend

La integración de protección operativa usa el commit `f870cab05f1aac690d39f7fd459009a71c02f589` de `../gtog`. Los trece archivos versionados en su directorio `docs/` tienen una copia exacta en `backend-reference/`. Se incluyen los controles operativos y su ejemplo de configuración vinculado. El contrato también se conserva en `openapi.json`. El inventario de correos transaccionales recoge los destinos de los enlaces hacia Angular.

El manifiesto SHA-256 cubre los archivos versionados del paquete `docs/`, incluido el seguimiento, y excluye el propio manifiesto. La revisión de sincronización compara también las copias con sus originales en el backend.

## Contenido

| Archivo | Propósito |
|---|---|
| definicion-frontend.md | Recorridos, pantallas, permisos y estados |
| sistema-diseno.md | Identidad, tokens, componentes y responsive |
| arquitectura-frontend.md | Arquitectura Angular aprobada |
| despliegue-frontend.md | Imagen frontend y contrato de configuración, rutas, caché y salud para infraestructura |
| pipeline-frontend.md | Construcción, validación de imagen y npm, publicación en GHCR y confirmación de privacidad |
| integracion-api.md | Orquestación, errores y matriz completa de HTTP |
| criterios-aceptacion.md | Casos verificables |
| plan-implementacion.md | Rebanadas y condiciones de salida |
| auditoria-prototipo.md | Diferencias conocidas y límites de la revisión |
| prompt-inicial-codex.md | Inicio de sesión de implementación |
| openapi.json | Contrato entregado, sin modificaciones |
| backend-reference/ | Documentación fuente (definición funcional actualizada, casos, modelos, plan y copia idéntica de OpenAPI para enlaces relativos) |
| assets/ | Logo exacto extraído de v5 |
| prototype/ | HTML v6 aprobado con Inter |
| seguimiento-implementacion.md | Estado de los bloques, evidencias e incidencias |

## Límites

El prototipo carga Inter desde Google Fonts. El frontend aloja su propia copia con la licencia OFL. La creación usa ubicaciones textuales. La vista del invitado ofrece Mapbox bajo demanda con configuración opcional. Los bloqueadores de publicación del backend siguen vigentes.
