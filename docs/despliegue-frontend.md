# Frontend en contenedor · 8.3.3.2

## Construcción y contrato de imagen

| Elemento | Valor |
|---|---|
| Base de construcción | `node:26.13.1-bookworm-slim` |
| Node.js y npm | Node.js `26.13.1` incluye npm `11.20.0` según el archivo oficial de la versión. Coincide con el npm local comprobado. El Dockerfile registra ambas versiones en el log de construcción. La comprobación dentro de la imagen queda pendiente. |
| Base de ejecución | `ghcr.io/nginx/nginx-unprivileged:1.30.9-alpine-slim` |
| Arquitectura inicial | `linux/amd64` |
| Usuario y grupo de ejecución | `101:101` |
| Servidor HTTP interno | `8080/tcp` |
| Directorio estático | `/usr/share/nginx/html` |
| Configuración HTTP | `/etc/nginx/conf.d/default.conf` |
| Fichero externo de configuración | `/etc/gtog/config/runtime.json`, montaje de solo lectura |
| URL de configuración | `/config/mapbox.json`, `application/json`, `Cache-Control: no-store` |
| Recursos iniciales | Una instancia, máximo de 256 MiB y 0,5 vCPU |

La construcción ejecuta `npm ci` con el lockfile y compila Angular con la configuración de producción. JavaScript y CSS se optimizan y el build conserva el alojamiento local de Inter. La última etapa copia los recursos de `dist/gtog/browser` y la configuración común de NGINX. Conserva el proceso en primer plano y la señal de parada `SIGQUIT` de la base. El pipeline manual ejecuta pruebas y análisis antes de publicar por digest. La fijación de las bases se tratará en 8.3.4.1.3. [Pipeline del frontend](pipeline-frontend.md) · [Node.js y npm incluidos](https://nodejs.org/en/download/archive/v26.13.1) · [NGINX Unprivileged](https://github.com/nginx/docker-nginx-unprivileged)

La etapa de ejecución actualiza `busybox`, `busybox-binsh` y `ssl_client` para corregir CVE-2026-140044 y CVE-2026-124747. Usa los repositorios de la misma rama de la base, Alpine 3.24, y depende temporalmente de las revisiones publicadas allí en el momento de construir. El log registra las versiones instaladas y `apk version -t` exige como mínimo `1.37.0-r35` en los tres paquetes. La construcción falla si algún paquete falta o queda por debajo de ese mínimo. [Índice oficial de paquetes para Alpine 3.24 AMD64](https://dl-cdn.alpinelinux.org/alpine/v3.24/main/x86_64/)

Construcción desde la raíz de `gtog_app` en un entorno autorizado con Docker.

```sh
docker build --platform linux/amd64 -t gtog-frontend:validacion .
```

Se construye un artefacto por versión y arquitectura. La misma referencia por digest se promueve entre entornos. El Dockerfile y los argumentos de construcción son comunes. Los ejemplos siguientes usan un registro y un digest ilustrativos. `gtog_infra` preparará los dos ficheros antes de ejecutar los comandos y dará acceso de lectura al proceso `101:101`. Las dos ejecuciones usan exactamente la misma referencia de imagen.

```sh
IMAGEN='registro.example/gtog/frontend@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

docker run --rm --name gtog-frontend-dev --platform linux/amd64 \
  --mount type=bind,src=/ruta/config/dev/runtime.json,dst=/etc/gtog/config/runtime.json,readonly \
  "$IMAGEN"

docker run --rm --name gtog-frontend-prod --platform linux/amd64 \
  --mount type=bind,src=/ruta/config/prod/runtime.json,dst=/etc/gtog/config/runtime.json,readonly \
  "$IMAGEN"
```

## Configuración pública

| Propiedad JSON | Regla |
|---|---|
| `schemaVersion` | Obligatoria en los despliegues. El valor admitido es el entero `1`. |
| `publicToken` | Opcional. Admite un token público de Mapbox con prefijo `pk.`. La ausencia, un valor vacío o un formato inválido desactivan el mapa. |

Ejemplo para un despliegue de desarrollo con cartografía desactivada.

```json
{
  "schemaVersion": 1
}
```

Ejemplo para un despliegue de producción con un valor ficticio que se sustituirá por el token público del entorno.

```json
{
  "schemaVersion": 1,
  "publicToken": "pk.ejemplo-publico-ficticio"
}
```

Todo el JSON es **información pública**. Mantén fuera del fichero los secretos, las credenciales del backend y los tokens privados o administrativos de Mapbox. El token público será visible desde el navegador por diseño. La validación de Angular solo decide si la aplicación puede arrancar y qué valor puede usar. Cualquier dato servido por NGINX ya llegó al navegador al margen del resultado de esa validación.

Angular solicita el fichero desde el mismo origen, con un límite de cinco segundos, `no-store`, sin cookies ni referente y con redirecciones rechazadas. Exige HTTP `200`, `application/json`, un objeto JSON y la versión de esquema compatible antes de inicializar la aplicación. La imagen carece de fichero de respaldo. Un fichero ausente devuelve `404`. Si el fichero falta o la respuesta es inválida, se muestra un error de arranque en castellano y Angular queda sin inicializar. Un fichero válido se aplica en memoria al abrir o recargar la página. Los cambios se publican actualizando el fichero externo y, si el bind mount conserva el fichero anterior, recreando el contenedor con el mismo digest.

La descarga de configuración es local al origen. Search Box y Static Images se solicitan al pulsar «Ver mapa». La opción de mapas ausente y la indisponibilidad de Mapbox permiten seguir consultando la dirección y las indicaciones del evento. En desarrollo local, `npm start` conserva la lectura bajo demanda de `public/config/mapbox.json` y acepta el formato anterior con `publicToken`. La configuración visual conserva su entrada y sus recorridos independientes.

## Caddy, navegación y caché

Caddy terminará TLS, redirigirá HTTP a HTTPS y enviará `/api` y sus subrutas al backend conservando el path. El resto del tráfico de aplicación, incluida la configuración pública, llegará al frontend por el puerto interno `8080`. El navegador mantendrá un solo origen para sesión y CSRF, incluido `/api/auth/me`. NGINX responderá `404` ante rutas de API o técnicas reservadas. Angular carece de dependencias de Actuator y Swagger. El acceso a los endpoints técnicos del backend se definirá en 8.3.4. Las sondas de salud se ejecutarán dentro del contenedor. Solo Caddy publicará los puertos web del host.

La navegación a `/events`, `/events/{id}`, `/participations/{id}`, `/r/{token}`, `/j/{joinToken}`, `/verify-email`, `/reset-password` y al resto de rutas Angular recibe `index.html` por resolución interna. La URL del navegador conserva parámetros y fragmentos.

| Respuesta | Política |
|---|---|
| `index.html` y navegación Angular | `Cache-Control: no-cache`, con revalidación obligatoria |
| Configuración y salud | `Cache-Control: no-store`, también ante error |
| Bundles JS y CSS con hash | `Cache-Control: public, max-age=31536000, immutable` para los nombres versionados de Angular comprobados en producción |
| Imágenes y fuentes estables | `Cache-Control: public, max-age=3600` |
| Otros recursos | Revalidación obligatoria. Los ficheros inexistentes devuelven `404` sin contenido de la SPA. |

NGINX declara `Referrer-Policy: strict-origin` y `Cache-Control` en el mismo nivel del servidor. El valor de caché se calcula según el recurso y el estado. Ambas cabeceras llegan a la navegación, los recursos y los errores sin depender de redefiniciones en ubicaciones individuales. El documento y los `fetch` de Search Box y Static Images también usan `strict-origin`. Mapbox recibe únicamente el origen cuando corresponda, sin path ni parámetros. El navegador muestra la imagen mediante una URL `blob:` local. Los enlaces externos de reunión, indicaciones y WhatsApp mantienen `no-referrer` o `noreferrer`. Caddy deberá preservar `strict-origin` y `no-store` donde corresponda. En 8.3.7 se comprobarán los dos servicios de Mapbox con un token público restringido al origen correspondiente. [Política de referente de Mapbox](https://docs.mapbox.com/mapbox-search-js/guides/security/) · [Herencia de cabeceras en NGINX](https://nginx.org/en/docs/http/ngx_http_headers_module.html)

Caddy es responsable de la cabecera CSP. En producción, Angular desactiva `optimization.styles.inlineCritical` y conserva la minificación CSS y las fuentes alojadas en el mismo origen. El `index.html` compilado enlaza la hoja de estilos y el script del mismo origen. La inspección estática comprobó que el documento de entrada es compatible con `script-src 'self'`. La política completa se verificará detrás de Caddy. [Opciones de optimización de Angular](https://angular.dev/reference/configs/workspace-config#optimization-configuration) · [Directiva `script-src`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src)

## Logs y salud

El servidor sustituye el log de acceso heredado de la imagen. Su log en stdout registra hora, estado, tamaño de respuesta y duración. Omite las URL, los parámetros, los tokens, las cookies, los referentes, la IP y el agente de usuario. Los diagnósticos de arranque y ciclo de vida conservan stderr. El registro de errores HTTP de NGINX se descarta porque puede adjuntar la petición completa. Así, un `4xx` o `5xx` sigue siendo visible como estado, pero el log de producción carece del detalle de la petición o del fallo de lectura. Para investigar casos concretos, reproduce el problema en un entorno autorizado con datos sintéticos. Caddy deberá aplicar la misma minimización en 8.3.4 y 8.3.6, incluidos errores, redirecciones y peticiones a la API. [Registro HTTP en NGINX](https://nginx.org/en/docs/http/ngx_http_log_module.html)

- **Disponibilidad** mediante `GET http://127.0.0.1:8080/healthz`. Responde `200` con `ok` cuando existe el `index.html` compilado y `503` si falta.
- **Preparación HTTP** mediante una segunda lectura de `http://127.0.0.1:8080/config/mapbox.json`. Si el montaje falta, el `404` hace fallar esta comprobación aunque `/healthz` responda `200`. Una respuesta HTTP correcta acredita que NGINX puede servir el fichero. **No acredita la validez del JSON**, que verifica Angular antes de arrancar.
- **Herramienta y parámetros iniciales** mediante el applet `busybox wget` de Alpine, con intervalo de 30 s, timeout de 3 s, periodo inicial de 10 s y 3 reintentos. Confirmar el applet y configurar las sondas en Compose en el bloque correspondiente. Las dos lecturas son independientes del backend, MongoDB, Mailjet y Mapbox.

```sh
busybox wget -q -O /dev/null http://127.0.0.1:8080/healthz &&
  busybox wget -q -O /dev/null http://127.0.0.1:8080/config/mapbox.json
```

## Imagen verificada en GitHub Actions

La ejecución **Imagen del frontend #2** verificó la construcción y el arranque en `linux/amd64`, el montaje sintético, la salud, el comportamiento HTTP de NGINX, la privacidad de logs, `SIGQUIT` y la política Trivy. El propietario confirmó la visibilidad privada del paquete. [Ejecución 49541941732](https://github.com/alsoft27/gtog_app/actions/runs/49541941732) · [Recibo y procedencia de las bases](pipeline-frontend.md#cierre-del-bloque)

La referencia de despliegue de la revisión `44d26913822be7e65fd0a7e67e54e1af00265946` es `ghcr.io/alsoft27/gtog-frontend@sha256:9fd2f664c9183723bd81c1822ab775a7eb80a71968d5f7e96a227ca4639b13a2`. La entrega y consolidación de contratos en `gtog_infra` corresponde a 8.3.4.1.3.

## Validaciones pendientes de integración y despliegue

| Comprobación | Resultado esperado |
|---|---|
| Promoción y dos entornos con el mismo digest | Descargar y promover el digest verificado desde infraestructura. Comprobar las configuraciones externas de cada entorno, montaje de solo lectura, permisos y cambio de fichero observado al recargar. |
| HTTP y caché | Comprobar detrás de Caddy la recarga de las rutas públicas y privadas con parámetros y fragmentos. Verificar MIME, `strict-origin`, políticas de caché, revalidación y `404` de recursos, configuración y rutas reservadas. |
| Salud y configuración | Validar ambas sondas en Compose, límites de recursos y parada en el entorno de despliegue. Probar sin montaje, con JSON válido, malformado y con versión no admitida. Un JSON inválido puede pasar la sonda HTTP y debe mostrar el error de arranque en el navegador. |
| Privacidad | Repetir la verificación con tokens sintéticos detrás de Caddy, incluidas peticiones de invitación, activación y API, recursos inexistentes y errores. Revisar los logs del proxy durante 8.3.4 y 8.3.6. |
| Origen único | Validar con Caddy la recarga, sesión, cookies y CSRF, incluido `/api/auth/me`. Confirmar que no se exponen endpoints técnicos innecesarios. |
| Mapbox restringido | Verificar en 8.3.7 Search Box y Static Images con token público restringido. Comprobar que solo se envía el origen como referente y que los enlaces externos conservan su protección. |
| Cambio de versión con una pestaña abierta | Abrir una ruta, sustituir la imagen y navegar a una pantalla que cargue un chunk diferido. Registrar el comportamiento ante la retirada de bundles de la versión anterior. |
