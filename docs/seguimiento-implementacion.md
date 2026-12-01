# Seguimiento de implementación de GTog

## Bloques

| Bloque | Estado | Evidencia y siguiente validación |
|---|---|---|
| 0 · Descubrimiento | Completado | Contrato de 36 operaciones identificado y contrastado con el repositorio backend. Arquitectura y plan de pruebas aprobados. |
| 1 · Inicialización y fundaciones visuales | Cerrado y aprobado | Builds de producción y visual correctos, ocho pruebas unitarias en verde y validación visual manual aprobada expresamente por el titular. |
| 2 · Cuenta | Cerrado y aprobado | Builds correctos y 30 pruebas unitarias en verde. El titular completó la validación funcional y visual y aprobó el resultado. |
| 3 · Dashboard y detalle | Cerrado y aprobado | Builds correctos y 42 pruebas unitarias en verde. El titular aprobó la revisión manual. Las tarjetas, los filtros y el detalle con eventos reales se comprobarán durante la validación del bloque 4. |
| 4 · Creación | Cerrado y aprobado por el titular | Validación funcional y visual completa. Implementación consolidada en `59e1007`. Builds de producción y visual, tipado y 82 pruebas unitarias correctos. |
| 5 · Gestión | Cerrado y aprobado por el titular | Validación funcional y visual completa. Builds de producción y visual, tipado y 91 pruebas unitarias correctos. |
| 6 · Invitaciones y seguimiento | Cerrado y aprobado por el titular | Validación funcional y visual completa, incluidos el rediseño de convocatoria y la unificación de listados. Compilaciones, tipado y 109 pruebas unitarias correctos. |
| 7–8 | Pendientes | El bloque 7 comienza tras consolidar el bloque 6 en Git. |

## Decisiones vigentes

- Angular y CLI 22.3.0, Node.js 26.13.1 LTS, npm 11.20.0 y TypeScript 6.0.3. El titular del equipo instala Node manualmente y ejecuta `npm ci`. El [README](../README.md) contiene los comandos.
- El asistente valida mediante compilación, análisis estático y pruebas unitarias sin navegador. El titular valida manualmente el diseño, la navegación y el comportamiento. Se conserva Playwright para uso futuro opcional con Chrome y Edge ya instalados, fuera de los criterios de aceptación.
- El prototipo global v6 con Inter es la referencia definitiva. La aplicación sirve Inter localmente. Los escenarios de prueba usan una configuración Angular separada.

## Validación técnica automatizada · 27 de noviembre de 2026

| Verificación | Resultado |
|---|---|
| `node --version`, `node -p process.arch`, `npm --version`, `npm ls --depth=0` | Node 26.13.1 en arm64, npm 11.20.0 y dependencias directas acordes con el proyecto. |
| `npm run build` | Correcto. 237,59 kB iniciales, 65,36 kB de transferencia estimada. Salida en `dist/gtog/browser/`. |
| `npm run build -- --configuration=visual --output-path=dist/gtog-visual` | Correcto. Los escenarios de cuenta, anfitrión e invitación compilan en tres módulos con carga diferida y salida separada. |
| `npm test` | **8/8**, en dos archivos. Vitest con jsdom comprobó el valor inicial, la persistencia, el almacenamiento inválido o bloqueado, la semántica de la luna, la conservación del campo proyectado, el logo y la estructura pública. |
| TypeScript y comprobación de artefactos | Correctos los tres `tsc --noEmit` de aplicación, visual y unitarias. Se verificó la sintaxis de la configuración y archivos de Playwright sin ejecutarlos. Los recursos se copiaron íntegros en ambos builds y las rutas de prueba están ausentes de producción. |
| Revisión estática frente a v6 | PNG idéntico al oficial y al incrustado en v6. Coinciden los once tokens comparados en los dos temas y el degradado de acceso. Se revisaron Inter local con OFL, el ancho de la cabecera y el logo, los puntos de cambio responsive, el espacio para la navegación inferior, el foco visible y los campos de 44 px. |

Los avisos de instalación comunicados para `@parcel/watcher`, `esbuild`, `fsevents`, `lmdb` y `msgpackr-extract` no impidieron estas compilaciones ni las pruebas unitarias. `allowScripts` y las dependencias se conservaron.

La comprobación de tipos independiente de las pruebas E2E queda fuera del cierre técnico. El intento con `tsc --types node` indicó que las declaraciones `@types/node` no están disponibles en la instalación actual. Se comprobó la sintaxis de esos archivos con el compilador TypeScript ya instalado.

## Validación manual y cierre del bloque 1

Arrancar con `npm run visual` y consultar las tres rutas del [README](../README.md). Comparar con el [prototipo v6](prototype/gtog-fresh-prototipo-global-v6.html) y revisar:

- **A01–A02.** Claro inicial sin preferencia incluso con el sistema en oscuro, luna única operable con teclado, cambio inmediato sin perder los campos y restauración al recargar.
- **A03.** Anchos 320, 375, 768 y 1280 px y zoom al 200 %. Comprobar foco, legibilidad del formulario, ausencia de desbordamiento horizontal y navegación inferior sin tapar acciones.
- **A04 parcial.** Abrir directamente la invitación de prueba. La pantalla pública carece de navegación privada. El bloque 7 cubrirá el enlace con token real y la integración con el backend.
- **A43 parcial.** Comparar logo y capitalización GTog, Inter, colores, degradado, alineación y espaciado en ambos temas. Usar los escenarios equivalentes de acceso, panel vacío e invitación no disponible. Los fixtures ilustran las estructuras y los estados de prueba. Los recorridos con API corresponden a bloques posteriores.

Antes del cambio de metodología pasaron siete casos de Playwright en Chrome de escritorio. Fue una ejecución preliminar y no constituye cobertura de Edge o móvil. La ejecución completa se interrumpió. El titular realizó la validación visual manual y aprobó expresamente el resultado. El bloque 1 queda cerrado con esa conformidad.

## Bloque 2 · Cuenta

El alcance del [plan](plan-implementacion.md) incluye bootstrap CSRF, autenticación, registro, verificación, recuperación, perfil de solo lectura y protección de rutas. Se implementaron los formularios de acceso, alta, recuperación y nueva contraseña, la confirmación de verificación y, en el perfil protegido, el reenvío de la verificación y el cierre de sesión. Las pantallas reutilizan el layout aprobado, las variables de color, el logo, Inter y el selector de tema. Los formularios tienen estados de carga, validación y error.

| Operación | Uso y resultado de éxito |
|---|---|
| `GET /api/auth/me` | Perfil y verificación actualizados, 200. El 401 anónimo se admite como bootstrap de CSRF. |
| `POST /api/auth/login` | `email` y `password`, 200 con cuenta. |
| `POST /api/auth/register` | `name`, `email`, `rawPassword` y `timeZone`, 201 con cuenta. El registro no inicia sesión. |
| `POST /api/auth/verify-email` | `token`, 200 vacío. Después se consulta `/me`. |
| `POST /api/auth/resend-verification` | Sin cuerpo de petición, 204. Confirmación uniforme. |
| `POST /api/auth/forgot-password` | `email`, 202 vacío. Confirmación uniforme. |
| `POST /api/auth/reset-password` | `token` y `newPassword`, 200 vacío. Requiere volver a iniciar sesión. |
| `POST /api/auth/logout` | Sin cuerpo de petición, 204. Después se limpia el estado en memoria. |

- La sesión usa la cookie del backend y el perfil vive en memoria. La navegación a `/profile` consulta `/me`. Ante un fallo de conexión o del servidor se impide el acceso y se ofrece volver a comprobar. El backend devuelve el mismo 401 sin sesión y para una sesión invalidada. El frontend solo muestra «sesión caducada» cuando ya conocía una sesión o el 401 llega durante una acción privada.
- Para escrituras relativas bajo `/api/`, el interceptor obtiene la cookie CSRF cuando falta y envía su valor en `X-XSRF-TOKEN`. Si el bootstrap no produce la cookie, la escritura se detiene. Las invitaciones públicas se excluyen de este tratamiento. Los fallos se traducen a mensajes de cuenta sin mostrar el cuerpo de error ni repetir escrituras automáticamente.
- Los tokens de correo se toman del fragmento, se retiran de la URL y permanecen en memoria durante el flujo. Los clientes de cuenta comprueban los códigos, los cuerpos vacíos y la estructura de la cuenta antes de presentar un éxito.
- `/profile` es el destino tras iniciar sesión. La interfaz de listado y la puerta de creación se conectarán al incorporar las rutas de eventos en los bloques 3 y 4. El alta por enlace y la cookie pública se validarán en el bloque 7. No se identificaron cambios imprescindibles en el backend.

### Validación técnica del bloque 2

| Comprobación | Resultado |
|---|---|
| `npm run build` | Correcto. 271,86 kB iniciales y 74,09 kB de transferencia estimada. Cuenta y perfil se cargan por demanda. |
| `npm run build -- --configuration=visual --output-path=dist/gtog-visual` | Correcto. Conserva los escenarios aislados del bloque 1. |
| `npm test` | 30/30 pruebas en seis archivos. Las pruebas de contrato con `HttpTestingController` comprueban los ocho métodos, cuerpos y códigos, bootstrap CSRF, exclusión de invitaciones, errores y protección de perfil. Las pruebas de componente comprueban acciones y estados en jsdom. |
| `tsc --noEmit` para aplicación, visual y pruebas | Correcto en las tres configuraciones. El OpenAPI local coincide con el del backend vecino. |

### Validación manual y cierre del bloque 2

El titular completó la validación funcional y visual y aprobó el resultado. Los recorridos siguientes quedan como referencia de revisión.

Para conectar, sigue el [README del repositorio](../README.md). Usa el backend real detrás del proxy, `PUBLIC_BASE_URL=http://localhost:4200` en el backend y el correo de pruebas configurado. La comprobación HTTP contra Spring y la revisión visual requieren ejecutar el entorno manualmente.

1. **A05.** Abre `/profile` sin sesión y comprueba que termina en acceso. Desde una primera visita, observa el 401 de `/me` y la cookie XSRF, el POST con cabecera CSRF y el inicio de sesión mediante `JSESSIONID` HttpOnly. Con una clave errónea, verifica el aviso, la conservación del correo y el borrado de la contraseña. Recarga el perfil con sesión activa.
2. **A06–A07.** Registra una cuenta sin bypass y comprueba que el 201 no abre sesión. Entra como usuario sin verificar, revisa el perfil y solicita otro correo. Abre el enlace recibido y comprueba que desaparece el fragmento antes de confirmar. Verifica el cambio del estado en el perfil, el mensaje de enlace usado o inválido y el cierre de sesión. Si tienes el bypass local activado para un recorrido separado, el registro debe reflejar que el correo ya está verificado.
3. **A06 y A08.** Compara la recuperación para un correo existente y uno inexistente. Abre el enlace real, valida longitud y coincidencia, guarda la contraseña y comprueba que la anterior deja de funcionar y la nueva exige iniciar sesión. Prueba un enlace usado o inválido.
4. **A41, alcance Cuenta.** Revisa que las escrituras incluyan CSRF, que tras cerrar sesión se pueda volver a obtener la cookie y que el frontend trate las cookies bloqueadas o el backend caído como error. La verificación de la cookie y escritura de alta pública queda para el bloque 7.
5. **Fidelidad visual.** Revisa las pantallas nuevas en claro y oscuro, a anchura móvil y de escritorio, con teclado. Comprueba el foco, las etiquetas, los estados de error y que los formularios conserven el espaciado de v6.

### Mejora pendiente del backend

- Rechazar la contraseña actual durante el restablecimiento. La validación se incorporará en el backend. Queda aplazada y el avance del frontend puede continuar.

## Bloque 3 · Dashboard y detalle

Los bloques 1 y 2 se consolidaron antes de iniciar el bloque 3 en `bc80e79a69bbc114c0f655f2225378929c33c3ca`, «feat: implementar fundaciones visuales y gestión de cuenta de GTog».

- `/events` es el destino tras login. El dashboard reutiliza la navegación de anfitrión de v6 y da acceso al perfil y, desde este, al cierre de sesión. Se distinguen carga, error con reintento, lista vacía y filtros sin resultados.
- Se integraron `GET /api/events` para el listado y `GET /api/events/{id}` para el detalle de solo lectura. El listado utiliza una sola lectura. El 401 de una lectura privada limpia la sesión en memoria y vuelve a acceso. El 404 del detalle da el mismo aviso para un evento ajeno o inexistente.
- Los filtros de estado y tipo, la búsqueda por título y la ordenación funcionan sobre la proyección recibida. Como el contrato carece de orden de consulta, se conserva por defecto el orden recibido. Las opciones locales ordenan por título o por inicio local, con las consultas de fechas al final. La fila de búsqueda, tipo y orden usa los controles de GTog Fresh.
- Las tarjetas muestran el estado, la modalidad y los contadores del servidor. Para las consultas se distingue disponibilidad de asistencia. El listado no contiene lugar, plataforma, zona horaria ni número de candidatas. Por eso las tarjetas muestran la modalidad y la hora civil disponible, y el detalle consulta el lugar, la zona y las candidatas cuando proceden.
- `/events/new` es una entrada reservada para usuarios verificados. `/events/:id/edit-draft` y `/events/:id/manage` presentan el detalle de solo lectura con un aviso de disponibilidad futura. Las operaciones de creación y edición corresponden a los bloques 4 y 5. El panel por evento con invitados y respuestas corresponde al bloque 6.

### Validación técnica del bloque 3

| Comprobación | Resultado |
|---|---|
| Build de producción y build visual aislado | Correctos. 273,20 kB iniciales en producción y 74,46 kB de transferencia estimada. Dashboard y detalle se cargan por demanda. |
| `npm test` | 42/42 pruebas en ocho archivos, con Vitest y jsdom. Cubren el destino tras login, guards, 401 y 404, reintento, vacío, filtros, orden, contadores, seguridad del texto y detalle de consultas. |
| `tsc --noEmit` | Correcto para aplicación, pruebas y escenarios visuales. El OpenAPI sigue siendo idéntico al del backend. |

### Validación manual y cierre

El titular aprobó el bloque. La cuenta aún carecía de eventos. La comprobación de las tarjetas, los filtros y el detalle con datos reales se traslada a la validación del bloque 4.

Arranca con `npm start` siguiendo el [README](../README.md) y usa el backend real. El asistente no ejecutó pruebas con navegador ni contra el backend en ejecución.

1. Inicia sesión y comprueba que llegas a `/events`. Verifica el menú superior y el inferior en móvil, el perfil, su enlace de vuelta y el cierre de sesión. Comprueba el acceso directo sin sesión.
2. Con eventos de ambos tipos y distintos estados, comprueba tarjetas y totales, filtros combinados, búsqueda sin tildes, orden original y orden local. Prueba un usuario sin eventos, una búsqueda sin resultados y el reintento tras un fallo de carga.
3. Abre un detalle de fecha fija y otro de consulta. Revisa zona, hora, orden de candidatas y una candidata sin hora. Comprueba el 404 genérico y que las consultas no presentan disponibilidad como asistencia.
4. Valida las entradas reservadas y la redirección a verificación al abrir creación con una cuenta sin verificar. Comprueba el logo, tipografía, tarjetas, espaciado y legibilidad en claro y oscuro, con teclado y en móvil y escritorio.

## Bloque 4 · Creación

El bloque 3 se consolidó en `66a097c98406d5714110d7cbd715d26b851df6f5`, «feat: implementar dashboard y detalle de eventos», antes de iniciar estos cambios.

- El asistente usa la barra y las tres etapas de v6, con resumen independiente. La modalidad precede al tipo. Fecha definida separa fecha y hora de inicio y finalización. Solo requiere fecha de inicio. Las horas y el fin se guardan con la precisión informada. Fecha por definir envía candidatas con hora opcional y plazo obligatorio. El tipo queda bloqueado al guardar.
- `/events/new` crea un único borrador. `/events/:id/edit-draft` lo recupera y conserva las identidades de opciones o candidatas al guardar. Una creación sin confirmación requiere revisar Mis eventos antes de intentar otra. Ante un conflicto, el asistente conserva la información de la pantalla y solicita recargar el borrador antes de repetir la operación.
- En el segundo paso se pueden añadir, editar o quitar filas pendientes antes del lote. Los invitados guardados se recuperan del servidor. Los fallos de validación se vinculan a su fila. Ante una respuesta de lote perdida se consulta la lista persistida antes de permitir reintentos.
- La intención de habilitar el enlace se guarda en borrador. El enlace se consulta tras publicar, cuando el servidor lo genera. El cupo y la cookie de alta corresponden al backend. El navegador puede repetir la inscripción si pierde esa cookie, según el contrato funcional. El formulario de alta pública, la gestión de invitados persistidos y el envío quedan para los bloques respectivos.
- El formulario presencial pide lugar y dirección con indicaciones opcionales. Guarda los metadatos técnicos ya existentes para el mismo lugar y dirección. El contrato permite guardar y publicar una ubicación textual. Si cambia el lugar o la dirección, el PUT reemplaza la ubicación sin conservar los metadatos anteriores. El enlace se presenta como texto y la acción «Enviar invitaciones» queda deshabilitada hasta el bloque de convocatoria.
- La plataforma se elige sin opción inicial mediante `PlatformField`. Los borradores recuperan plataformas conocidas o el nombre personalizado. El enlace de conexión sigue siendo independiente.
- Los invitados usan `InternationalPhoneField`, reutilizable en gestión y alta pública. Consulta un catálogo local de 245 regiones de libphonenumber, parte de España para nuevas entradas, conserva el prefijo al editar, acepta pegado internacional y evita enviar el prefijo solo.
- La visualización futura de la ubicación del invitado se planifica para el bloque 7 con un adaptador y Mapbox como proveedor inicial. Los resultados de búsqueda serán temporales. Se mantienen dirección e indicaciones si no hay coincidencia fiable o el proveedor falla.

### APIs

| Etapa | Operaciones |
|---|---|
| Configurar | `POST /api/events`, `GET /api/events/{id}`, `PUT /api/events/{id}`, `PUT …/response-options` o `PUT …/candidate-dates` cuando cambia la lista. |
| Invitados | `GET …/guests`, `POST …/guests/batch` y `PUT …/public-invitation` para la intención. |
| Publicar | `POST …/publish` y `GET …/public-invitation` si el evento publicado tiene el enlace habilitado. |

### Validación inicial del bloque 4

- Build de producción y build visual aislado correctos. El asistente se carga por demanda.
- `tsc --noEmit` correcto en las configuraciones de aplicación, visual y pruebas.
- `npm test`, 51 de 51 pruebas en diez archivos. La cobertura nueva incluye DTO de ambos tipos, fecha local y horas opcionales, creación sin duplicados en el flujo, IDs de opciones, revisión de candidatas, errores por fila, reconciliación de lote y publicación separada.
- El titular revisó el flujo y solicitó los ajustes de fecha, plataforma, teléfono y ubicación antes de la aprobación definitiva.

### Sincronización e impacto del contrato

Se copiaron OpenAPI, definición funcional, casos de uso, modelos de evento e invitado y plan de iteración 1 desde el backend. Se comprobó también el modelo de usuario, que ya coincidía. Las dos copias de OpenAPI coinciden con el original. El titular informó de 1.273 pruebas correctas en `mvn clean verify` del backend.

Se mantienen las 36 operaciones. Cambian escritura de borradores, listado, detalle y las futuras proyecciones de invitación y alta. El impacto Angular alcanza DTO, validación HTTP, asistente, ordenación y presentación. El contrato mantiene el formato antiguo para otros clientes. El frontend escribe únicamente los campos temporales nuevos y la ubicación se reemplaza según el contrato. En el bloque 7 se usarán los indicadores de disponibilidad del servidor. La transición automática a `FINISHED` sigue pendiente.

### Validación técnica anterior a la sincronización

- Build de producción y build de configuración visual correctos. Tipado sin emisión correcto para aplicación, visual y pruebas.
- `npm test` con 62 pruebas correctas en 12 archivos. Incluye borrado de horas, plazo de consulta, recuperación de plataformas y prefijos, normalización de teléfonos, retención de metadatos y bloqueo de escrituras incompatibles. Se ejecutó también la suite de los bloques anteriores.
- Se verificaron las sumas de la documentación y la coincidencia del OpenAPI con el repositorio backend. La nueva revisión funcional y visual queda pendiente.

### Validación técnica tras la sincronización

- `npm run build` correcto. El asistente sigue cargándose por demanda.
- `npm run build -- --configuration=visual --output-path=dist/gtog-visual` correcto para los escenarios aislados.
- `tsc --noEmit` correcto para aplicación, visual y pruebas. `npm test` con 68 pruebas correctas en 12 archivos. Las nuevas comprobaciones cubren peticiones de fechas parciales, edición, medianoche, visibilidad, ubicación textual, publicación, ordenación y presentación. Las pruebas HTTP usan las herramientas de prueba de Angular.
- Verificación SHA-256 satisfactoria frente a los originales y frente al manifiesto local. `git diff --check` correcto. La validación contra el backend real y la revisión en navegador quedan a cargo del titular.

### Ajustes visuales previos a la aprobación definitiva

El titular completó la validación funcional del bloque 4 y solicitó ampliar el resumen previo a publicar y actualizar los iconos de plataforma. `EventPreview` presenta el borrador confirmado y sus invitados persistidos, con cinco visibles inicialmente. Consulta el cupo real en `GET /api/events/{id}/dashboard` solo si la inscripción está habilitada. La vista previa mantiene la precisión de las fechas y permite regresar a edición del evento o de los invitados.

Se incorporaron los SVG locales propios `public/brand/event-preview.svg` para la iconografía del resumen y `public/brand/platforms/other.svg` para plataformas personalizadas. Se ejecutaron la compilación de producción, la compilación de la configuración visual aislada, el tipado de aplicación, visual y pruebas y `npm test`. Resultado de la suite sin navegador, 78 correctas en 13 archivos.

#### Unificación del detalle con el resumen

El titular validó visualmente el resumen y solicitó aplicar la misma presentación a `/events/:id`. `EventPreview` comparte plantilla, estilos y formateadores. El asistente conserva el flujo de publicación. El detalle presenta el estado del backend y conserva las acciones de la ruta según ese estado.

`EventsApi` comparte la lectura de invitados y la validación de la URL pública. El detalle muestra el cupo cuando corresponde y presenta la URL como texto cuando el servidor la entrega para un evento publicado con inscripción habilitada. Las lecturas complementarias tienen estados propios para que sus fallos no oculten la información del evento. El dashboard y las tarjetas del listado quedan fuera de este ajuste.

La compilación de producción, la de escenarios visuales, el tipado de aplicación, visual y pruebas y las 82 pruebas unitarias en 13 archivos fueron correctos. El titular confirmó la validación funcional y visual completa y aprobó definitivamente el bloque 4.

#### Recursos de plataformas pendientes

El titular aplazó los cinco logotipos oficiales. Selector, resumen y detalle usan el icono neutro local de videollamada junto al nombre de la plataforma. Al contar con los recursos autorizados para GTog, guardar cada SVG en `public/brand/platforms/` y registrar la ruta relativa correspondiente en `logos` dentro de `src/app/shared/platform/platform-identity.ts`.

| Plataforma | Archivo previsto | Fuente oficial |
|---|---|---|
| Google Meet | `meet.svg` | [Google Brand Resource Center](https://about.google/brand-resource-center/guidance/) |
| Microsoft Teams | `teams.svg` | [Normas de Microsoft y autorización de iconos](https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks) |
| Zoom | `zoom.svg` | [Zoom Brand Center](https://brand.zoom.com/) y [kit de medios](https://www.zoom.com/en/about/media-kit/) |
| Webex | `webex.svg` | [Guía de marca de Webex](https://www.cisco.com/c/dam/cdc/partner-program-builder/Webex-partner-cobranding-guidelinesV2.pdf) |
| Discord | `discord.svg` | [Kit de Discord, sección Symbol](https://discord.com/branding) |

#### Revisión visual realizada por el titular

1. Compara el detalle presencial y online con el resumen aprobado. Revisa títulos y textos largos, horarios parciales, candidatas y el icono neutro junto al nombre de la plataforma en móvil y escritorio, en ambos temas.
2. Comprueba el estado, las acciones disponibles y, si hay un evento cancelado, su motivo. Revisa la lista vacía y una lista de seis o más invitados con distintos contactos.
3. Comprueba la inscripción deshabilitada, el cupo de un borrador habilitado y la URL devuelta por el backend para un evento publicado.

### Validación funcional previa realizada por el titular

1. Desde `/events/new`, selecciona una fecha de inicio y verifica que hora y finalización siguen vacías. Selecciona y borra una hora. Guarda con solo fecha de inicio y retoma el mismo ID. Prueba las 00:00 explícitas, un fin solo con fecha y la eliminación de ambos. Prueba «Horas antes» con hora y verifica que quitarla bloquea el guardado hasta corregir la visibilidad o restaurar la hora.
2. Crea una consulta online con fechas distintas, alguna sin hora, y plazo obligatorio. Prueba tanto plataforma conocida como personalizada y comprueba que el enlace sigue siendo independiente. Reabre cada borrador y comprueba la recuperación de la opción. Edita una candidata, borra su hora y confirma que se conserva su ID.
3. Revisa el formulario presencial con solo los tres campos. Guarda y publica con solo nombre y dirección. Si existe un borrador con metadatos, edita las indicaciones y comprueba que se conservan. Cambia el lugar o la dirección y verifica que el servidor los descarta.
4. Añade invitados con número local y pegado internacional. Busca por país y por prefijo. Comprueba España por defecto, recuperación de otro prefijo al editar y ausencia de teléfono en una fila con solo correo. Continúa con lote y publicación y verifica que el enlace aparece tras publicar.
5. Revisa foco, espaciado y ausencia de desbordamiento en móvil y escritorio, en ambos temas. En Mis eventos prueba tarjetas, contadores, filtros, búsqueda, orden y detalle con los eventos reales de ambos tipos.

## Bloque 5 · Gestión

La implementación aprobada del bloque 4 ya estaba consolidada en `59e1007`, «feat: implementar la creación y unificar el detalle de eventos». La aprobación definitiva se registra en este documento. La gestión se abre desde el detalle del evento en `/events/:id/manage`.

- Datos generales reutiliza `EventPreview`. En borrador, «Editar datos generales» abre el mismo asistente en `/events/:id/edit-draft?paso=configurar` con las reglas de fecha parcial, ubicación y visibilidad existentes.
- Opciones y candidatas reutilizan `ScheduleFields`. Se conservan los IDs. En publicado, una opción usada permite cambiar su etiqueta y conserva su clasificación. Un cambio real de candidatas requiere confirmación por la invalidez de las respuestas vigentes. Reordenar conserva las respuestas y la revisión. Un conflicto exige recargar.
- Invitados reutiliza `InternationalPhoneField` y la identidad visual compartida con el resumen. Permite alta individual o en lote, edición, eliminación con confirmación, búsqueda y filtro por origen. Un invitado de enlace público puede quedarse sin datos de contacto. Si tiene una respuesta vigente, se advierte y se envía la confirmación de borrado. Ante un resultado incierto se pide recargar y contrastar lo persistido antes de repetir.
- Enlace público muestra las inscripciones y el cupo del servidor. Permite cambiar la intención en borrador, o activar y revocar con confirmación en publicado. La copia usa la URL de mismo origen construida a partir de la ruta válida que devuelve el backend.
- La cancelación tiene confirmación irreversible y motivo opcional. Solo está disponible en publicado. Los estados cancelado y finalizado se consultan en lectura. El contrato carece de una señal para anticipar si un publicado con fecha fija admite cambiar su plazo. El backend valida si el inicio ya pasó y puede responder 409. La gestión no calcula permisos a partir del reloj local.

### API

| Sección | Operaciones |
|---|---|
| Consulta | `GET /api/events/{id}`, `GET …/dashboard`, `GET …/public-invitation` cuando corresponde. |
| Datos y respuestas | `PUT /api/events/{id}` en el asistente, `PUT …/response-options`, `PUT …/candidate-dates`, `PUT …/response-deadline`. |
| Invitados | `POST …/guests`, `POST …/guests/batch`, `PUT …/guests/{guestId}`, `DELETE …/guests/{guestId}`. |
| Inscripción y ciclo de vida | `PUT …/public-invitation`, `POST …/cancel`. |

### Validación técnica

- Compilación de producción y compilación visual correctas. Comprobación de tipos correcta en aplicación, configuración visual y pruebas.
- `npm test` con 91 pruebas correctas en 14 archivos. Se verificaron los permisos por estado, las peticiones y el refresco de datos, los controles de opciones usadas, la revisión de candidatas, la gestión de invitados, la revocación y la cancelación.
- El manifiesto documental se verificó con SHA-256. Las pruebas de integración con el backend real y la revisión en navegador corresponden a la validación manual.

### Validación manual realizada

El titular completó satisfactoriamente la validación funcional y visual y aprobó el bloque 5.

1. Abre un borrador presencial y otro online. Entra en gestión, edita los datos generales en el asistente y comprueba que el ID y los datos se conservan. En publicado, revisa que los datos generales se consultan en lectura.
2. En un publicado de fecha fija, cambia la etiqueta de una opción usada e intenta editar o eliminar esa opción. Prueba el plazo antes y después del inicio. Comprueba que un conflicto no cambia el estado del evento.
3. En una consulta publicada con respuestas, reordena las candidatas y verifica que se conservan. Cambia la fecha o quita una hora e inspecciona la confirmación y la ronda resultante. Abre la misma consulta en dos sesiones para comprobar el 409 con una revisión obsoleta.
4. Añade invitados individuales y en lote. Comprueba mensajes por fila duplicada, contactos con número internacional, búsqueda y filtro por origen. Edita un invitado público sin contactos y elimina un invitado con respuesta vigente. Prueba cancelar la confirmación y luego confirmar.
5. Habilita la intención del enlace en borrador. En publicado, verifica cupo, número de inscripciones, copia, revocación y reactivación. Comprueba que el enlace nuevo es distinto y los inscritos siguen presentes. Cancela un publicado y revisa la pantalla de lectura y su motivo.
6. Revisa navegación, foco, textos largos y acciones en móvil y escritorio, en ambos temas.

Siguen pendientes el rechazo de la contraseña actual al restablecerla, los logotipos oficiales de las plataformas, Mapbox en el bloque 7 y la transición automática a `FINISHED`.

## Bloque 6 · Invitaciones y seguimiento

El bloque 5 se consolidó en `f36e3c8`, «feat: implementar gestión de eventos e invitados», después de la aprobación funcional y visual del titular.

- `/events/:id/tracking` abre con la comparativa. Fecha fija muestra opciones configuradas y porcentajes sobre las personas que respondieron. Consulta muestra disponibilidad sobre el total de invitados, máximos y empates, y distingue pendientes de respuestas sin disponibilidad. El listado comparte la identidad visual del invitado y admite búsqueda y filtros por respuesta, estado de invitación y origen.
- `/events/:id/invitations` permite seleccionar invitados individuales o múltiples de un evento publicado. Solicita confirmación antes de enviar correo. Muestra aceptación, fallos u omisiones por destinatario, con la cuota devuelta por la API. Si el proveedor aceptó un correo cuyo registro falló, o el resultado del lote es incierto, avisa y evita repetirlo en la vista actual.
- La generación de WhatsApp produce mensajes preparados. El anfitrión abre uno por pulsación o copia el texto y, después de compartirlo, declara qué mensajes envió. Angular muestra la declaración y los resultados del servidor. Si el lote devuelve conflicto, vuelve a consultar el evento y los invitados sin reiterar la operación.
- El enlace individual se copia desde la lista y se distingue del enlace público de inscripción. Los contadores de inscripción vienen del servidor y la gestión del enlace sigue en el bloque 5. Si el portapapeles falla, se muestra el texto para copiar manualmente.
- El contador incluye una vez a cada invitado con envío registrado, a partir de `SENT` y los enlaces `OPENED` que tienen `sentAt`. `OPENED` indica la apertura del enlace, con independencia del canal. La vista del anfitrión muestra la fecha de respuesta si la proyección la incluye. El detalle de disponibilidad para DATE_POLL contiene fechas seleccionadas, sin marcas temporales por invitado en la proyección actual.

### API

- `GET /api/events/{id}`, `GET …/dashboard` y `GET …/guests`.
- `POST …/invitations/send`, `POST …/invitations/whatsapp-links` y `POST …/invitations/whatsapp-sent`, siempre con una lista explícita de IDs.

### Validación técnica

Compilación de producción y compilación visual correctas. Tipado correcto en aplicación, visual y pruebas. `npm test` pasó 102 pruebas en 15 archivos, con peticiones interceptadas por Angular y portapapeles simulado. Incluye resultados parciales, reenvío deliberado, recarga tras 409, copia, filtros, conteos, porcentajes, ausencia de respuestas y empates. La integridad documental se verificó mediante SHA-256.

### Refinamiento de convocatoria

- `/events/:id/invitations` incorpora indicadores de invitados, disponibilidad por canal y pendientes de envío. Los filtros de pendientes y enviados usan el registro de envío del servidor, incluidas las aperturas con fecha registrada. La falta de metadatos de un enlace abierto mantiene su registro de envío indeterminado.
- Búsqueda y filtros se combinan. «Seleccionar todos los filtrados» incluye filas de toda la lista que coinciden, aunque estén en la vista contraída. Se indica cuántos seleccionados quedan fuera del filtro.
- Los botones muestran el número del próximo lote por canal. Los invitados excluidos y los aptos que exceden el límite se explican antes de confirmar. Los que no forman parte del lote siguen seleccionados. El servidor conserva la autorización final sobre cuotas, reenvíos y concurrencia.
- La copia del enlace individual, del enlace público en gestión y del texto preparado de WhatsApp reutiliza `CopyButton`. Muestra éxito al terminar la copia, restaura el botón y ofrece copia manual si falla. La comparativa de seguimiento conserva su presentación.
- Las compilaciones de producción y visual y el tipado de aplicación, visual y pruebas pasaron. La suite completa pasó 106 pruebas en 16 archivos. Los casos nuevos cubren filtros, selección de listas contraídas, lotes, exclusión por canal, fallo de portapapeles y restauración del botón. Las llamadas HTTP y el portapapeles se simularon.

### Unificación de listados de invitados

El titular validó y aprobó el diseño de convocatoria como referencia. La auditoría encontró una composición específica en seguimiento, tarjetas independientes en gestión y su lote, filas de texto en el paso de invitados y una cuadrícula propia en el resumen compartido con el detalle. El dashboard muestra recuentos. Los resultados de envíos y los mensajes preparados de WhatsApp conservan su presentación contextual.

- `EventGuestRow` y `EventGuestIdentity` unifican identidad, contactos y estructura visual. Se reutilizan buscador, estado de invitación, mensajes de lista y expansión donde corresponde. La convocatoria conserva el orden, los indicadores de canal, la selección y sus acciones aprobadas.
- Seguimiento prioriza la participación y mantiene la comparativa en primer lugar. Una consulta muestra dos candidatas seleccionadas y permite desplegar el resto. Las etiquetas distinguen respuesta pendiente, respuesta sin disponibilidad y estado de invitación. Se reutiliza `CopyButton` para el enlace individual.
- Gestión conserva el filtro por origen y las acciones de alta, edición y eliminación. Creación diferencia invitados guardados y pendientes de guardar. Detalle y resumen conservan la consulta de invitados persistidos, con cinco visibles inicialmente.
- Verificación del 30 de noviembre de 2026. Compilaciones de producción y visual correctas, comprobación de tipos de aplicación, visual y pruebas correcta y 109 pruebas unitarias en 17 archivos. Los casos nuevos cubren composición de la fila, búsqueda, expansión de fechas candidatas y copia en seguimiento sin mutación. Las pruebas usan HTTP y portapapeles simulados. Pasaron la verificación SHA-256 y `git diff --check`. La revisión visual de la unificación y la aprobación definitiva quedan pendientes.

El 1 de diciembre de 2026, el titular confirmó la revisión funcional y visual y aprobó definitivamente el bloque 6, incluidos el rediseño de convocatoria y el patrón común de listados de invitados.

### Validación manual

1. Abre el seguimiento de un evento de cada tipo. Comprueba comparativa antes del listado, porcentajes, contadores y filtros. En una consulta, revisa un empate y un invitado disponible en varias fechas frente a otro sin disponibilidad.
2. Usa destinatarios de prueba para seleccionar uno o varios correos. Comprueba los mensajes de aceptación, fallos u omisiones y el estado tras refrescar. En un reenvío, verifica que el servidor aplica sus límites. Las altas públicas se excluyen del correo de GTog.
3. Prepara un lote de WhatsApp. Abre un enlace por gesto y comprueba que generar o abrir conserva el estado registrado. Declara solo los envíos que hayas compartido. Comprueba la copia del mensaje y del enlace individual.
4. Revisa un borrador y un cancelado, los recuentos del enlace público, los estados de carga y error y la legibilidad en móvil y escritorio, en ambos temas.
5. En convocatoria, combina búsqueda y filtros con más de 20 invitados. Verifica selección total, filas fuera del filtro, aptos por canal y exclusiones antes de confirmar. Comprueba que la barra permanece accesible y que la navegación móvil se mantiene libre.
6. Copia un enlace individual y uno público. Comprueba el texto e icono temporales y el aviso. Repite con el portapapeles bloqueado y comprueba la alternativa manual y el estado de envío.
7. Contrasta convocatoria con seguimiento, gestión, invitados del asistente, detalle y resumen. Revisa nombres largos, contactos ausentes, invitados pendientes del lote y más de cinco invitados en resumen. Usa teclado y comprueba ambos temas en móvil y escritorio.
8. En seguimiento, combina filtros y revisa una fecha definida con opción y momento de respuesta. En una consulta, prueba un invitado con más de dos candidatas, otro sin disponibilidad y otro pendiente. Despliega y contrae las candidatas con teclado y revisa que la comparativa y sus cifras siguen en primer lugar.

### Validaciones reservadas al bloque 7

- Abrir una invitación individual en `/r/:token` como invitado, registrar y editar una respuesta o disponibilidad y comprobar el resultado en el seguimiento del anfitrión.
- Completar la inscripción pública en `/j/:joinToken`, volver con la cookie de inscripción y comprobar el cupo, el cierre y el acceso al enlace individual.
- Validar desde las pantallas del invitado los estados de enlace revocado o inválido, permisos de respuesta y acceso a la sala o al calendario.
