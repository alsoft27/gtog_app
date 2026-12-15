# AGENTS.md — GTog frontend

Estas instrucciones se aplican a todo el repositorio frontend de GTog. El backend se mantiene en el repositorio independiente `../gtog` y es la fuente de verdad funcional y técnica. El primer MVP está cerrado. Cualquier ampliación y el inicio del bloque 8 requieren autorización expresa.

## Mandato
Implementar el frontend Angular de **GTog** (G y T mayúsculas) conforme a GTog Fresh y al prototipo v6 aprobado con tipografía Inter. Trabajar por rebanadas pequeñas, sin refactorizaciones ajenas. Antes de iniciar, leer la documentación indicada a continuación. No modificar el backend ni su contrato sin autorización expresa del usuario.

## Documentación y fuentes de verdad
Todas las rutas siguientes son relativas a la raíz del repositorio.

- [README del repositorio](README.md) y [README del paquete](docs/README.md) para entorno, contexto y alcance.
- [Definición funcional](docs/definicion-frontend.md) y [modelos del backend](docs/backend-reference/) para comportamiento y reglas de negocio.
- [Sistema de diseño](docs/sistema-diseno.md), [prototipo v6 aprobado](docs/prototype/gtog-fresh-prototipo-global-v6.html) y [logo oficial](docs/assets/gtog-logo-oficial.png) para la referencia visual.
- [OpenAPI](docs/openapi.json) como contrato HTTP y [guía de integración](docs/integracion-api.md) para su consumo.
- [Arquitectura frontend](docs/arquitectura-frontend.md) y [auditoría del prototipo](docs/auditoria-prototipo.md).
- [Criterios de aceptación](docs/criterios-aceptacion.md), [plan incremental](docs/plan-implementacion.md) y [seguimiento de implementación](docs/seguimiento-implementacion.md).
- [Plan del backend](docs/backend-reference/plan-iteracion-1.md) para restricciones y bloqueadores de despliegue.
- [Correos transaccionales del backend](docs/backend-reference/correos-transaccionales.md) para el inventario de mensajes, sus rutas de destino y la validación con envíos reales.

OpenAPI gobierna el contrato HTTP; los modelos y casos de uso gobiernan las reglas de negocio; el prototipo v6 y el sistema de diseño gobiernan la presentación. Si existen discrepancias, documentarlas y consultar al usuario antes de resolverlas mediante cambios de contrato, alcance o diseño. No deducir reglas de negocio de la lógica simulada.

## Sincronización documental con el backend

Ante cambios funcionales o contractuales del backend, seguir este orden:

1. Sincronizar íntegramente la documentación de referencia procedente del backend.
2. Verificar su integridad frente a los originales mediante SHA-256 y actualizar el manifiesto documental.
3. Comparar las versiones y analizar el impacto de los cambios en Angular.
4. Actualizar la documentación propia del frontend afectada.
5. Implementar y verificar las adaptaciones.

El backend es la fuente de verdad del contrato API y de las reglas de negocio.

## Reglas obligatorias
- Prototipo v6 es referencia visual; reproducir la interfaz, no su lógica de demo. No incluir controles de demostración, datos ficticios ni links inventados en producción.
- Usar el logo PNG oficial extraído de v5; no redibujar, alterar proporciones ni duplicar wordmark. Claro por defecto, luna única accesible (activa=oscuro), persistir solo preferencia visual. Sin automático. Mobile-first. Usar Inter en toda la interfaz, con pesos 400/500/600/700/800 y fallback system-ui, sans-serif; mantener intacta la tipografía del logotipo.
- API relativa `/api`, sesión JSESSIONID HttpOnly, CSRF XSRF-TOKEN/X-XSRF-TOKEN para mutaciones fuera de `/api/invitations/**`. No JWT, no lectura de cookie HttpOnly. Obtener CSRF antes de escrituras incluso anónimas; proxy dev mismo origen. Join con credenciales. No almacenar tokens, contactos o datos privados en persistencia del navegador, ni telemetría, ni console. Referrer-Policy no-referrer en rutas públicas; preferir también cabecera HTTP.
- El contrato consolidado del primer MVP incluye 42 operaciones. Respetar DTO, IDs, enum, cuerpos sin contenido, códigos, fechas locales+IANA y proyecciones. No inventar endpoints. No seleccionar fecha definitiva, finalizar, borrar borradores, editar perfil ni importar CSV/agenda. No automatizar WhatsApp.
- Usar `canRespond`, `canChangeResponse`, `canJoin` del servidor. Mostrar `pollResults` únicamente cuando llegue en GET personal. Nunca derivar privilegios de UI o reloj cliente. El backend es autoridad.
- `DATE_POLL` usa IDs de candidata, `pollRevision`, lista vacía explícita; cambios de ronda invalidan votos; no reinterpretar disponibilidad como asistencia. `FIXED_DATE` usa IDs de opción y selección múltiple en una única respuesta por invitado. Tipo inmutable tras crear.
- Renderizar texto no confiable como texto. No innerHTML para nombres/comentarios, no bypass de sanitización, no URL insegura. No exponer email opcional de respuesta ni secretos de reunión fuera de la proyección recibida.
- Errores ProblemDetail centralizados, código estable cuando existe, índice/field si viene; no perder formulario ni repetir automáticamente escrituras. No asumir cuerpo JSON para 204 o 200 vacío; no confundir correo SENT con entrega. Manejar resultados parciales y recargar ante conflictos.
- Preferir Angular standalone, TypeScript estricto, formularios reactivos tipados, separación por features y servicios HTTP tipados. No introducir state manager global o UI framework sin necesidad y aprobación. No modificar backend para simplificar frontend.

## Entorno de desarrollo

- El titular del equipo instala Node.js manualmente, usa el npm incluido y ejecuta `npm ci` según el lockfile. `.node-version` registra la versión de referencia. Angular CLI, TypeScript, Vitest y Playwright son dependencias locales.
- El asistente desarrolla el código, compila, realiza análisis estático y ejecuta pruebas unitarias sin navegador. No instala herramientas ni dependencias, abre navegadores, ejecuta Playwright, arranca servidores, genera capturas automatizadas, interactúa con IntelliJ IDEA u otras aplicaciones del sistema operativo ni solicita permisos adicionales del sistema.
- El titular realiza manualmente las comprobaciones visuales, funcionales y de navegación. Se conserva la configuración y las pruebas de Playwright para uso futuro opcional con las instalaciones existentes de Chrome (`chrome`) y Edge (`msedge`). Su ejecución queda fuera de los criterios de aceptación.

## Pipeline de imagen

- El workflow manual de `alsoft27/gtog_app` usa `main` y un runner hospedado por GitHub. El runner instala con el lockfile, ejecuta las pruebas sin navegador y usa Docker para construir, validar y publicar por digest. Las restricciones del equipo local siguen vigentes.
- El titular autoriza por separado el push y la ejecución remota. El primer cierre del pipeline exige comprobar la publicación y la privacidad del paquete. [Procedimiento y evidencias](docs/pipeline-frontend.md)

## Modo de trabajo
1. Inspeccionar repo, AGENTS aplicables, herramientas y contrato real. Informar de diferencias y dependencias pendientes.
2. Proponer alcance y archivos de la rebanada. Implementarla tras autorización del usuario si implica decisiones no acordadas.
3. Registrar la compilación, el análisis estático y las pruebas unitarias sin navegador realmente ejecutados. Entregar al titular los pasos para la revisión manual de los recorridos, el contrato HTTP y la interfaz que correspondan.
4. Documentar decisiones, evidencias y asuntos pendientes. Esperar la validación funcional y visual y la aprobación expresa del titular antes de iniciar la siguiente rebanada.

## Gestión de commits

- Al terminar un bloque, completar la validación técnica y dejarlo pendiente de validación funcional y visual del titular. No hacer commits de forma automática.
- El titular puede autorizar la consolidación de cambios aprobados como parte de un cierre. El inicio de un nuevo bloque requiere su propia autorización.
- Cuando el titular apruebe un bloque y autorice el siguiente, hacer el commit del bloque aprobado antes de empezar cambios del nuevo bloque.
- Antes de cada commit, revisar `git status` y `git diff`, incluido el contenido preparado. Excluir credenciales, secretos, dependencias instaladas, artefactos de compilación, cachés, archivos temporales y cambios ajenos al desarrollo aprobado.
- Mantener cada bloque en un commit separado. Usar Conventional Commits con mensajes descriptivos en español.
- No modificar el histórico ni hacer push o despliegue sin autorización expresa del titular.

## Convenciones de implementación
- Mantener DTO y modelos de vista diferenciados cuando sea necesario; no usar `any` para ocultar incompatibilidades. Centralizar rutas API, configuración, tratamiento de errores y tokens de diseño.
- Mantener componentes cohesivos y reutilizar estilos compartidos; usar HTML semántico, etiquetas accesibles, foco visible y estados de carga, vacío y error. Evitar duplicación y abstracciones prematuras.
- No introducir secretos ni URLs de entorno fijas en código. Mantener el lockfile y justificar nuevas dependencias. No fijar Angular, Node ni herramientas antes del diagnóstico inicial y aprobación.
- En la primera intervención realizar únicamente análisis del repositorio y documentación, propuesta de arquitectura y plan del primer bloque. No generar código ni instalar dependencias hasta recibir autorización.
- Al cerrar cada bloque, informar de archivos modificados, criterios satisfechos, pruebas ejecutadas y resultados reales, limitaciones y decisiones pendientes.
