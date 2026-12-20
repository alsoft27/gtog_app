# Construcción y publicación del frontend · 8.3.4.1.2

[Imagen del frontend](../.github/workflows/frontend-image.yml) se ejecuta manualmente desde `main` en `alsoft27/gtog_app`. Construye una imagen `linux/amd64`, comprueba el contenedor y analiza la imagen y el lockfile npm antes de publicar en GHCR. [Contrato de la imagen](despliegue-frontend.md)

## Jobs y herramientas

| Job | Permisos | Tiempo máximo | Resultado |
| --- | --- | --- | --- |
| `validate` | `contents: read` | 30 min | Vitest y TypeScript, construcción, inspección, smoke tests, Trivy y archivo verificado. |
| `publish` | `contents: read`, `packages: write` | 15 min | Verifica el archivo, publica la misma imagen, la recupera por digest y genera el recibo. |

Ambos jobs usan el runner hospedado `ubuntu-24.04` y comprueban `x86_64`. La concurrencia `gtog-frontend-ghcr` serializa las ejecuciones sin cancelar la activa. El checkout descarta las credenciales. Solo el paso de publicación recibe `GITHUB_TOKEN` con escritura de paquetes. El pipeline funciona sin credenciales de despliegue o servicios de GTog.

| Acción | Versión | SHA |
| --- | --- | --- |
| `actions/checkout` | v5.0.0 | `08c6903cd8c0fde910a37f88322edcfb5dd907a8` |
| `actions/upload-artifact` | v4.6.2 | `ea165f8d65b6e75b540449e92b4886f43607fa02` |
| `actions/download-artifact` | v4.3.0 | `d3f86a106a0bac45b974a628896c90dbdf5c8093` |

La imagen oficial de construcción `node:26.13.1-bookworm-slim` proporciona Node y npm para la validación. Se contrastan con `.node-version` y `package.json`, se ejecuta `npm ci --no-audit --no-fund` y se conserva la imagen de validación por su ID local para Vitest y las comprobaciones TypeScript de aplicación, visual y pruebas. Los procesos usan el UID/GID del runner y un `HOME` privado. La instalación descarga dependencias y las pruebas y comprobaciones de tipos corren con la red desactivada. La compilación de producción se ejecuta en el Dockerfile.

Buildx construye una sola vez. Las etiquetas OCI registran origen, revisión, título, versión y fecha UTC. El resumen registra los digests de Node y NGINX cuando Buildx los aporta como materiales de la construcción. La falta de evidencia de una base genera una advertencia. La consolidación de esas referencias se tratará en 8.3.4.1.3.

## Inspección y smoke tests

La inspección comprueba `linux/amd64`, `101:101`, `8080/tcp`, `SIGQUIT` e identidad de imagen. Revisa el historial y las variables de entorno. Un contenedor sin red comprueba la presencia de los recursos, la API relativa y la ausencia del fichero de configuración, dependencias de build y herramientas Node/npm.

El smoke test arranca NGINX en un puerto dinámico de `127.0.0.1` con `{"schemaVersion":1}` montado en solo lectura. Comprueba `nginx -t`, usuario, grupo, permisos, `/healthz` y las sondas con `busybox wget`. El `curl` del runner verifica la página principal, el fallback Angular, la separación de rutas reservadas, los 404 de estáticos, `strict-origin`, el JSON público, `no-store` y la política de caché de HTML, bundles y fuentes. La comprobación de preparación acredita la disponibilidad HTTP del fichero. El test compara además el esquema sintético y Angular valida el contenido al iniciar la aplicación.

El test busca marcadores sintéticos de rutas, consultas, cookies y referentes en stdout y stderr. Comprueba la parada con la señal configurada y el código de salida, sin depender de mensajes literales o levantar una carga concurrente. Las peticiones se limitan al NGINX del runner. Ante un fallo, el diagnóstico conserva la fase, el resultado HTTP disponible y el estado del contenedor, sin incluir cuerpos, cabeceras de petición ni logs crudos.

## Trivy y diagnóstico

Trivy `0.77.0` se ejecuta desde `ghcr.io/aquasecurity/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36`. Descarga la base de vulnerabilidades en una caché efímera. Los análisis se ejecutan sin red, con el UID/GID del runner, rutas privadas de caché, `HOME` y temporales escribibles, montajes de entrada de solo lectura y sin socket Docker.

| Análisis | Entrada y cobertura |
| --- | --- |
| Imagen final | Archivo de `docker save`. Inventario Alpine con NGINX, vulnerabilidades de paquetes del sistema y bibliotecas detectables, secretos en el sistema de archivos y en la configuración de imagen. |
| npm | `package.json` y `package-lock.json` obtenidos de la misma revisión Git. Trivy filesystem solicita dependencias directas, transitivas y de desarrollo con `--include-dev-deps` y `--list-all-pkgs`. Cubre también secretos presentes en esos manifiestos. |

La cobertura npm exige que Trivy reconozca `package-lock.json` y produzca un inventario válido. Contrasta los pares nombre/versión que exige el lockfile, incluidos los alias con el nombre del paquete resuelto. Las dependencias opcionales o condicionadas por sistema operativo, CPU o libc se incluyen en el análisis y se informa cuántas faltan en el inventario. Varias instalaciones del mismo par cuentan una vez. Así se detectan pérdidas de cobertura sin exigir el mismo número bruto de entradas.

CRITICAL, HIGH, secretos, severidades inesperadas y análisis inválidos o incompletos bloquean la publicación. MEDIUM, LOW y UNKNOWN se informan. HIGH bloquea aunque carezca de versión corregida. Los recuentos se presentan por análisis y se conserva un informe saneado durante siete días. Un fallo de base o escáner, un informe inválido, un bloqueo por política y un fallo de limpieza se distinguen en el resumen. La limpieza elimina directorios privados y contenedores etiquetados con la ejecución. Un error de limpieza también bloquea la transferencia a publicación.

## Artefacto y GHCR

`validate` registra el SHA-256 del archivo, la configuración, las capas ordenadas, la etiqueta local, los metadatos OCI, la ejecución y el intento. Trivy analiza ese archivo y la comprobación de integridad se repite al terminar. El archivo y su identidad solo se transfieren tras superar los controles. Se conservan un día.

`publish` descarga por ID de artefacto. Contrasta la identidad con la revisión y ejecución, y el SHA-256 con la salida de `validate` antes de cargar la imagen. Se autentica con `GITHUB_TOKEN` y un directorio temporal de credenciales Docker. Solo un `404 MANIFEST_UNKNOWN` autenticado acredita que falta `ghcr.io/alsoft27/gtog-frontend:sha-<commit completo>`. Una etiqueta ocupada, un 404 ambiguo, un problema de conectividad o una denegación detienen la publicación. El workflow debe ser el único escritor de etiquetas `sha-*` para evitar carreras con escritores externos.

Tras publicar, se comprueba el digest del manifiesto devuelto por GHCR, se recupera la imagen por digest y se contrastan plataforma, configuración, capas y etiquetas OCI. El recibo, conservado siete días, registra la referencia `ghcr.io/alsoft27/gtog-frontend@sha256:<digest>`. Si el push termina y falla la comprobación posterior, revisa la ejecución y el estado del paquete antes de autorizar su uso. Una etiqueta existente no genera un recibo nuevo.

## Primera publicación autorizada y privacidad

1. Revisa **Packages** de la cuenta `alsoft27` antes de ejecutar. Si existe `gtog-frontend`, comprueba que es privado, está asociado a `alsoft27/gtog_app` y que **Package settings → Manage Actions access** permite escribir a ese repositorio. Si hay una discrepancia, corrígela antes de publicar.
2. Con el workflow en el `main` remoto y la ejecución autorizada, abre **Actions → Imagen del frontend → Run workflow**, selecciona `main` y ejecuta el workflow sin parámetros.
3. Comprueba el éxito de los dos jobs, lee el informe Trivy y contrasta el digest del recibo con el paquete. Inmediatamente después de la primera publicación, verifica **Private**, la asociación al repositorio, el permiso de Actions y que la página no sea accesible sin autenticación.
4. Si el paquete aparece público, corrige la visibilidad en **Package settings** y vuelve a comprobarla. El primer paquete del backend quedó público y el propietario lo pasó a privado sin eliminarlo ni republicarlo. El HTTP 404 de la página web acredita el resultado de esa consulta web. La descarga anónima desde GHCR es una comprobación distinta.

## Primera ejecución y corrección de BusyBox

La primera ejecución completó la construcción Docker `linux/amd64`, la inspección de la imagen, los smoke tests de NGINX, el análisis npm y la limpieza. Trivy bloqueó la transferencia y la publicación por tres hallazgos HIGH de CVE-2026-140044. Los paquetes `busybox`, `busybox-binsh` y `ssl_client` estaban en `1.37.0-r31`. El análisis npm inventarió 423 pares, de los que 250 eran requeridos, y registró cero dependencias condicionales ausentes, cero CRITICAL, cero HIGH, tres MEDIUM y cero secretos.

La consulta del inventario APK de la base oficial `1.30.9-alpine-slim` en GHCR confirmó `1.37.0-r31` en los tres paquetes del manifiesto `linux/amd64` `sha256:82588f87a1acd25da9027aeb66b3e5d04a1f905713bb1090fcd3b0e8530f22db`. Se incorporó al Dockerfile una actualización dirigida en los repositorios de Alpine 3.24 con un mínimo inicial de `1.37.0-r32` en los tres casos. La construcción depende de las revisiones disponibles en esa rama en el momento de ejecutarse. [Contrato de la imagen](despliegue-frontend.md)

## Cierre del bloque

El 15 de diciembre de 2026, **Imagen del frontend #2** completó la primera publicación verificada en GHCR en 1 min 52 s. `validate` terminó correctamente en 1 min 22 s y `publish` en 22 s. El propietario confirmó que el paquete es privado y aprobó el cierre de 8.3.4.1.2. [Ejecución 49541941732](https://github.com/alsoft27/gtog_app/actions/runs/49541941732)

- Vitest superó 259 pruebas y pasaron las tres comprobaciones TypeScript. La validación local del pipeline registró 15 pruebas Python satisfactorias.
- Se construyó una sola imagen `linux/amd64`. La inspección y los smoke tests de NGINX y HTTP verificaron la configuración externa en solo lectura, las políticas de caché y cabeceras, la privacidad de logs con marcadores sintéticos y la parada ordenada mediante `SIGQUIT`.
- La limpieza y la transferencia concluyeron correctamente. El artefacto comprimido de la imagen ocupó 9,06 MB.

| Análisis de Trivy 0.77.0 | Cobertura | CRITICAL | HIGH | MEDIUM | LOW | UNKNOWN | Secretos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Imagen | 21 paquetes Alpine y NGINX identificado | 0 | 0 | 1 | 0 | 0 | 0 |
| npm | 423 pares nombre/versión inventariados, 250 requeridos, 0 condicionales ausentes | 0 | 0 | 3 | 0 | 0 | 0 |

La política conjunta se superó. La actualización dirigida de `busybox`, `busybox-binsh` y `ssl_client` resolvió los tres hallazgos HIGH de CVE-2026-140044 de la primera ejecución.

| Evidencia de publicación | Valor |
| --- | --- |
| Imagen | `ghcr.io/alsoft27/gtog-frontend` |
| Revisión | `44d26913822be7e65fd0a7e67e54e1af00265946` |
| Etiqueta | `sha-44d26913822be7e65fd0a7e67e54e1af00265946` |
| Referencia de despliegue | `ghcr.io/alsoft27/gtog-frontend@sha256:9fd2f664c9183723bd81c1822ab775a7eb80a71968d5f7e96a227ca4639b13a2` |
| Recibo | Generado y verificado por `publish`. La copia local coincide con el ZIP y confirma la ejecución, revisión, etiqueta y digest. |
| Privacidad | Visibilidad privada confirmada por el propietario |

La comprobación de visibilidad corresponde a GitHub Packages. La descarga Docker anónima queda fuera de las evidencias del cierre.

### Procedencia de las bases

Buildx registró estas referencias efectivas en el job `validate` de la ejecución #2.

| Etapa | Base y digest efectivos |
| --- | --- |
| Construcción | `node:26.13.1-bookworm-slim@sha256:73e3e6644c0430f42dc7bfc621ebce8e67d6c4eba9ffaf71f9cffca39e3d04e8` |
| Ejecución | `ghcr.io/nginx/nginx-unprivileged:1.30.9-alpine-slim@sha256:2f4941bde3c236817a85477f838e0a327cca4f221a20d01bcd49d5b34153636f` |

Estos digests identifican las bases de la construcción. La referencia de despliegue de la tabla de publicación identifica el manifiesto final recuperado de GHCR. [Ejecución 49541941732](https://github.com/alsoft27/gtog_app/actions/runs/49541941732)

GitHub Actions mostró advertencias de obsolescencia de Node.js 20 para acciones del workflow. La actualización de las acciones queda como mantenimiento futuro. Estas advertencias no bloquearon la ejecución. El Node.js de compilación se verificó por separado.

El siguiente bloque es **8.3.4.1.3 · Consolidación de contratos de publicación**, que se realizará desde `gtog_infra`. Quedan pendientes la promoción y descarga por digest desde infraestructura y las validaciones de integración y despliegue. [Validaciones pendientes](despliegue-frontend.md#validaciones-pendientes-de-integración-y-despliegue)

## Revisión de seguridad del 20 de diciembre de 2026

Según el análisis Trivy comunicado por el titular desde OVH, la imagen publicada de la revisión `d888ae6d9a1487107442534e0aa9169e83f2634e` presentó tres hallazgos HIGH de CVE-2026-124747 en `busybox`, `busybox-binsh` y `ssl_client`, todos en `1.37.0-r34`. El índice oficial de Alpine 3.24 `main` para `x86_64` confirma la disponibilidad de los tres paquetes `1.37.0-r35` desde el 17 de diciembre de 2026. Se eleva a esa revisión el mínimo de la actualización dirigida existente, admitiendo versiones posteriores. La nueva construcción, el análisis Trivy y la publicación quedan pendientes de GitHub Actions con la política de seguridad vigente. [Índice oficial de Alpine](https://dl-cdn.alpinelinux.org/alpine/v3.24/main/x86_64/)
