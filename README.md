# GTog

Frontend Angular de GTog. El [paquete de diseño](docs/README.md) reúne el prototipo v6 aprobado, el contrato OpenAPI y los criterios de aceptación. El [seguimiento de implementación](docs/seguimiento-implementacion.md) recoge el estado de cada bloque. El alcance funcional del primer MVP está cerrado y aprobado desde el 2 de diciembre de 2026. Incluye la edición de eventos publicados, el muro social y la integración con los [correos transaccionales del backend](docs/backend-reference/correos-transaccionales.md). La revisión final del frontend (8.1) y la adaptación al flujo seguro de autenticación (8.2) están aprobadas. El [bloque 8.4 queda cerrado](docs/seguimiento-implementacion.md#cierre-definitivo-tras-8410) tras incorporar la inscripción con respuesta, las participaciones autenticadas, la eliminación de eventos propios y el seguimiento de invitaciones automáticas. El alcance funcional permanece congelado para la primera publicación.

## Despliegue en contenedor

El bloque 8.3.3.2 prepara una única imagen de producción por versión y arquitectura. NGINX sirve Angular en el puerto interno `8080`. Cada despliegue proporciona un JSON público montado en solo lectura en `/etc/gtog/config/runtime.json`. El [contrato para `gtog_infra`](docs/despliegue-frontend.md) describe la construcción, los montajes, la salud y las comprobaciones pendientes en Docker.

El workflow manual **Imagen del frontend** valida y publica esa imagen por digest en GHCR. La ejecución #2 verificó la primera publicación y el propietario confirmó que el paquete es privado. [Procedimiento y evidencia](docs/pipeline-frontend.md#cierre-del-bloque)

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
npm run build -- --configuration=development --output-path=dist/gtog-development
npm run build -- --configuration=visual --output-path=dist/gtog-visual
npm test
./node_modules/.bin/tsc --noEmit -p tsconfig.app.json
./node_modules/.bin/tsc --noEmit -p tsconfig.visual.json
./node_modules/.bin/tsc --noEmit -p tsconfig.spec.json
(cd docs && shasum -a 256 -c SHA256SUMS.txt)
git diff --check
```

El análisis estático revisa el código, la configuración y los recursos. Vitest ejecuta las pruebas unitarias en Node con un DOM simulado. El build de producción se escribe en `dist/gtog/browser/`. La compilación visual comprueba por separado los escenarios de revisión y se escribe en `dist/gtog-visual/`.

El paquete de implementación identifica la revisión del backend usada para comparar ambas copias de OpenAPI y las referencias documentales. El seguimiento recoge la evidencia del cierre y el inventario de mejoras futuras, incluida la recuperación de la ruta protegida tras iniciar sesión. [Origen de las referencias](docs/README.md#referencias-del-backend) · [Mejoras futuras](docs/seguimiento-implementacion.md#mejoras-futuras)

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

## Revisión manual de cuenta · Bloque 8.2

Inicia el backend según las instrucciones de su repositorio. Configura allí `PUBLIC_BASE_URL=http://localhost:4200` para que los enlaces de verificación, recuperación, invitación y seguimiento apunten al frontend y conserva las credenciales de MongoDB Atlas y correo en el entorno del backend. Para validar sin enviar correo real, utiliza un entorno de pruebas con transporte que capture los mensajes y abre los enlaces generados allí.

Arranca el frontend desde esta raíz.

```sh
npm start
```

El proxy usa `http://localhost:8080` como destino por defecto. Si tu backend de pruebas escucha en otro puerto, puedes arrancar el frontend con, por ejemplo, `GTOG_API_TARGET=http://localhost:8081 npm start`. Abre `http://localhost:4200` y usa ese mismo origen durante los recorridos para conservar las cookies.

| Ruta | Uso |
|---|---|
| `/` | Comprueba la sesión y abre Mis eventos o acceso. |
| `/login` | Iniciar sesión. |
| `/register` | Solicitar una cuenta con nombre y correo. |
| `/resend-verification` | Solicitar públicamente otro enlace de activación. |
| `/forgot-password` | Solicitar un enlace de recuperación. |
| `/verify-email#token=…` | Abrir el enlace y establecer la contraseña para activar la cuenta. |
| `/reset-password#token=…` | Abrir el enlace real de recuperación. |
| `/profile` | Perfil protegido de solo lectura y cierre de sesión. |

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
| `/events/:id/edit` | Editor de un evento publicado. Ante una reprogramación con respuestas, pide confirmación antes de guardar. |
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

## Revisión manual del bloque 7 · Experiencia del invitado

Con el backend de pruebas disponible y su `PUBLIC_BASE_URL` configurada para el origen del frontend, ejecuta `npm start`. Abre los enlaces reales que ofrece el anfitrión.

Usa una versión del backend con el contrato plural de fecha definida. Cada guardado sustituye la selección completa. En seguimiento, «Total de selecciones» incluye las opciones históricas y puede ser mayor que el número de invitados que han respondido. [Contrato de integración](docs/integracion-api.md).

| Ruta | Uso |
|---|---|
| `/r/:token` | Consultar la invitación, marcar una o varias opciones de fecha definida o indicar disponibilidad, y editar según permiso del backend. |
| `/j/:joinToken` | Consultar el evento y confirmar la respuesta en la misma página. Con sesión se usa la identidad de cuenta. |
| `/events?tab=participo` | Consultar las participaciones de la cuenta y volver desde el detalle. |
| `/participations/:eventId` | Ver el evento, gestionar la respuesta, consultar el muro y descargar el calendario cuando corresponda. |

### Muro del evento

El muro de texto aparece en el detalle del anfitrión, la invitación individual y el detalle de Participo. Desde el alta, la confirmación ofrece la invitación solo si la respuesta autoriza su enlace. Usa el backend con las operaciones de muro sincronizadas en OpenAPI. [Recorridos de validación manual](docs/seguimiento-implementacion.md#ampliación-previa-al-bloque-8--muro-social).

La [revisión integral de 8.4.6](docs/seguimiento-implementacion.md#recorrido-manual-previsto-para-846) reúne los casos de alta, activación, continuación, Participo y regresión.

## Mapbox opcional

El mapa usa [Search Box API](https://docs.mapbox.com/api/search/search-box/#text-search) para la búsqueda temporal y Static Images para la imagen. Se carga al pulsar «Ver mapa» y funciona sin instalar paquetes. La página puede mostrar la dirección y las indicaciones y completar sus operaciones aunque el mapa esté desactivado.

1. Crea un token público `pk.` dedicado, con `styles:tiles` para la imagen estática y sin permisos de escritura ni ámbitos secretos. En desarrollo, autoriza el origen que usarás, por ejemplo `http://localhost:4200`. La restricción del token de producción y la comprobación real quedan pendientes de 8.3.7. [Gestión de tokens](https://docs.mapbox.com/accounts/guides/tokens/) · [Static Images](https://docs.mapbox.com/api/maps/static-images/)
2. Si el fichero aún no existe, copia `public/config/mapbox.example.json` a `public/config/mapbox.json`. Introduce tu token en `publicToken`. Git ignora ese fichero.
3. Ejecuta `npm start` y abre un enlace de invitación presencial en `http://localhost:4200`. Pulsa «Ver mapa». Comprueba el marcador violeta grande, el centro y la atribución. Comprueba el aviso de ubicación orientativa debajo de la imagen. Las coordenadas válidas del servidor usan zoom 16 y ofrecen «Cómo llegar». Las obtenidas por búsqueda usan zoom 15 y permiten consultar la imagen.

Ejemplo con un token ficticio

```json
{
  "schemaVersion": 1,
  "publicToken": "pk.token-ficticio-de-prueba"
}
```

En `npm start`, el fichero es opcional, se lee al pulsar «Ver mapa» y sigue admitiendo el formato anterior con `publicToken`. En contenedores, Angular valida el JSON público del montaje antes de arrancar y exige `schemaVersion: 1`. Un fichero válido sin token público deja el mapa desactivado. Search Box y Static Images se consultan únicamente al pulsar «Ver mapa». [Contrato de configuración y montaje](docs/despliegue-frontend.md#configuración-pública)

Si el despliegue aplica CSP, permite el origen propio y `https://api.mapbox.com` en `connect-src` y `blob:` en `img-src`. El documento y las consultas de Mapbox aplican `strict-origin` para limitar el referente al origen. Los enlaces de reunión y de indicaciones usan `no-referrer`. [Referente y restricción de tokens](https://docs.mapbox.com/mapbox-search-js/guides/security/)

El [seguimiento de 8.4.9](docs/seguimiento-implementacion.md#bloque-849--correcciones-previas-a-la-publicación) recoge los casos manuales de búsqueda y el comportamiento ante errores.
