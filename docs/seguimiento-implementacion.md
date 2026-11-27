# Seguimiento de implementación de GTog

## Bloques

| Bloque | Estado | Evidencia y siguiente validación |
|---|---|---|
| 0 · Descubrimiento | Completado | Contrato de 36 operaciones identificado y contrastado con el repositorio backend. Arquitectura y plan de pruebas aprobados. |
| 1 · Inicialización y fundaciones visuales | Cerrado y aprobado | Builds de producción y visual correctos, ocho pruebas unitarias en verde y validación visual manual aprobada expresamente por el titular. |
| 2 · Cuenta | Cerrado y aprobado | Builds correctos y 30 pruebas unitarias en verde. El titular completó la validación funcional y visual y aprobó el resultado. |
| 3 · Dashboard y detalle | Cerrado y aprobado | Builds correctos y 42 pruebas unitarias en verde. El titular aprobó la revisión manual. Las tarjetas, los filtros y el detalle con eventos reales se comprobarán durante la validación del bloque 4. |
| 4–8 | Pendientes | Consolidar el bloque 3 antes de iniciar el bloque 4. |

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
