# Seguimiento de implementación de GTog

El titular aprobó y cerró el alcance funcional del primer MVP el 2 de diciembre de 2026. La aprobación incluye los bloques 1–7, la edición de eventos publicados, el muro social y los correos transaccionales del backend. El bloque 8 y el despliegue quedan fuera de este cierre.

## Bloques

| Bloque | Estado | Evidencia y siguiente validación |
|---|---|---|
| 0 · Descubrimiento | Completado | Contrato de 36 operaciones identificado y contrastado con el repositorio backend. Arquitectura y plan de pruebas aprobados. |
| 1 · Inicialización y fundaciones visuales | Cerrado y aprobado | Builds de producción y visual correctos, ocho pruebas unitarias en verde y validación visual manual aprobada expresamente por el titular. |
| 2 · Cuenta | Cerrado y aprobado | Builds correctos y 30 pruebas unitarias en verde. El titular completó la validación funcional y visual y aprobó el resultado. |
| 3 · Dashboard y detalle | Cerrado y aprobado | Builds correctos y 42 pruebas unitarias en verde. El titular aprobó la revisión manual. La revisión con eventos reales quedó incluida en la validación de creación. |
| 4 · Creación | Cerrado y aprobado por el titular | Validación funcional y visual completa. Implementación consolidada en `59e1007`. Builds de producción y visual, tipado y 82 pruebas unitarias correctos. |
| 5 · Gestión | Cerrado y aprobado por el titular | Validación funcional y visual completa. Builds de producción y visual, tipado y 91 pruebas unitarias correctos. |
| 6 · Invitaciones y seguimiento | Cerrado y aprobado por el titular | Validación funcional y visual completa, incluidos el rediseño de convocatoria y la unificación de listados. Consolidado en `cbbfc5a`. |
| 7 · Experiencia del invitado | Cerrado y aprobado por el titular | Validación funcional y visual completa, incluida la integración real de Mapbox, el marcador y el zoom. |
| Ampliación · Edición de eventos publicados | Cerrada y aprobada por el titular | Validación funcional y visual completa del editor, la confirmación de borrado y la gestión de la versión del horario en la invitación. Consolidada en `725f77d`. |
| Ampliación · Muro social | Cerrada y aprobada por el titular | Validación funcional y visual del muro privado y público. |
| Correos transaccionales | Cerrados y aprobados por el titular | Envíos reales verificados. [Referencia del backend](backend-reference/correos-transaccionales.md). |
| 8.1 · Revisión final del frontend | Cerrado y aprobado por el titular | Verificación técnica correcta y revisión funcional y visual satisfactoria. |
| 8.2 · Seguridad de cuenta | Cerrado y aprobado por el titular | Verificación técnica correcta y revisión funcional y visual satisfactoria con el backend actualizado. |
| 8.3 · Preparación del despliegue | Pendiente | La protección de enlaces con token en el alojamiento es un requisito bloqueante para publicar. |
| 8.4.4 · Experiencia del invitado | Cerrada y aprobada por el titular | Inscripción con respuesta, invitación, continuación y activación. Validación funcional y visual satisfactoria. |
| 8.4.5 · Dashboard de participaciones | Cerrada y aprobada por el titular | Organizo y Participo, detalle, calendario y muro con sesión. Validación funcional y visual satisfactoria. |
| 8.4.6 · Validación integral | Cerrada y aprobada por el titular | Los dos ajustes finales se validaron manualmente. [Cierre de 8.4.6](#cierre-de-846). |
| 8.4.7 · Eliminación definitiva en backend | Cerrada y aprobada | Backend `d9185ca`. El servidor elimina el evento y sus dependencias. |
| 8.4.8 · Eliminación definitiva en frontend | Cerrada y aprobada por el titular | Validación funcional y visual satisfactoria. [Cierre definitivo de 8.4](#cierre-definitivo-tras-848). |
| 8.4.9 · Correcciones previas a la publicación | Cerrada y aprobada por el titular | Pruebas manuales satisfactorias. [Detalle](#bloque-849--correcciones-previas-a-la-publicación). |
| 8.4.10 · Invitaciones automáticas | Cerrada y aprobada por el titular | Envío real con Mailjet y confirmación temporal validados. [Cierre definitivo de 8.4](#cierre-definitivo-tras-8410). |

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

El titular completó la validación funcional y visual y aprobó el resultado. Los recorridos siguientes documentan el contrato de entonces. Para el contrato vigente, consultar el [bloque 8.2](#bloque-82--seguridad-de-cuenta).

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

## Bloque 7 · Experiencia del invitado

El commit `cbbfc5a`, «feat: implementar invitaciones y seguimiento de eventos», consolidó el bloque 6 antes de empezar. OpenAPI y las siete referencias locales coincidían byte a byte con los originales del repositorio backend.

- `/r/:token` presenta el evento y el nombre del invitado, respuestas personalizadas o fechas candidatas, estado de la respuesta propia, sala según proyección y calendario ICS en fecha definida. Los controles de respuesta utilizan los indicadores del servidor. Tras un conflicto se reconsulta la invitación y solo se conserva la selección aplicable a la ronda vigente.
- `/j/:joinToken` usa `canJoin`, la cookie de reconocimiento y `invitationPath`. La inscripción usa nombre obligatorio y contacto opcional con `InternationalPhoneField`. La pérdida de la respuesta del POST activa la comprobación por GET y bloquea un envío repetido en la vista actual.
- Resultados de fechas con comparativa, matriz paginada y vistas por persona y por fecha. Solo se muestran los votos autorizados por el GET personal para su revisión. La consulta preserva la fecha civil y las horas ausentes. Para la fecha definida, los instantes UTC disponibles se presentan en la zona del invitado.
- La ubicación muestra dirección e indicaciones siempre que las entregue el backend. El mapa se carga con coordenadas del servidor o una coincidencia postal fiable de Geocoding v6 temporal. Static Images dibuja el mapa sin dependencias nuevas. «Cómo llegar» abre Apple Maps por gesto y comparte solo el destino. El meta público vacío deja el mapa desactivado. [Configuración](../README.md#mapbox-opcional).
- Las proyecciones públicas vigentes carecen del nombre del anfitrión y del motivo de cierre o cupo en GET de inscripción. Se usa el código de capacidad cuando se recibe al intentar el alta. Un token público de Mapbox y la prueba en el origen real siguen pendientes. Se mantienen los pendientes del backend de reutilización de contraseña y transición automática a `FINISHED`, y los logotipos oficiales de plataformas.

### Validación técnica

Compilaciones de producción y visual correctas. Comprobación de tipos correcta en aplicación, visual y pruebas. `npm test` pasó 135 pruebas en 19 archivos, incluidas las 109 anteriores. Los casos nuevos simulan HTTP y Mapbox y cubren alta, sesión, permisos, respuestas, conflictos, resultados, calendario, precisión temporal y liberación de la imagen. Se verificaron los 21 hashes SHA-256, la coincidencia del contrato y de las referencias con el backend y `git diff --check`. Quedan pendientes los recorridos con el backend y proveedor reales y la revisión en navegador.

### Validación manual del bloque 7

1. Abre los enlaces que proporciona la aplicación con y sin sesión del anfitrión. Revisa logo, luna, navegación pública y contraste a 320, 375, 768 y 1280 px en ambos temas. Prueba teclado y enlaces inválidos o revocados.
2. Prueba el alta solo con nombre y con un teléfono internacional pegado. Vuelve al enlace público en el mismo navegador y comprueba el CTA del acceso existente sin formulario. Prueba una alta concurrente con la última plaza, un enlace desactivado y un error de red durante el POST. Verifica que la recuperación consulta el estado y conserva el control de admisión del servidor.
3. En fecha definida, responde con opciones personalizadas y comentario cuando esté habilitado. Prueba cambios autorizados, campos inválidos, respuesta bloqueada y el registro en seguimiento. Comprueba fecha sin hora, medianoche explícita y calendario ICS de día completo, con hora, sin fecha de fin y con precisión mixta. Comprueba los escenarios finalizado y cancelado.
4. En consulta de fechas, prueba selección múltiple, «Ninguna de las fechas», reabrir una respuesta vigente y cambiar las candidatas desde el anfitrión mientras la vista pública está abierta. Comprueba que los resultados solo aparecen cuando el GET los devuelve. Usa diez candidatas, nombres repetidos y disponibilidad empatada para revisar matriz, paginación y vistas alternativas.
5. Comprueba las tres visibilidades de sala. Valida que el enlace y los datos de conexión aparezcan solo en el momento autorizado y que los enlaces externos omitan el referente. Usa «Actualizar invitación» para volver a consultar el estado.
6. Revisa un evento presencial con coordenadas y otro solo con dirección. Prueba token ausente, dirección sin coincidencia fiable y proveedor caído. Con el token configurado, abre el mapa y comprueba marcador, atribución, «Cómo llegar» y el referente limitado al origen. Confirma que el formulario y los datos del lugar siguen disponibles si falla el mapa.

### Correcciones tras la revisión funcional

- **FIXED_DATE.** OpenAPI, `GuestResponse`, el documento MongoDB y `EventAttendanceSummary` manejan un único `responseOptionId`. `myResponse`, el dashboard privado, las opciones usadas y el cálculo de asistencia también dependen de ese escalar. La interfaz continúa enviando la opción única que admite la API. La futura selección múltiple y sus estadísticas requieren la entrega descrita en el [prompt del backend](prompt-backend-fixed-date-seleccion-multiple.md). Tras completarla, sincronizar referencias y OpenAPI, verificar los hashes y adaptar invitación y seguimiento al nuevo contrato.
- **DATE_POLL.** Se comprobó que `startTime` es opcional en OpenAPI y el modelo backend admite `LocalTime` nulo. La lógica anterior ya serializaba la ausencia como `null` y no asignaba una hora al cambiar la fecha. El selector nativo siempre visible y el mensaje genérico sobre candidatas podían hacer parecer que la hora era obligatoria. Ahora se añade de forma explícita, se puede quitar y el diagnóstico separa errores de fecha, fechas duplicadas y horas inválidas. Se conserva la medianoche explícita. Resumen, detalle, alta, invitación, seguimiento y comparativas muestran la fecha sin hora cuando falta ese dato.

Pasaron las compilaciones de producción y visual, los tres chequeos de tipos y las 138 pruebas unitarias en 19 archivos, incluidas las 135 anteriores. Las pruebas nuevas cubren serialización, edición y reapertura de borrador, ausencia de hora y medianoche en el alta pública. También pasaron los 22 hashes SHA-256, la comparación de OpenAPI y referencias con el backend y `git diff --check`. Las pruebas de respuestas múltiples y de sus estadísticas quedan pendientes del contrato y de la integración Angular.

Para validar DATE_POLL, crea candidatas con la hora plegada, sin hora, con hora ordinaria y con `00:00` explícita. Reabre el borrador, quita una hora con teclado y verifica el foco y el JSON del guardado. Repite desde gestión de fechas publicadas y confirma el cambio de ronda cuando corresponda. Abre el resumen, detalle, enlace público, invitación personal y seguimiento para comprobar la misma precisión temporal.

### Integración de respuestas múltiples FIXED_DATE

- Se sincronizaron la definición funcional, casos de uso, modelos de evento e invitado, plan de iteración y las dos copias de OpenAPI. El README del backend y los recorridos `rest-api.http` y `rest-api-join.http` confirmaron la proyección usada durante la integración.
- El invitado usa casillas y un contador. El PUT con `responseOptionIds` sustituye todas las selecciones y la interfaz aplica la vista de respuesta del servidor, incluido el acceso a la sala. El historial de opciones desaparecidas se indica hasta que el invitado guarda una nueva selección válida.
- Seguimiento muestra las selecciones por persona y permite filtrar por cualquiera de sus opciones vigentes. La comparativa usa el porcentaje de cada opción y el total de selecciones del servidor, incluidas las históricas. Mantiene la posición inicial y las barras independientes. Creación, gestión, resumen y detalle explican que la respuesta admite varias opciones.
- La validación funcional con el backend actualizado y la validación real de Mapbox quedan pendientes. Los escenarios visuales aislados existentes no contienen datos del contrato anterior.
- Pasaron las compilaciones de producción y visual, los chequeos de tipos de aplicación, visual y pruebas, y las 142 pruebas unitarias en 19 archivos. También se verificaron los 22 hashes SHA-256, la coincidencia de las referencias con el backend y `git diff --check`. Las pruebas ejercitan 400 y 422, selección y edición, historial, acceso a sala devuelto por el PUT, filtro por opción y porcentajes independientes. Los recorridos HTTP del backend se usaron como referencia de lectura.

#### Validación manual de FIXED_DATE

1. Con `npm start` y el backend actualizado, crea un evento con una opción de asistencia y varias de aportación. En el enlace individual, comprueba el botón desactivado sin selección y marca primero una sola opción. Guarda, vuelve a abrir la invitación y revisa la respuesta.
2. Edita, añade varias opciones y desmarca una. Inspecciona la petición y verifica que el PUT contiene solo el campo plural y la selección completa, con comentario y correo si los indicas. Reabre la invitación y comprueba la selección y los permisos.
3. Prueba un caso histórico proporcionado por el backend. Revisa el aviso, cancela una edición y verifica que se conserva la respuesta. Al guardar una edición válida, comprueba que la petición omite los IDs que ya no están en el catálogo. En seguimiento, la opción histórica debe aparecer con el texto alternativo.
4. Responde con varios invitados y opciones superpuestas. Contrasta los asistentes, las personas que respondieron, el total de selecciones, los porcentajes de las barras y el filtro por una opción que no sea la primera de un invitado. Revisa las etiquetas largas, la expansión y ambos temas en móvil.
5. Prueba la sala `ON_CONFIRMATION` antes y después de guardar una opción de asistencia y revisa el ICS. Repite una consulta de fechas con «Ninguna de las fechas», una hora ausente y medianoche para verificar la regresión.

### Refinamiento de Mapbox

La prueba manual obtuvo HTTP 200 con una dirección interpolada, número plausible y confianza baja. El criterio original solo admitía confianza exacta o alta y número confirmado, y descartaba cualquier código postal o región sin coincidencia.

- La consulta ahora usa solo la dirección postal, sin repetirla con el nombre del lugar. Desactiva el autocompletado y conserva la búsqueda temporal de hasta cinco direcciones.
- Una coincidencia exacta o alta con calle y número confirmados y precisión de edificio, parcela o punto permite un mapa fiable si no hay contradicciones. La confianza media o baja exige calle, número, ciudad y país corroborados. El país puede haber sido inferido por Mapbox y un número plausible requiere precisión interpolada. Los resultados interpolados o con discrepancias de código postal o región se muestran solo como aproximados cuando el resto de las señales lo permite. Varias coordenadas elegibles distintas o un centroide postal se descartan.
- El mapa aproximado muestra la zona con un aviso, sin marcador ni enlace de navegación. La dirección original y las indicaciones del anfitrión permanecen visibles.
- `public/config/mapbox.json` reemplaza el meta HTML. Git ignora el fichero y el build de producción lo excluye. El despliegue puede servirlo aparte en `/config/mapbox.json`. [Configuración local y de despliegue](../README.md#mapbox-opcional).

**Verificación técnica.** Pasaron las compilaciones de producción, visual y desarrollo, los tres chequeos de tipos y 156 pruebas unitarias en 19 archivos. Los dobles de prueba cubren niveles de confianza, precisión, ambigüedad, configuración y el mapa aproximado. Se comprobó que la configuración local solo se copia en desarrollo, está excluida de Git y no aparece en los builds de producción y visual. También pasaron los 22 hashes SHA-256, la comparación de las referencias con el backend y `git diff --check`.

**Revisión manual.** Repite el caso interpolado. Si el país está confirmado o inferido y el candidato es único, debe verse «Ubicación aproximada» con mapa de zona. Contrástalo con una dirección fiable y con una respuesta contradictoria o ambigua. En la pestaña Red, comprueba que la petición de configuración es del mismo origen, que el valor `q` contiene solo la dirección y que las llamadas a Mapbox llevan un referente limitado al origen. La revalidación real del nuevo criterio queda pendiente.

### Ajustes visuales del mapa estático

El titular confirmó la validación real de la integración. Los mapas ahora se centran en el marcador nativo grande `pin-l`, en el violeta principal `#6554e8`. Una ubicación fiable usa zoom 16. Una aproximada usa zoom 15, conserva el aviso y mantiene desactivada la navegación. La atribución permanece visible en la imagen. Se conserva el criterio de geocodificación y la misma cantidad de peticiones.

Pasaron las compilaciones de producción, visual y desarrollo, los tres chequeos de tipos, 156 pruebas unitarias, la integridad documental y `git diff --check`.

El titular completó la validación funcional y visual y aprobó definitivamente el bloque 7. La aprobación incluye la integración real de Mapbox, el marcador y el nivel de zoom. El inicio del bloque 8 queda pendiente de autorización expresa.

## Ampliación previa al bloque 8 · Edición de eventos publicados

Se sincronizaron OpenAPI, la definición funcional, los casos de uso, los modelos de evento e invitado y el plan técnico. Se contrastaron los ejemplos completos de petición, conflicto y respuesta en los casos de uso del backend.

- «Editar evento» desde detalle y gestión abre `/events/:id/edit` para publicados. Se reutilizan los campos del asistente y se vuelve directamente al detalle. Tipo y modalidad permanecen de solo lectura. En consultas también se conserva la zona y las candidatas, la ronda y su plazo se gestionan por sus operaciones específicas.
- Los cambios aislados de lugar o conexión usan sus PUT específicos. El PUT general envía las fechas civiles sin conversiones y conserva el plazo cuando permanece intacto. Los cambios de horario indican si el plazo se reemplaza o se quita expresamente.
- La confirmación de borrado solo aparece ante el conflicto con contador válido emitido por el backend. Cancelar conserva el formulario. Confirmar reenvía el mismo cuerpo con el booleano de confirmación. No se repiten escrituras tras errores de resultado incierto. El detalle reconsulta el evento, invitados y dashboard y muestra los contadores actualizados.
- FIXED_DATE responde con la versión del horario consultado. Ante versión obsoleta, la invitación avisa, recarga y requiere una nueva selección explícita. Los plazos, permisos, respuestas y registros de envío los gobierna el servidor.

La verificación técnica incluye las compilaciones de producción, desarrollo y visual, los tres chequeos de tipos y 164 pruebas unitarias en 19 archivos. También se verificaron ambas copias de OpenAPI, las referencias del backend, 22 sumas SHA-256 y `git diff --check`. Los recorridos HTTP automatizados usan dobles.

El titular completó la validación funcional y visual y aprobó definitivamente la ampliación. El bloque 8 queda pendiente de autorización expresa.

### Validación manual

1. Edita un borrador y un publicado desde sus enlaces habituales. En publicado, confirma que tipo y modalidad están bloqueados, que el editor se abre en una sola pantalla y que un cambio de título conserva fechas, plazo, respuestas y enlaces.
2. Cambia la ubicación o conexión de forma aislada y comprueba la operación correspondiente. En una consulta publicada, verifica que se conservan zona, ronda, candidatas y disponibilidades.
3. Reprograma un FIXED_DATE con fecha anterior al momento actual. Prueba fecha sin hora, medianoche y eliminación del fin. Guarda primero con plazo intacto y después con un plazo nuevo o quitándolo expresamente. Si el plazo queda después del nuevo inicio, corrígelo desde el mismo formulario.
4. Con respuestas registradas, cancela el aviso y comprueba que los campos siguen intactos. Vuelve a guardar y confirma. Revisa el detalle, las estadísticas y el seguimiento de invitados, enlaces e historial de envíos. Añade después una opción de respuesta y comprueba que se conservan las respuestas vigentes.
5. Deja una invitación personal abierta antes de reprogramar. Intenta responder desde esa vista y comprueba el aviso, el nuevo horario, el botón desactivado sin nueva selección y el envío con la versión actual. Revisa el diálogo y el aviso con teclado, en ambos temas y en móvil.

## Ampliación previa al bloque 8 · Muro social

**Estado.** Cerrado y aprobado. El titular completó la validación funcional y visual con el backend.

- Se sincronizaron íntegramente las dos copias de OpenAPI, la definición funcional, los casos de uso, los modelos de evento e invitado, el nuevo modelo de comentario y el plan de iteración 1. Se contrastaron las operaciones con `rest-api-wall.http` y la política y normalización del backend.
- `EventWall` comparte consulta, publicación y eliminación entre `/events/:id` y `/r/:token`. `EventWallApi` usa sesión y CSRF para el anfitrión y token individual para el invitado. `EventComment` reutiliza el avatar con iniciales y presenta autor, fecha y hora, etiqueta de anfitrión y texto plano. El alta pública sigue llevando al enlace individual.
- El backend otorga los permisos con `canPost` y `canDelete`. El anfitrión puede usar el muro en borrador. En publicado y finalizado está disponible para los participantes autorizados y, en cancelado, para consulta. Los fallos del muro mantienen utilizables los recorridos del evento.
- Cada publicación lógica usa un UUID. Un reintento manual con el mismo texto conserva la clave y la respuesta 200 de repetición se reconcilia con los comentarios cargados. El 429 conserva el borrador y aplica el `Retry-After` del servidor. La consulta pagina con el cursor opaco y la actualización manual vuelve a la primera página. El diálogo de borrado conserva el comentario hasta la confirmación de la API.
- Se retiraron el interruptor `allowComment` y el campo `comment` de la respuesta en modelos, formularios y fixtures afectados. Se mantienen el correo opcional, las selecciones múltiples FIXED_DATE y la disponibilidad DATE_POLL.

**Verificación técnica.** Pasaron las compilaciones de producción, desarrollo y configuración visual, los tres chequeos de tipos y las 177 pruebas unitarias en 20 archivos, incluidas las 164 de referencia con sus expectativas actualizadas. Las dos copias de OpenAPI y las referencias coinciden byte a byte con el backend. Se verificaron las 42 operaciones y las referencias del contrato, los 23 hashes SHA-256 y `git diff --check`. Los recorridos HTTP automatizados usan dobles y la compilación visual comprueba la configuración de revisión.

### Validación manual del muro

1. Arranca el frontend con `npm start` y el backend actualizado. Abre un borrador como anfitrión, publica un comentario y verifica que se etiqueta «Anfitrión» y que las acciones habituales del detalle siguen disponibles.
2. En un evento publicado, abre una invitación individual sin sesión y publica con saltos de línea, emojis y texto parecido a HTML. Comprueba iniciales, nombre, hora y texto literal. Prueba 500 y 501 puntos de código. Repite con una respuesta ya registrada y con el plazo vencido.
3. En el enlace público de alta, comprueba que el muro aparece al llegar a la invitación individual tras el registro o la recuperación. Abre un enlace individual revocado para verificar el tratamiento de acceso.
4. Si el primer POST queda en resultado incierto, reintenta el mismo texto y comprueba la misma cabecera `Idempotency-Key` y un único comentario. Modifica el texto para comprobar que se genera otra clave. Si la API devuelve 429, comprueba que conserva el borrador y permite volver a intentar cuando transcurre `Retry-After`.
5. Con más de 20 comentarios, pulsa «Ver comentarios anteriores» y comprueba la continuidad, el orden y la ausencia de duplicados. Pulsa «Actualizar comentarios» para volver a la primera página. Cancela un borrado y después confírmalo. Comprueba el borrado propio desde la invitación y la moderación desde el detalle.
6. Comprueba un evento finalizado disponible en el entorno y cancela otro publicado. El muro finalizado acepta publicaciones cuando la API lo autoriza. El cancelado conserva los comentarios y muestra el aviso de consulta. Si la cancelación sucede con otro muro abierto, comprueba que la siguiente mutación rechazada refresca los permisos.
7. Revisa los recorridos de creación, edición, respuesta y seguimiento de ambos tipos. Comprueba que se han retirado los comentarios asociados a respuestas y que el correo opcional y las candidatas con hora opcional siguen funcionando. Valida en claro y oscuro, en móvil y escritorio y con teclado, incluido el foco del diálogo y sus mensajes.

## Cierre funcional del primer MVP · 2 de diciembre de 2026

- El titular aprobó definitivamente el alcance funcional. La edición de eventos publicados, el muro social y los correos transaccionales quedan aprobados junto con los bloques 1–7.
- En la revisión local, el backend estaba limpio en `8830216` («feat: implementar correos transaccionales con identidad GTog Fresh») y alineado con su referencia local `origin/main`. El commit `1c88c7d` consolidó allí el muro. Su plan registra 1.319 pruebas satisfactorias tras los cambios de correo. El frontend mantuvo las 42 operaciones sin cambios contractuales en este cierre.
- Se actualizaron la definición funcional, los casos de uso, los modelos de invitado y usuario y el plan de iteración. Se incorporó el inventario de correos transaccionales. Los modelos de evento y comentario y ambas copias de OpenAPI coincidían ya con los originales. Las referencias quedaron verificadas byte a byte.
- Pasaron las compilaciones de producción, desarrollo y configuración visual, los tres chequeos de tipos y las 177 pruebas unitarias en 20 archivos. Pasaron las 42 operaciones y las 367 referencias internas de OpenAPI, los 24 hashes SHA-256 y `git diff --check`. La aprobación visual y funcional y los envíos reales corresponden a la validación del titular.
- El bloque 8 queda pendiente de autorización. Los [bloqueadores de despliegue público](backend-reference/plan-iteracion-1.md#7-bloqueadores-de-despliegue-público) siguen separados del cierre funcional.

### Verificación de consolidación

- La edición de publicados y el muro ya estaban consolidados en `725f77d` y `01b34e1`. Al comenzar la revisión, el frontend y el backend tenían el árbol limpio y coincidían con sus referencias locales `origin/main`.
- Los nueve archivos versionados en `../gtog/docs/` coincidieron byte a byte con la revisión de backend `8830216` y con `backend-reference/`. La segunda copia de OpenAPI también coincidió. No había nuevas referencias que incorporar. Se corrigió el criterio A16 para reflejar la edición de publicados aprobada.
- Con Node.js 26.13.1 y npm 11.20.0 pasaron las tres compilaciones, los chequeos de tipos de aplicación, configuración visual y pruebas, y las 177 pruebas unitarias en 20 archivos. La comprobación de OpenAPI 3.1.0 contrastó las 42 operaciones con la guía y resolvió las 367 referencias internas. El manifiesto regenerado cubre 25 archivos, incluido este seguimiento.

### Mejoras futuras

| Mejora | Alcance |
|---|---|
| Recuperar el destino original al iniciar sesión | Frontend. Continuar hacia la ruta protegida solicitada, por ejemplo el seguimiento abierto desde «Ver resultados» de un correo. Hoy el inicio de sesión lleva a `/events`; una vez autenticado, se puede reabrir el enlace original. Mejora aplazada y no bloqueante para el MVP. |
| Rechazar la contraseña actual al restablecerla | Backend. Validar cuando se solicite este cambio. |
| Incorporar logotipos oficiales de plataformas online | Frontend. Usar recursos autorizados mediante el mecanismo centralizado existente. |
| Transición automática de eventos a `FINISHED` | Backend. El frontend sigue mostrando el estado que recibe. |
| Limitar el tiempo máximo de espera de las peticiones | Frontend. Acotar la espera y tratar el vencimiento de una escritura como resultado incierto. Mejora no bloqueante. |
| Identificar al invitado a partir del correo asociado a la invitación individual | Evolución fuera del MVP. Resolver el correo en el backend mediante el token individual, sin datos personales en la URL. Para una cuenta activa, exigir su propia sesión antes de registrar la respuesta. Si la cuenta no existe o está pendiente, facilitar la creación o activación. Tras el vínculo, mostrar la participación en Mis eventos, pestaña Participo. Queda por definir el tratamiento de invitaciones reenviadas, la validación de titularidad y los conflictos de identidad. |

## Bloque 8.1 · Revisión final del frontend

- Los formularios del asistente, el editor de publicados y la gestión avisan antes de descartar cambios pendientes. Actualizar una sección de gestión conserva los cambios de las otras. Tras un conflicto se recarga la referencia del servidor, se conservan los datos editables y se indica que deben revisarse antes de guardar.
- La inscripción pública conserva los datos introducidos en memoria. Distingue la invitación recuperada, la admisión cerrada y el resultado incierto. Este último ofrece volver a consultar el estado cuando procede o confirmarlo con quien compartió el enlace. Las consultas son de lectura.
- Un 401 del muro privado devuelve al acceso con el aviso de sesión caducada. El muro público mantiene sus mensajes locales.
- La creación, la edición y la invitación explican las condiciones de visibilidad de reuniones en consultas de fechas según las reglas vigentes. Los bordes de los campos activos comparten un token de contraste para ambos temas.

### Verificación técnica

- Pasaron las compilaciones de producción, desarrollo y configuración visual y los tres chequeos de TypeScript. La salida de producción registra 287,00 kB iniciales y 78,21 kB de transferencia estimada.
- Pasaron 188 pruebas unitarias en 20 archivos, con 11 casos adicionales respecto al cierre funcional. Los casos nuevos y ampliados cubren cambios pendientes, conflictos, navegación, alta pública, tratamiento del 401 y visibilidad de las reuniones con respuestas HTTP simuladas.
- Las 42 operaciones y las 367 referencias internas de OpenAPI se verificaron. El contrato y las referencias coinciden byte a byte con el backend. También pasaron los 25 hashes del manifiesto documental y `git diff --check`.
- El contraste calculado del borde con la superficie es 4,01:1 en claro y 3,98:1 en oscuro. Con el fondo de página es 3,60:1 en claro y 4,54:1 en oscuro.

### Validación manual y cierre

El titular confirmó que las pruebas manuales fueron satisfactorias y aprobó definitivamente las correcciones en lo funcional y visual. El bloque 8.1 queda cerrado. Se conservan los recorridos de revisión como referencia.

1. Deja una edición pendiente en el asistente y en gestión e intenta salir. Comprueba que cancelar conserva los valores. En gestión, modifica candidatas u opciones y el plazo, añade un invitado y comprueba que las otras secciones conservan los cambios. Provoca un conflicto desde otra sesión, recarga y revisa los datos antes de guardar.
2. Con respuestas HTTP simuladas, comprueba los tres estados del alta pública después de perder la respuesta del POST. En Red, comprueba que la acción de volver a consultar emite un GET.
3. Prueba un 401 del muro del anfitrión y otro del muro público. Comprueba el aviso de sesión caducada en el primero y el mensaje local en el segundo.
4. Selecciona «Horas antes» y «Al confirmar asistencia» en una consulta y revisa los mensajes del editor y de la invitación. En móvil y escritorio, comprueba los bordes de los campos y el foco en ambos temas.

### Requisito pendiente del bloque 8.3

Antes de publicar, comprobar en el alojamiento real que las páginas de invitación y alta sirven la cabecera HTTP `Referrer-Policy: no-referrer` y que los tokens de las rutas quedan excluidos o enmascarados en los registros de acceso.

## Bloque 8.2 · Seguridad de cuenta

Se sincronizaron ambas copias de OpenAPI, la definición funcional, los casos de uso, el modelo de usuario, los correos transaccionales y el plan de iteración. Al cerrar el bloque se actualizaron la definición funcional y el plan con el cierre del backend en `ab5eb56`. Las nueve referencias coinciden byte a byte con esa revisión. El plan del backend registra 1.312 pruebas de Maven satisfactorias con transporte de correo simulado.

- Registro con nombre y correo y confirmación neutral tras el 202 vacío. Reenvío público con correo, CSRF y 204 vacío. La ruta de reenvío es accesible desde el login, el registro y un enlace de activación inválido.
- La activación retira el fragmento y espera a que el usuario confirme su contraseña. Envía la zona IANA del navegador o UTC cuando no está disponible. Conserva el token y el formulario ante 422. Un 400 ofrece reenvío o login. Tras el 200 vacío ofrece iniciar sesión.
- Activación y recuperación comparten la validación de contraseña. El mínimo usa la longitud UTF-16 y el máximo se calcula en bytes UTF-8. El login mantiene el 401 genérico y la sesión HTTP. Las pantallas privadas conservan la guarda de sesión y el endpoint de creación mantiene la comprobación de correo verificado en el backend.

### Verificación técnica

Pasaron las compilaciones de producción, desarrollo y configuración visual, los tres chequeos de TypeScript y las 195 pruebas unitarias sin navegador en 20 archivos. OpenAPI conserva 42 operaciones, con 368 referencias internas resueltas y las rutas ajenas a autenticación sin cambios. Pasaron los 25 hashes SHA-256 y `git diff --check`. Las pruebas del frontend usaron HTTP simulado.

### Validación manual y cierre

El titular confirmó el resultado satisfactorio de las pruebas funcionales y visuales con el backend actualizado y aprobó definitivamente el bloque 8.2. Los recorridos se conservan como referencia. El [bloque 8.3](backend-reference/plan-iteracion-1.md#bloque-83--requisitos-previos-a-publicar) queda pendiente de autorización y las [mejoras evolutivas](#mejoras-futuras) siguen en el backlog.

1. Con el backend actualizado y un transporte que capture los mensajes, registra un correo nuevo sin sesión. Comprueba en Red el cuerpo con nombre y correo, la cabecera CSRF y el 202 vacío. Repite con una dirección pendiente y una activa y compara el mensaje. Intenta iniciar sesión con la cuenta pendiente y comprueba el mismo aviso que con credenciales incorrectas.
2. Desde el registro, abre «Solicitar otro enlace de activación». Comprueba que el POST lleva correo y CSRF, que devuelve 204 vacío y que el mensaje es uniforme para direcciones pendientes, activas e inexistentes.
3. Abre en otra sesión el enlace capturado. Comprueba que el fragmento desaparece y que abrir la pantalla no emite el POST de activación. Prueba contraseñas distintas y el límite de 72 bytes. Confirma la activación, verifica la zona enviada y el 200 vacío, e inicia sesión expresamente. Reabre el enlace usado y comprueba las salidas a reenvío y login.
4. Solicita recuperación en la cuenta activa y abre el enlace capturado. Comprueba que 72 bytes son válidos y 73 se rechazan. Tras guardar, la contraseña nueva permite iniciar sesión y la anterior devuelve el 401 genérico. Comprueba que una segunda sesión anterior caduca al acceder a una ruta protegida. Revisa los formularios en claro y oscuro, en móvil y escritorio.

## Etapas 8.4.4 y 8.4.5 · Experiencia del invitado y Participo

- **Referencias y servicios.** Nueve referencias y ambas copias de OpenAPI sincronizadas con el backend `5e75040f6c2c7ad6b6a5d2cbb19f31e544eab62d`. `GuestApi` distingue altas y acuses. `ParticipationsApi` incorpora listado, detalle, respuesta y calendario.
- **Inscripción e invitación.** `GuestJoin` reúne datos y respuesta en una página, con correo opcional y sin teléfono. `GuestResponseSelection` comparte las selecciones. `GuestInvitation` distingue la vista personal del acuse y mantiene reuniones, votos y calendario según la proyección.
- **Continuidad y activación.** El contexto se transfiere en memoria entre pantalla y login. Se comprueba el correo esperado cuando existe. Cuando falta y el alta exige sesión, se consulta de nuevo el enlace público para obtener la credencial individual autorizada por cookie y se continúa desde la invitación individual. Sin credencial se ofrece Mis eventos. Siempre hay confirmación explícita y revisión previa de la planificación. La activación consulta el nombre y el correo con el token en el cuerpo y establece el nombre definitivo y la contraseña.
- **Dashboard.** `EventsDashboard` mantiene Organizo como entrada y carga `ParticipationList` al abrir `/events?tab=participo`. Las dos vistas usan `DashboardFilters`. El listado nuevo muestra respuestas y permisos según los campos del servidor.
- **Detalle, calendario y muro.** `GuestInvitationAccess` conecta el detalle compartido a cada API. `/participations/:eventId` requiere sesión. El calendario de Participo se habilita mediante `canDownloadCalendar` y la vista de muro usa permisos de cada acceso. Las escrituras con sesión incluyen CSRF en las invitaciones y en las tres vías del muro.

| Verificación ejecutada | Resultado |
|---|---|
| `npm run build` | Producción correcta |
| `npm run build -- --configuration=development --output-path=dist/gtog-development` | Desarrollo correcto |
| `npm run build -- --configuration=visual --output-path=dist/gtog-visual` | Configuración visual correcta |
| `tsc --noEmit` para `tsconfig.app.json`, `tsconfig.visual.json` y `tsconfig.spec.json` | Las tres correctas |
| `npm test` | 21 archivos, 208 pruebas correctas con Vitest en Node |
| OpenAPI 3.1, inventario de operaciones y referencias internas | 50 operaciones y 443 referencias resueltas |
| Integridad documental y revisión de Git | Ambas copias idénticas al origen, nueve referencias verificadas, manifiesto válido y `git diff --check` correcto |

### Recorrido manual previsto para 8.4.6

Preparar el backend de pruebas en el mismo origen a través del proxy del frontend, con la `PUBLIC_BASE_URL` correspondiente y transporte de correo de pruebas. Usar perfiles separados de navegador para anfitrión, participante y cuenta ajena. Preparar eventos de fecha fija y consulta, al menos uno con cupo lleno y una participación previa, y eventos finalizados y cancelados. Conservar un comentario publicado desde un enlace individual y una fecha fija con descarga autorizada. Los recorridos HTTP de referencia son `rest-api-join.http`, `rest-api-verify.http` y `rest-api-participations.http` del backend.

1. **Fecha fija.** Abrir `/j/:joinToken` sin sesión y comprobar título, modalidad, planificación, nombre y correo opcional. Elegir dos opciones y confirmar una vez. Revisar un POST con `responseOptionIds` y `scheduleVersion`, el 201, la cookie y el enlace individual. Abrir la invitación, comprobar la respuesta y copiar la ruta autorizada. Con cookie y cupo lleno, confirmar una actualización y revisar el 200 con enlace. Con el plazo cerrado, comprobar que el formulario queda fuera y el enlace propio sigue accesible cuando corresponde.
2. **Consulta y acuse.** Desde otro perfil, registrar varias candidatas y después «Ninguna de las fechas» cuando se permita editar. Verificar que antes de elegir no se envía, y que la elección explícita produce `candidateDateIds: []` con `pollRevision`. Usar el correo de una participación pendiente sin su cookie y comprobar el 200 con solo acuse. Comprobar que no aparecen el enlace personal ni la sala. Probar también el acuse de un PUT individual autorizado por correo y verificar que no muestra la proyección privada anterior.
3. **Activación.** Abrir `/verify-email#token=…`. Verificar que desaparece el fragmento, la consulta previa devuelve nombre y correo, se puede editar el nombre y el correo es de solo lectura. Probar confirmación distinta y longitudes ASCII y multibyte. Si el servidor devuelve 422, corregir y enviar con el mismo token. Comprobar el 200 vacío y el login posterior independiente. Reabrir un enlace usado o caducado y verificar el 400, reenvío uniforme 204 y acceso a login.
4. **Continuación.** Enviar una respuesta para una cuenta activa sin sesión. Ante el 401 de identidad, probar una cuenta distinta y comprobar que conserva la selección y no escribe cuando existe un correo esperado. Iniciar sesión con la cuenta correcta y pulsar «Continuar respuesta». Repetir desde un alta sin correo con la cookie que autoriza el enlace individual. Verificar la consulta de recuperación, confirmación y PUT individual. Desde esa invitación, una cuenta ajena debe obtener el rechazo del backend. Si falta el enlace autorizado, comprobar la salida hacia Mis eventos. Reprogramar entre el 401 y el login para verificar que se pide una selección nueva.
5. **Dashboard y detalle.** Abrir `/events` y comprobar Organizo, su búsqueda, orden, filtros, métricas y acciones de gestión. Abrir Participo y comprobar carga bajo demanda, filtros, anfitrión opcional, respuestas negativas y múltiples, «Ninguna de las fechas», «Pendiente de responder», finalizados, cancelados y listado vacío. Desde «Ver evento», comprobar la ruta autenticada. Cambiar una respuesta de fecha fija y otra de consulta y verificar el listado al volver a Participo. Reprogramar y comprobar los conflictos de revisión y el estado pendiente. Revisar ubicación, reunión y votos según la proyección. Descargar el calendario cuando se autorice y comprobar `text/calendar`, la fecha y la ausencia de esa acción donde el servidor no la permite.
6. **Muro y seguridad.** Revisar anfitrión, enlace individual y Participo. Probar cursores, texto plano, publicación, borrado confirmado, lectura en cancelados y escritura autorizada en finalizados. Borrar desde Participo el comentario propio creado con enlace individual y comprobar `canDelete`. En el enlace de una cuenta activa sin sesión comprobar lectura y acceso al login del muro. Revisar 401 por sesión caducada y 403 por CSRF. Comprobar que las escrituras autenticadas incluyen `X-XSRF-TOKEN` y Participo usa el ID de evento. Verificar el límite compartido, 429 y `Retry-After`, y el reintento de la misma publicación con su clave.
7. **Errores y revisión visual.** Probar resultado de red incierto y reconsulta sin repetir la escritura. Probar 404 de enlace revocado o participación que dejó de estar disponible. Revisar ambas pestañas y formularios en móvil, tablet y escritorio, tema claro y oscuro, teclado, foco, etiquetas y estados de carga y error. El recorrido previsto reservaba la revisión de correo con buzón controlado para una prueba autorizada.

### Ajustes finales de 8.4.6

El titular comunicó que las pruebas funcionales y visuales de 8.4.4 y 8.4.5 fueron satisfactorias. Durante 8.4.6 aprobó estos dos ajustes antes de consolidar el frontend.

- **Autenticación para responder.** La tarjeta de acceso pasa a ser el primer elemento de la inscripción pública y de la invitación individual cuando se requiere la cuenta. Aclara que la respuesta aún no se ha registrado, distingue correo y vínculo, y mantiene la selección y la confirmación posterior. Cuando falta un enlace autorizado para continuar, se conserva la salida a Mis eventos.
- **Confirmación y activación.** Una escritura confirmada con correo y sin sesión muestra, por separado, la confirmación de la respuesta y la invitación opcional a activar la cuenta. La acción secundaria lleva al formulario público de reenvío existente, con respuesta uniforme y las cuotas del servidor. Se conserva el acceso autorizado al evento y los acuses sin enlace muestran únicamente detalles generales. Las confirmaciones sin correo o con sesión conservan el tratamiento anterior.

Ambos estados reutilizan `GuestResponseStatus` y la variante compacta de `GuestEventHeader`. La revisión visual de referencia cubre la prioridad de las tarjetas, los detalles compactos, la lectura, el foco, el mapa cuando haya ubicación y la adaptación a móvil, escritorio y ambos temas.

Verificación técnica del 11 de diciembre de 2026. Compilaciones de producción, desarrollo y configuración visual correctas. Las tres comprobaciones de TypeScript finalizaron correctamente. Vitest ejecutó 210 pruebas en 21 archivos sin navegador, todas correctas. Las pruebas nuevas y actualizadas cubren la jerarquía de ambos estados, la recuperación tras el login, la privacidad de los acuses y el reenvío existente con CSRF. Las 25 entradas del manifiesto se verificaron y `git diff --check` pasó.


### Cierre de 8.4.6

El 11 de diciembre de 2026, el titular aprobó definitivamente 8.4.4, 8.4.5 y la validación funcional y visual de 8.4.6. Confirmó el funcionamiento de los dos ajustes sobre el aviso de inicio de sesión y la confirmación con invitación a activar la cuenta. Ese cierre congeló el alcance funcional de la entrega antes de la ampliación autorizada de eliminación definitiva.

El cierre conserva como evidencia las 210 pruebas superadas, las tres compilaciones y las tres comprobaciones de TypeScript de 8.4.6. La revisión de cierre actualiza la documentación, contrasta ambas copias de OpenAPI y las nueve referencias con el backend `5e75040f6c2c7ad6b6a5d2cbb19f31e544eab62d` y verifica el manifiesto SHA-256 y el diff de Git.

Siguen vigentes las limitaciones funcionales documentadas y las [mejoras futuras](#mejoras-futuras). La continuidad de la respuesta es efímera y el acuse por sí solo no concede acceso privado ni confirma la entrega del correo. El bloque 8.3 queda pendiente de autorización. Incluye la configuración de origen, TLS y cookies, la protección de los enlaces con token en el alojamiento, los límites de abuso y los demás requisitos de infraestructura, seguridad y publicación del [plan del backend](backend-reference/plan-iteracion-1.md#bloque-83--requisitos-previos-a-publicar).

## Bloque 8.4.8 · Eliminación definitiva de eventos

Punto de partida del frontend `971eea5132573434d7726fa5ebdf41f5ed00b1e5`. Backend de referencia `d9185cace9618c0310408f9dde798aa19030bbed`. Se sincronizaron siete referencias modificadas, se actualizó la segunda copia de OpenAPI y se verificaron las nueve referencias del backend.

Organizo y Gestión ofrecen la papelera para los cuatro estados. Los detalles de eventos finalizados y cancelados dan acceso a Gestión para esta acción. Cancelar un evento sigue su recorrido propio. El diálogo compartido conserva la confirmación única y el botón Cancelar recibe el foco al abrir. La papelera se incorporó al sprite de iconos existente.

Solo el 204 confirma la eliminación. En Organizo se actualizan las métricas y se mantienen los filtros y el orden activos. Desde Gestión se vuelve a Organizo. El 401 sigue el flujo de sesión caducada. Ante 403 se comprueba la sesión y se muestra el aviso de seguridad. Un 404 indica indisponibilidad. Un 409 o un resultado técnico incierto provoca una lectura autorizada. Un fallo de lectura mantiene el estado sin confirmar. Cualquier otro intento de borrado requiere confirmación explícita.

| Verificación ejecutada | Resultado |
|---|---|
| `npm test` | 225 pruebas superadas en 22 archivos, sin navegador y con HTTP simulado |
| Compilaciones de producción, desarrollo y configuración visual | Correctas |
| `tsc --noEmit` para aplicación, visual y pruebas | Las tres correctas |
| OpenAPI 3.1.0 | 41 rutas, 51 operaciones y 448 referencias internas verificadas. Ambas copias idénticas a la del backend. |
| Integridad documental y Git | Nueve referencias verificadas contra el commit del backend, 25 entradas del manifiesto SHA-256 correctas y `git diff --check` correcto. |

### Recorrido manual de 8.4.8

Usar dobles HTTP o un entorno desechable autorizado. Preparar eventos propios que se puedan descartar, con los cuatro estados distribuidos entre las pruebas.

1. En Organizo, comprobar la papelera y su etiqueta en las tarjetas. Aplicar un filtro y un orden. Abrir la papelera con teclado y verificar que el diálogo enfoca Cancelar, nombra el evento y advierte que la acción es irreversible. Cerrar con Escape y comprobar que el foco vuelve a la papelera, el evento permanece y no hay escritura.
2. Abrir otra vez y confirmar. Comprobar un único DELETE sin cuerpo, con la sesión y la cabecera CSRF. Mientras se procesa, el evento sigue en la vista. Tras el 204, comprobar el mensaje, las métricas, el filtro y el orden. Revisar la diferencia entre el listado vacío y el filtro sin coincidencias.
3. Abrir Gestión desde un evento cancelado o finalizado y repetir con otro evento. Confirmar que el 204 devuelve a Organizo. En un evento publicado, comprobar que el botón «Cancelar evento» conserva su confirmación independiente. Verificar que la papelera no aparece en Participo ni en los enlaces públicos.
4. Si el entorno permite simular respuestas, comprobar sesión caducada y 403 de CSRF, 404 sin mensaje de éxito, y 409 o error de red con GET posterior. Si también falla el GET, comprobar que el estado sigue sin confirmar y que la acción disponible vuelve a consultar. Revisar el diálogo en móvil y escritorio, tema claro y oscuro.


### Cierre definitivo tras 8.4.8

El titular aprobó íntegramente la eliminación definitiva de eventos en el frontend. Las pruebas manuales y la validación funcional y visual fueron satisfactorias y no requirieron ajustes adicionales. Quedan cerrados 8.4.8 y el bloque 8.4. El alcance funcional del MVP permanece congelado para la primera publicación.

Se conserva la evidencia técnica de 225 pruebas superadas en 22 archivos, tres compilaciones y tres comprobaciones de TypeScript. El cierre documental verifica ambas copias de OpenAPI y las nueve referencias contra el backend `d9185cace9618c0310408f9dde798aa19030bbed`, junto con el manifiesto SHA-256 y el diff de Git.

Siguen vigentes las [mejoras futuras](#mejoras-futuras) y los requisitos de infraestructura, seguridad y publicación del [bloque 8.3](backend-reference/plan-iteracion-1.md#bloque-83--requisitos-previos-a-publicar), pendiente de autorización.


## Bloque 8.4.9 · Correcciones previas a la publicación

- Se retiró «Solicitar otro enlace de activación» del login habitual. El registro, los estados explícitos de activación y la confirmación de respuesta con invitación a activar mantienen el reenvío y su respuesta uniforme.
- El mapa usa Search Box `/forward` en lugar de Geocoding v6. Al pulsar «Ver mapa» y cuando faltan coordenadas válidas del servidor, prueba nombre y dirección, dirección y nombre por separado. Utiliza el primer punto con coordenadas válidas. Los resultados solo se usan en la vista. Se mantienen Static Images, el marcador, el aviso orientativo y las restricciones para abrir indicaciones externas. [Contrato de Search Box](https://docs.mapbox.com/api/search/search-box/#text-search).
- La identificación automática por correo de invitación se registró en el [backlog](#mejoras-futuras).

| Verificación ejecutada | Resultado |
|---|---|
| `npm test` | 228 pruebas superadas en 22 archivos. HTTP simulado y sin llamadas reales a Mapbox. |
| Compilaciones de producción, desarrollo y configuración visual | Correctas. |
| TypeScript de aplicación, visual y pruebas | Las tres comprobaciones correctas. |
| Integridad documental y revisión de Git | 25 entradas SHA-256 correctas, referencias y copias de OpenAPI coincidentes con el backend de referencia, y `git diff --check` correcto. |

El titular aprobó funcional y visualmente 8.4.9. Las pruebas manuales fueron satisfactorias y no requirieron ajustes adicionales. Se conserva la evidencia técnica registrada arriba y la referencia documental `d9185cace9618c0310408f9dde798aa19030bbed`. La adaptación del frontend y la sincronización se documentaron posteriormente en 8.4.10.

### Recorrido manual de 8.4.9

1. Abrir el login y comprobar que el enlace de reenvío no aparece al entrar ni tras un error de credenciales. Comprobar el acceso desde registro, confirmación con cuenta pendiente y enlace de activación inválido.
2. En un evento de prueba con Puerto de Alicante y en otro con Plaza del Ayuntamiento, 1, Alicante, España, comprobar que el mapa se solicita al pulsar «Ver mapa». Revisar el marcador, el aviso orientativo y la ausencia de «Cómo llegar» para resultados de búsqueda. Con coordenadas válidas del servidor, comprobar que se mantiene «Cómo llegar» y el aviso.
3. Revisar la presentación en los dos temas y comprobar que dirección e indicaciones permanecen visibles si el lugar no se encuentra o la imagen falla.


## Bloque 8.4.10 · Adaptación al envío automático de invitaciones

El frontend partió de `fd54c8fdd96455670dfcf0b77b6e31a94bc65086` y conserva el cierre de 8.4.9. El backend de referencia es `b164710142c0f75613b891773cb002bf76faa367`, con 1.392 pruebas registradas en su plan. Se sincronizaron siete referencias y la segunda copia de OpenAPI. La revisión de ambas copias confirmó que solo cambiaron cinco descripciones de operaciones. [Plan del backend](backend-reference/plan-iteracion-1.md#envío-automático-de-invitaciones-8410).

- El asistente muestra un aviso antes y después de publicar cuando existen invitados con correo. La confirmación prioriza Gestionar evento y conserva la información sobre el enlace público. Las acciones de convocatoria y de compartir enlaces siguen disponibles en sus pantallas.
- Gestión reutiliza el aviso para el alta individual y por lotes de un evento publicado. El texto se ajusta al número de nuevos invitados con correo. La confirmación del alta conserva los mensajes y la recuperación tras escrituras inciertas.
- Seguimiento y Convocatoria reutilizan la lectura bajo demanda con «Actualizar seguimiento». «Sin envío registrado» distingue la ausencia de registro de los estados posteriores sin deducir el resultado del trabajo automático. Las acciones manuales conservan cuotas, restricciones y resultados.
- El backend programa los intentos después de confirmar la publicación o el alta y opera en segundo plano de mejor esfuerzo. El 200 o 201 acredita la escritura. El envío manual permite recuperar casos cuando se cumplen las reglas de elegibilidad y cuota. Las plantillas, los enlaces y la [mejora futura de identificación por correo](#mejoras-futuras) conservan su alcance.

| Verificación ejecutada | Resultado |
|---|---|
| `npm test` | 232 pruebas superadas en 22 archivos con HTTP simulado. |
| Compilaciones de producción, desarrollo y configuración visual | Correctas. |
| TypeScript de aplicación, visual y pruebas | Las tres correctas. |
| Contrato HTTP | OpenAPI 3.1, 41 rutas, 51 operaciones y 448 referencias internas. Ambas copias idénticas a la del backend. |
| Integridad documental y revisión de Git | Nueve referencias y 25 entradas del manifiesto SHA-256 verificadas. `git diff --check` correcto. |

### Recorrido manual de 8.4.10

Con un entorno de pruebas y un buzón controlado que esté autorizado a recibir correos, revisar estos casos.

1. Preparar un borrador con un invitado con correo y otro con teléfono. Comprobar «Invitaciones automáticas» en el último paso. Publicar y revisar «¡Evento publicado!», el aviso de correo, el acceso a Gestión y el enlace público si estaba habilitado. Confirmar que Angular solo envía la petición de publicación para esta operación. Repetir con un borrador sin invitados con correo y comprobar que el aviso no aparece.
2. En Gestión, incorporar un invitado con correo y guardar un lote con nuevos invitados. Revisar el aviso, el 201 y la confirmación del alta. Comprobar en el buzón que los intentos nuevos corresponden a los invitados elegibles recién añadidos. Revisar que un alta en borrador o sin correo carece del aviso y que Angular no solicita un envío manual al guardar.
3. En Seguimiento, actualizar a demanda y comprobar «Sin envío registrado» y el estado eventual. Abrir la convocatoria manual y verificar que se pueden seleccionar invitados elegibles, confirmar un envío o reenvío dentro de cuota y consultar su resultado. Comprobar que la vista no realiza consultas periódicas.


### Comprobación temporal tras publicar o incorporar invitados

El titular comunicó que las pruebas manuales del flujo base de 8.4.10 fueron satisfactorias y confirmó los envíos en el entorno de pruebas. Aprobó añadir la comprobación temporal a la confirmación de publicación y de alta individual o por lotes en publicados.

La comprobación usa `GET /api/events/{id}/dashboard` solo para los IDs y correos de la operación confirmada. La primera consulta se programa a los dos segundos. Se repite a ese intervalo mientras quede tiempo dentro de la ventana de diez segundos y no haya una consulta en curso. La ventana cancela las lecturas pendientes al llegar al límite. El flujo termina antes si se registran todos los correos o se abandona la pantalla. Cambiar de sección en Gestión o iniciar otra escritura cierra la comprobación anterior. El panel de Seguimiento conserva la actualización manual.

La combinación de canal `EMAIL` con `SENT` u `OPENED` acredita un envío registrado. El dashboard no vincula el envío con un trabajo concreto de la cola ni confirma la entrega en el buzón. Si no consta el canal o falla el registro, la interfaz conserva el resultado parcial o sin confirmar.

Para revisar el ajuste, publicar con un invitado con correo y repetir desde Gestión con un alta individual y un lote. Comprobar el aviso de comprobación, el resultado y la navegación mientras se consulta. En un entorno con HTTP simulado, comprobar también un resultado parcial, la expiración y un invitado con teléfono como único contacto.

Verificación técnica del ajuste. Pasaron 240 pruebas en 23 archivos con HTTP y temporizadores simulados, las compilaciones de producción, desarrollo y configuración visual y las tres comprobaciones de TypeScript. Las pruebas cubren la detención anticipada, el límite de diez segundos, los errores de lectura, la exclusión de invitados anteriores y la cancelación al navegar. Se verificaron las dos copias de OpenAPI, las nueve referencias contra el backend y las 25 entradas del manifiesto SHA-256. `git diff --check` pasó.


### Cierre definitivo tras 8.4.10

El titular aprobó el frontend tras validar funcional y visualmente los envíos automáticos con Mailjet al publicar eventos y al confirmar altas de invitados en eventos publicados. También confirmó la comprobación temporal y la presentación de los envíos registrados. La revisión no requirió ajustes adicionales.

El backend programa los intentos después de confirmar la publicación o el alta y los procesa en segundo plano de mejor esfuerzo. Los códigos 200 y 201 acreditan la escritura. Un envío registrado por correo acredita aceptación del proveedor. El estado sin confirmar sigue siendo posible cuando el registro no aparece en el plazo de consulta. La recuperación manual se mantiene sujeta a las reglas de elegibilidad y cuota.

Se conservan las evidencias de 240 pruebas superadas en 23 archivos, las tres compilaciones y las tres comprobaciones de TypeScript. Las referencias documentales coinciden con el backend `b164710142c0f75613b891773cb002bf76faa367`. Ambas copias de OpenAPI conservan 41 rutas, 51 operaciones y 448 referencias internas. El manifiesto SHA-256 y el diff de Git se verifican para la consolidación.

Quedan cerrados 8.4.10 y el bloque 8.4. Se congela el alcance funcional del MVP y se conserva el [backlog evolutivo](#mejoras-futuras), incluida la identificación automática de invitados a partir de invitaciones por correo.

El [bloque 8.3](backend-reference/plan-iteracion-1.md#bloque-83--requisitos-previos-a-publicar) queda pendiente de autorización. Antes de publicar quedan por verificar la protección frente al abuso y los límites de petición, HTTPS, cookies, CORS y CSRF, la protección de tokens en referentes y registros, y la configuración de URL pública, MongoDB, SMTP y secretos. También quedan pendientes en el entorno de publicación la validación del remitente y DNS, la gestión de rebotes y quejas, la configuración de instancia única y las métricas y recuperación de la cola de correo.

## Bloque 8.3.3.2 · Dockerización del frontend

El titular confirmó el cierre de 8.3.1, 8.3.2 y de la implementación de 8.3.3.1. Aprobó que la imagen optimizada de Angular se promueva por digest entre entornos, con un montaje externo público obligatorio. NGINX sirve los recursos en `8080`, aplica la caché por tipo de respuesta y reduce los logs HTTP a metadatos de operación. La cabecera `strict-origin` preserva la restricción prevista de Mapbox. El frontend valida el montaje antes de arrancar y Mapbox solo se consulta bajo demanda. [Contrato para `gtog_infra`](despliegue-frontend.md)

| Verificación ejecutada | Resultado |
|---|---|
| `npm test` | 259 pruebas superadas en 24 archivos, incluidas las 240 anteriores. HTTP y Mapbox simulados, sin navegador. |
| Compilaciones Angular | Producción, desarrollo y configuración visual correctas. Producción publica los bundles con hash en `dist/gtog/browser`. |
| Comprobaciones TypeScript | Aplicación, configuración visual y pruebas correctas. |
| Artefactos y arranque compilado | 35 bundles coinciden con la regla de caché inmutable y se publican los siete recursos estáticos previstos. La inspección no detectó JSON runtime, respaldo local, tokens ni URL absoluta de API. En DOM simulado, el bundle de producción muestra el aviso de arranque ante el 404 de configuración, sin arrancar Angular ni pedir servicios externos. |
| Contexto Docker y NGINX | Revisión estática de las bases, los archivos copiados, el usuario final, las directivas de rutas y caché y el reemplazo del log de acceso heredado. Compilación Angular correcta con los 126 archivos del contexto modelado y las dependencias locales ya instaladas. |
| Contrato y documentación | OpenAPI conserva sus dos copias idénticas y el contenido del backend. Se verifican el manifiesto SHA-256 actualizado y `git diff --check`. |

### Cierre de la implementación

El titular aprobó el bloque 8.3.3.2 y autorizó su consolidación. La revisión de cierre comprobó que ambos ejemplos de despliegue usan el mismo digest, que la compilación del contenedor exige el montaje externo y que los modos local y visual conservan sus entradas. Se revisaron las cabeceras, la caché, las respuestas 404 y la configuración de logs de NGINX. La sonda HTTP acredita que el fichero se puede servir. Angular valida su contenido. Se conserva la evidencia técnica registrada durante la implementación.

Al cerrar 8.3.3.2 quedaron pendientes las comprobaciones en Docker y en el alojamiento real. La ejecución #2 del pipeline verificó la imagen y NGINX en el runner. Continúan pendientes las comprobaciones con la configuración de los entornos, Caddy y Compose, los límites de recursos, las pestañas abiertas durante un cambio de bundles y Mapbox con tokens restringidos por dominio. [Matriz de validación pendiente](despliegue-frontend.md#validaciones-pendientes-de-integración-y-despliegue)

## Bloque 8.3.4.1.2 · Pipeline del frontend

El titular aprobó el workflow manual de `alsoft27/gtog_app` en `main`. El job `validate` ejecuta la suite y las comprobaciones TypeScript con Node fijado, construye una sola imagen y aplica pruebas HTTP y dos análisis de Trivy. El job `publish` recibe el archivo validado y comprueba su identidad hasta recuperar el digest publicado en GHCR. [Arquitectura, diagnóstico y procedimiento de privacidad](pipeline-frontend.md)

| Comprobación local | Resultado |
|---|---|
| Vitest | 259 pruebas superadas en 24 archivos. |
| TypeScript | Aplicación, configuración visual y pruebas correctas. |
| Scripts del pipeline | 15 pruebas Python superadas con datos y comandos simulados. Sintaxis Bash, Python y YAML comprobada. |
| Contrato y documentación | OpenAPI conserva sus dos copias y coincide con el backend. Manifiesto SHA-256 y `git diff --check` correctos. |

### Primera ejecución y corrección de CVE-2026-140044

El titular confirmó que la primera ejecución superó la construcción Docker AMD64, la inspección, los smoke tests de NGINX, el análisis npm y la limpieza. Trivy bloqueó la publicación por tres hallazgos HIGH de CVE-2026-140044 en `busybox`, `busybox-binsh` y `ssl_client` `1.37.0-r31`. npm cubrió 423 pares inventariados, 250 requeridos y cero dependencias condicionales ausentes. Registró cero CRITICAL, cero HIGH, tres MEDIUM y cero secretos.

La base oficial consultada en GHCR aún incluía las tres revisiones afectadas en `linux/amd64`. La etapa de ejecución actualiza esos paquetes en la rama Alpine 3.24, registra las versiones y falla si `apk version -t` identifica una versión inferior a `1.37.0-r32`.

La revisión local superó las 15 pruebas Python del pipeline, la comprobación de sintaxis del `RUN` y la simulación de revisiones corregidas, antiguas y ausentes. Se verificaron ambas copias de OpenAPI, el manifiesto SHA-256 y `git diff --check`.

### Cierre de 8.3.4.1.2

El 15 de diciembre de 2026, **Imagen del frontend #2** completó `validate` en 1 min 22 s y `publish` en 22 s, con una duración total de 1 min 52 s. Pasaron 259 pruebas Vitest, las tres comprobaciones TypeScript y los smoke tests de la imagen `linux/amd64`. La ejecución verificó el montaje externo en solo lectura, cabeceras y caché, privacidad de logs mediante marcadores sintéticos y parada ordenada con `SIGQUIT`. La limpieza y la transferencia del artefacto comprimido de 9,06 MB fueron correctas. [Ejecución 49541941732](https://github.com/alsoft27/gtog_app/actions/runs/49541941732)

Trivy 0.77.0 superó la política conjunta. La imagen registró 21 paquetes Alpine, NGINX identificado y un hallazgo MEDIUM. npm inventarió 423 pares, con 250 requeridos, cero condicionales ausentes y tres hallazgos MEDIUM. Ambos análisis registraron cero CRITICAL, HIGH, LOW, UNKNOWN y secretos. Los tres HIGH de CVE-2026-140044 de la primera ejecución quedaron resueltos.

La revisión `44d26913822be7e65fd0a7e67e54e1af00265946` se publicó con su etiqueta `sha-` y recibo verificado. El propietario confirmó la visibilidad privada y aprobó el cierre. La descarga Docker anónima queda fuera de la evidencia. Las advertencias de obsolescencia de Node.js 20 de las acciones quedan como mantenimiento futuro sin bloquear el cierre. [Recibo, referencia por digest y procedencia](pipeline-frontend.md#cierre-del-bloque)

El siguiente bloque es **8.3.4.1.3 · Consolidación de contratos de publicación**, desde `gtog_infra`. Siguen pendientes la promoción por digest y las verificaciones de integración y despliegue. [Contrato y validaciones pendientes](despliegue-frontend.md#validaciones-pendientes-de-integración-y-despliegue)

## Bloque 8.3.5.2.4 · Integración de la protección operativa en Angular

Se sincronizaron las trece referencias del backend desde `f870cab05f1aac690d39f7fd459009a71c02f589` y se verificó su SHA-256. Las dos copias de OpenAPI son idénticas. El contrato conserva 41 rutas y 51 operaciones. Añade rechazos operativos en 19 entradas y el motivo `OPERATION_DISABLED` a las omisiones del envío manual. Se revisaron las 486 referencias internas y se actualizó el inventario HTTP del frontend. [Contrato de integración](integracion-api.md#errores) · [Controles del backend](backend-reference/controles-operativos.md#contrato-y-traspaso-a-angular)

Angular presenta avisos de límite o suspensión y usa el plazo indicado en `Retry-After` cuando está disponible. Conserva formularios y selecciones. El usuario vuelve a enviar desde el mismo control. El muro conserva `COMMENT_RATE_LIMIT`, el borrador y la clave de idempotencia para el mismo texto. La convocatoria muestra los resultados individuales y conserva seleccionados los destinatarios suspendidos. Los flujos de sesión, CSRF, conflictos y resultados inciertos mantienen su tratamiento.

| Comprobación local | Resultado |
|---|---|
| Compilación | Producción, desarrollo y configuración visual correctas. |
| TypeScript | Aplicación, configuración visual y pruebas correctas. |
| Vitest | 275 pruebas superadas en 25 archivos con HTTP simulado. |
| Integridad documental y revisión Git | Referencias del backend, matriz HTTP, manifiesto SHA-256 y `git diff --check` correctos. |

Queda pendiente la revisión funcional y visual del titular. En un entorno autorizado, provocar un límite o una suspensión en cuenta, alta o respuesta de invitado, edición de invitados y muro. Comprobar el aviso, el plazo cuando llegue, los datos conservados y una única escritura tras otro gesto. Verificar el `401` de credenciales, el rechazo CSRF y `COMMENT_RATE_LIMIT`. En convocatoria, comprobar un lote con correos aceptados y destinatarios suspendidos y confirmar que el reintento manual permite seleccionar estos últimos. La configuración de Atlas y la validación del despliegue real quedan fuera de esta adaptación.

## Ajuste de la compilación de producción para CSP

La revisión conjunta de seguridad HTTP acordó desactivar `optimization.styles.inlineCritical` en producción. La compilación conserva la minificación CSS, la optimización de scripts y la fuente Inter local. Las configuraciones de desarrollo y visual conservan sus opciones.

Pasaron las tres compilaciones, las tres comprobaciones TypeScript y 275 pruebas Vitest en 25 archivos. La inspección de `dist/gtog/browser/index.html` encontró un script externo y una hoja CSS del mismo origen, cero scripts inline y cero manejadores inline, incluido `onload`. También se verificó la referencia CSS a Inter y la identidad del archivo de fuente. Caddy aplicará la CSP y su comprobación en el entorno de despliegue sigue pendiente. [Contrato HTTP](despliegue-frontend.md#caddy-navegación-y-caché)

## Corrección de CVE-2026-124747

La revisión de seguridad en OVH del 20 de diciembre de 2026 detectó tres hallazgos HIGH en la imagen de la revisión `d888ae6d9a1487107442534e0aa9169e83f2634e`. Se confirmó la disponibilidad de los paquetes corregidos en Alpine 3.24 AMD64 y se elevó el mínimo de la actualización dirigida de `busybox`, `busybox-binsh` y `ssl_client` a `1.37.0-r35`.

La validación local superó las 15 pruebas Python del pipeline, la sintaxis Bash y del `RUN` del Dockerfile y 19 simulaciones APK (versión mínima, posterior, inferior, paquete ausente, salida incorrecta y fallo de actualización). Se verificaron ambas copias de OpenAPI, el manifiesto SHA-256 y `git diff --check`. Quedan pendientes la construcción y el nuevo análisis Trivy en GitHub Actions. [Registro de seguridad](pipeline-frontend.md#revisión-de-seguridad-del-20-de-diciembre-de-2026)
