#!/usr/bin/env bash
set -euo pipefail

output="${RUNNER_TEMP:?}/gtog-frontend-ci"
private="$output/scan-private"
prefix="gtog-frontend-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}"
label="org.gtog.ci-run=$prefix"
image="${FRONTEND_IMAGE:?}:sha-${GITHUB_SHA:?}"
runtime="$output/runtime"
node_image=node:26.13.1-bookworm-slim
container="$prefix-nginx"

summary() { printf '%s\n' "$*" >> "$GITHUB_STEP_SUMMARY"; }
policy() { python3 -B .github/ci/policy.py "$@"; }

cleanup() {
  local ids status=0
  ids=$(docker ps -aq --filter "label=$label") || status=1
  if [[ -n "$ids" ]]; then
    while IFS= read -r id; do docker rm -fv "$id" >/dev/null || status=1; done <<< "$ids"
  fi
  rm -rf -- "$runtime" "$private" "$output/node-home" || status=1
  if (( status != 0 )); then
    echo 'Limpieza: error al eliminar contenedores o directorios privados. Publicación bloqueada.' >&2
    summary 'Limpieza: error al eliminar recursos. Publicación bloqueada.'
  else
    summary 'Limpieza: contenedores y directorios privados eliminados.'
  fi
  return "$status"
}

validate_code() {
  install -d -m 0700 "$output/node-home"
  local -a runner=(docker run --rm --label "$label" --platform linux/amd64 --user "$(id -u):$(id -g)"
    --env HOME=/ci-home --env CI=true --env PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
    --mount "type=bind,src=$output/node-home,dst=/ci-home"
    --mount "type=bind,src=$PWD,dst=/workspace" --workdir /workspace)
  docker pull --platform linux/amd64 "$node_image"
  local node_id
  node_id=$(docker image inspect --format '{{.Id}}' "$node_image")
  "${runner[@]}" "$node_id" bash -euc '
    test "$(node --version)" = "v$(cat .node-version)"
    test "$(node -p "require(\"./package.json\").engines.node")" = "$(cat .node-version)"
    test "$(npm --version)" = "$(node -p "require(\"./package.json\").engines.npm")"
    node --version
    npm --version
    npm ci --no-audit --no-fund
  '
  "${runner[@]}" --network none "$node_id" bash -euc '
    npm test
    for target in app visual spec; do ./node_modules/.bin/tsc --noEmit -p "tsconfig.$target.json"; done
  '
  git diff --exit-code HEAD -- package.json package-lock.json .node-version
}

image_failure() {
  local status=$1 state
  (( status != 0 )) || return 0
  printf 'Validación de imagen fallida en la fase %s (código %s).\n' "$phase" "$status" >&2
  summary "Validación de imagen fallida en la fase $phase (código $status)."
  if [[ "$phase" == nginx-t && -f "$runtime/nginx-test.log" ]]; then
    if grep -Fq '[emerg]' "$runtime/nginx-test.log"; then
      summary 'nginx -t notificó un error de configuración de nivel emerg.'
    fi
  fi
  state=$(docker inspect --format '{{.State.Status}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}}' "$container" 2>/dev/null) || return 0
  if [[ "$state" =~ ^[a-z]+\ exit=[0-9]+\ oom=(true|false)$ ]]; then
    printf 'Estado de NGINX: %s\n' "$state" >&2
    summary "Estado de NGINX: $state."
  fi
}

build_image() {
  local version
  phase=construcción
  install -d -m 0700 "$runtime" "$output/image"
  version=$(python3 -c 'import json; print(json.load(open("package.json"))["version"])')
  [[ "$version" =~ ^[0-9][A-Za-z0-9.+-]*$ ]]
  BUILDX_METADATA_PROVENANCE=max docker buildx build --platform linux/amd64 --load \
    --metadata-file "$runtime/build.json" \
    --label org.opencontainers.image.source=https://github.com/alsoft27/gtog_app \
    --label "org.opencontainers.image.revision=$GITHUB_SHA" \
    --label org.opencontainers.image.title=gtog-frontend \
    --label "org.opencontainers.image.version=$version" \
    --label "org.opencontainers.image.created=$(date -u +%FT%TZ)" \
    --tag "$image" .
  phase=inspección
  policy inspect "$image" "$runtime/build.json"
  docker run --rm --label "$label" --network none --entrypoint sh "$image" -eu -c '
    test -s /usr/share/nginx/html/index.html
    test ! -e /etc/gtog/config/runtime.json
    test ! -e /usr/share/nginx/html/config/mapbox.json
    test ! -e /usr/share/nginx/html/config/mapbox.example.json
    test ! -e /usr/share/nginx/html/package-lock.json
    test ! -d /usr/share/nginx/html/node_modules
    test ! -d /workspace
    if command -v node >/dev/null || command -v npm >/dev/null; then exit 1; fi
    grep -lE "/api(/|/auth)" /usr/share/nginx/html/*.js >/dev/null
    if grep -lE "[ps]k\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|https?://[^/[:space:]]+/api/" \
      /usr/share/nginx/html/*.js >/dev/null; then exit 1; fi
  '
  summary 'Imagen inspeccionada: linux/amd64, 101:101, 8080/tcp, SIGQUIT y configuración externa.'

  phase=arranque
  printf '{"schemaVersion":1}\n' > "$runtime/runtime.json"
  chmod 0444 "$runtime/runtime.json"
  docker run -d --name "$container" --label "$label" --publish 127.0.0.1::8080 \
    --mount "type=bind,src=$runtime/runtime.json,dst=/etc/gtog/config/runtime.json,readonly" "$image" >/dev/null
  local address
  address=$(docker port "$container" 8080/tcp)
  [[ "$address" =~ ^127\.0\.0\.1:[0-9]+$ ]]

  phase=nginx-t
  docker exec "$container" nginx -t > "$runtime/nginx-test.log" 2>&1
  phase=usuario-y-montaje
  docker inspect "$container" | jq -e '.[0].Mounts | any(
    .Destination == "/etc/gtog/config/runtime.json" and .Type == "bind" and .RW == false
  )' >/dev/null
  docker exec "$container" sh -eu -c '
    test "$(id -u):$(id -g)" = 101:101
    test -r /etc/gtog/config/runtime.json
    test ! -w /etc/gtog/config/runtime.json
  '
  phase=contrato-HTTP
  policy smoke "http://$address" "$runtime" "$container"
  phase=sondas-internas
  timeout 8s docker exec "$container" sh -eu -c '
    busybox wget -q -O /dev/null http://127.0.0.1:8080/healthz
    busybox wget -q -O /dev/null http://127.0.0.1:8080/config/mapbox.json
  '
  phase=parada-SIGQUIT
  timeout 15s docker stop --time 10 "$container" >/dev/null
  docker inspect "$container" | jq -e '.[0] | .Config.StopSignal == "SIGQUIT"
    and .State.Status == "exited" and .State.ExitCode == 0 and (.State.OOMKilled | not)' >/dev/null
  phase=privacidad-de-logs
  policy logs "$container"
  summary 'Smoke NGINX: montaje de solo lectura, sondas internas, parada SIGQUIT y privacidad de logs verificados.'
  phase=exportación
  docker save --output "$output/image/frontend.tar" "$image"
  policy record "$image"
}

scan_image() {
  local archive="$output/image/frontend.tar" expected before after
  install -d -m 0700 "$private" "$private/cache" "$private/home" "$private/tmp" "$private/reports" "$private/manifests"
  git show "$GITHUB_SHA:package.json" > "$private/manifests/package.json"
  git show "$GITHUB_SHA:package-lock.json" > "$private/manifests/package-lock.json"
  expected=$(jq -er .archive_sha "$output/image/identity.json")
  before=$(sha256sum "$archive" | cut -d' ' -f1)
  [[ "$before" == "$expected" ]] || { echo 'El archivo no coincide con la imagen validada.' >&2; return 1; }

  local -a trivy=(docker run --rm --label "$label" --platform linux/amd64
    --user "$(id -u):$(id -g)" --env HOME=/work/home --env TMPDIR=/work/tmp
    --mount "type=bind,src=$private/cache,dst=/work/cache"
    --mount "type=bind,src=$private/home,dst=/work/home"
    --mount "type=bind,src=$private/tmp,dst=/work/tmp"
    --mount "type=bind,src=$private/reports,dst=/reports")
  local -a flags=(--cache-dir /work/cache --timeout 7m --skip-db-update --skip-java-db-update
    --offline-scan --scanners vuln,secret --ignorefile '' --list-all-pkgs --exit-code 0 --format json)

  if {
    docker pull --platform linux/amd64 "$TRIVY_IMAGE" &&
    "${trivy[@]}" --network none "$TRIVY_IMAGE" --version | grep -Fx 'Version: 0.77.0' &&
    "${trivy[@]}" "$TRIVY_IMAGE" image --cache-dir /work/cache --timeout 5m --download-db-only
  } > "$private/database.log" 2>&1; then
    summary "Trivy 0.77.0: $TRIVY_IMAGE. Base descargada antes de los dos análisis sin red."
    if ! "${trivy[@]}" --network none --mount "type=bind,src=$archive,dst=/image.tar,readonly" \
      "$TRIVY_IMAGE" image "${flags[@]}" --image-config-scanners secret --pkg-types os,library \
      --input /image.tar --output /reports/image.json > "$private/image.log" 2>&1; then
      touch "$private/reports/image.failed"
    fi
    if ! "${trivy[@]}" --network none --mount "type=bind,src=$private/manifests,dst=/input,readonly" \
      "$TRIVY_IMAGE" filesystem "${flags[@]}" --include-dev-deps --pkg-types library \
      --output /reports/npm.json /input > "$private/npm.log" 2>&1; then
      touch "$private/reports/npm.failed"
    fi
  fi

  after=$(sha256sum "$archive" | cut -d' ' -f1)
  [[ "$after" == "$before" ]] || { echo 'El archivo exportado cambió durante el análisis.' >&2; return 1; }
  policy trivy "$private"
}

case "${1:-}" in
  code) validate_code ;;
  image)
    phase=preparación
    trap 'status=$?; image_failure "$status" || true; exit "$status"' EXIT
    build_image
    ;;
  scan) scan_image ;;
  cleanup) cleanup ;;
  *) exit 2 ;;
esac
