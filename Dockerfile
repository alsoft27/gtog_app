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
RUN mkdir -p -m 0755 /etc/gtog/config && rm -f /usr/share/nginx/html/50x.html
COPY --from=build /workspace/dist/gtog/browser/ /usr/share/nginx/html/
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
USER 101:101
EXPOSE 8080
