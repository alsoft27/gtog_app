FROM node:26.13.1-bookworm-slim AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
RUN node --version && npm --version && npm ci
COPY angular.json tsconfig.json tsconfig.app.json ./
COPY src/ src/
COPY public/ public/
RUN npm run build -- --configuration=production

FROM ghcr.io/nginx/nginx-unprivileged:1.30.9-alpine-slim
USER root
# CVE-2026-140044 y CVE-2026-124747. Usar los repositorios de la rama Alpine de la imagen base.
RUN set -eu; \
    minimum=1.37.0-r35; \
    apk upgrade --no-cache busybox busybox-binsh ssl_client; \
    for package in busybox busybox-binsh ssl_client; do \
        installed=$(apk info -e -v "$package") || installed=; \
        case "$installed" in \
            "$package"-?*) version=${installed#"$package"-} ;; \
            *) printf 'No se encontró la versión instalada de %s.\n' "$package" >&2; exit 1 ;; \
        esac; \
        printf '%s %s\n' "$package" "$version"; \
        case "$(apk version -t "$version" "$minimum")" in \
            '='|'>') ;; \
            *) printf '%s requiere al menos %s.\n' "$package" "$minimum" >&2; exit 1 ;; \
        esac; \
    done
RUN mkdir -p -m 0755 /etc/gtog/config && rm -f /usr/share/nginx/html/50x.html
COPY --from=build /workspace/dist/gtog/browser/ /usr/share/nginx/html/
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
USER 101:101
EXPOSE 8080
