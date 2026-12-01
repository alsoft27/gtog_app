# GTog

Frontend Angular de GTog. El [paquete de diseño](docs/README.md) reúne el prototipo v6 aprobado, el contrato OpenAPI y los criterios de aceptación. El [seguimiento de implementación](docs/seguimiento-implementacion.md) recoge el estado de cada bloque.

## Preparar el entorno

Instala manualmente [Node.js 26.13.1 LTS](https://nodejs.org/en/blog/release/v26.13.1) por el procedimiento autorizado en tu equipo. En macOS con Apple Silicon, comprueba que la arquitectura es `arm64`. Usa el npm 11.20.0 incluido con Node. La versión de referencia está en [.node-version](.node-version).

Desde la raíz, verifica las versiones y ejecuta tú mismo la instalación de dependencias del proyecto.

```sh
node --version
node -p process.arch
npm --version
npm ci
npm ls --depth=0
```

Angular CLI 22.3.0, TypeScript 6.0.3, Vitest y Playwright son dependencias locales resueltas por el lockfile. El proyecto funciona sin gestores de Node ni paquetes npm globales.

## Validación técnica automatizada

```sh
npm run build
npm run build -- --configuration=visual --output-path=dist/gtog-visual
npm test
```

El análisis estático revisa el código, la configuración y los recursos. Vitest ejecuta las pruebas unitarias en Node con un DOM simulado. El build de producción se escribe en `dist/gtog/browser/`. La compilación visual comprueba por separado los escenarios de revisión y se escribe en `dist/gtog-visual/`.

## Revisión manual del bloque 1

Para volver a consultar los escenarios visuales aislados del bloque 1, ejecuta este comando desde la raíz.

```sh
npm run visual
```

| Ruta en `http://localhost:4200` | Escenario de revisión |
|---|---|
| `/__pruebas/cuenta` | Estructura de acceso y formulario simulado |
| `/__pruebas/anfitrion/eventos` | Panel vacío y navegación de anfitrión |
| `/__pruebas/invitacion/token-de-prueba` | Invitación no disponible sin navegación privada |

Los escenarios de prueba quedan fuera de producción y se pueden revisar sin backend. El proxy de desarrollo reenvía `/api/**` a `http://localhost:8080` por defecto y admite `GTOG_API_TARGET`.

La configuración y las pruebas de Playwright se conservan en `playwright.config.ts` y `e2e/`. Su ejecución es opcional y queda fuera de los criterios de aceptación. Las comprobaciones de cada bloque se registran en el [seguimiento](docs/seguimiento-implementacion.md).

## Revisión manual del bloque 2 · Cuenta

Inicia el backend según las instrucciones de su repositorio. Configura allí `PUBLIC_BASE_URL=http://localhost:4200` para que los enlaces de verificación y recuperación apunten al frontend y conserva las credenciales de MongoDB Atlas y correo en el entorno del backend. Para probar los correos reales, prepara Mailjet y deja desactivado el bypass de verificación local.

Arranca el frontend desde esta raíz.

```sh
npm start
```

El proxy usa `http://localhost:8080` como destino por defecto. Si tu backend de pruebas escucha en otro puerto, puedes arrancar el frontend con, por ejemplo, `GTOG_API_TARGET=http://localhost:8081 npm start`. Abre `http://localhost:4200` y usa ese mismo origen durante los recorridos para conservar las cookies.

| Ruta | Uso |
|---|---|
| `/` | Comprueba la sesión y abre Mis eventos o acceso. |
| `/login` | Iniciar sesión. |
| `/register` | Crear cuenta. |
| `/forgot-password` | Solicitar un enlace de recuperación. |
| `/verify-email#token=…` | Abrir el enlace real de verificación. |
| `/reset-password#token=…` | Abrir el enlace real de recuperación. |
| `/profile` | Perfil protegido de solo lectura, reenvío de verificación si procede y cierre de sesión. |

Los escenarios de `npm run visual` pertenecen al bloque 1. Para probar la autenticación real usa `npm start` y las rutas anteriores. El [seguimiento](docs/seguimiento-implementacion.md) incluye los casos manuales de cuenta.

## Revisión manual del bloque 3 · Dashboard y detalle

Usa el mismo arranque y proxy de la revisión de cuenta. Tras iniciar sesión, abre [Mis eventos](http://localhost:4200/events). El perfil y «Cerrar sesión» están disponibles desde la navegación del anfitrión.

| Ruta | Uso |
|---|---|
| `/events` | Listado, totales y controles locales de estado, tipo, búsqueda y orden. |
| `/events/:id` | Detalle de solo lectura desde «Ver evento» o «Ver borrador». |
| `/events/new` | Asistente de creación para anfitriones con correo verificado. |
| `/events/:id/edit-draft` | Retomar el borrador desde el detalle. |
| `/events/:id/manage` | Gestión del anfitrión con secciones de datos, respuestas o candidatas, plazo, invitados e inscripción pública. |
| `/events/:id/edit-draft?paso=configurar` | Configuración general de un borrador desde gestión. |
| `/events/:id/tracking` | Comparativa de resultados, seguimiento de invitados y cupo de inscripción. |
| `/events/:id/invitations` | Convocatoria de un evento publicado por correo, WhatsApp asistido o copia del enlace individual. |

Consulta los casos de verificación manual en el [seguimiento](docs/seguimiento-implementacion.md).

## Revisión manual del bloque 4 · Creación de eventos

Con el backend en marcha, ejecuta `npm start` y abre [Crear evento](http://localhost:4200/events/new). El formulario presencial pide el nombre del lugar, la dirección y, opcionalmente, indicaciones. Las fechas y horas se introducen por separado. Para un evento online, selecciona la plataforma e introduce el enlace de reunión. El teléfono de invitados permite buscar un país o prefijo y pegar un número internacional.

Con una versión del backend que implemente el [contrato sincronizado](docs/integracion-api.md#fechas-parciales-y-ubicación-presencial), prueba una fecha definida con solo fecha de inicio y una ubicación presencial con nombre y dirección. Reabre el borrador, añade o quita horas y publica. En un evento online de fecha definida, «Horas antes» exige hora de inicio. La consulta de fechas mantiene las candidatas con hora opcional y el plazo obligatorio.

Tras guardar el borrador, la URL conserva su ID. Puedes volver desde Mis eventos y retomar la configuración o añadir más invitados. El envío de invitaciones se inicia desde una pantalla separada una vez publicado el evento. Consulta el [seguimiento](docs/seguimiento-implementacion.md) para la validación de ambos tipos.

## Revisión manual del bloque 5 · Gestión de eventos

Con el backend disponible, ejecuta `npm start`. Desde Mis eventos, abre un borrador o un evento publicado y elige «Gestionar evento». Usa un evento de cada tipo y revisa los escenarios de modificación y confirmación del [seguimiento](docs/seguimiento-implementacion.md#bloque-5--gestión).

## Revisión manual del bloque 6 · Invitaciones y seguimiento

Con un evento publicado en el backend de pruebas, abre el detalle y elige «Ver seguimiento» o «Enviar invitaciones». Usa destinatarios de prueba para los envíos que decidas confirmar. El [seguimiento](docs/seguimiento-implementacion.md#bloque-6--invitaciones-y-seguimiento) recoge los casos de comparativa, envío, copia y confirmación.
