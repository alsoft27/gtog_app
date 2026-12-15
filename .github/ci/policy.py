"""Comprueba la imagen del frontend y conserva únicamente evidencias saneadas."""
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import time

OUTPUT = Path(os.environ.get("RUNNER_TEMP", "execution-logs")) / "gtog-frontend-ci"
ARCHIVE = OUTPUT / "image/frontend.tar"
IDENTITY = OUTPUT / "image/identity.json"
DIGEST = re.compile(r"sha256:[a-f0-9]{64}\Z")
IDENTIFIER = re.compile(r"[A-Za-z0-9_./:@+~-]{1,150}\Z")
OCI_KEYS = ("source", "revision", "title", "version", "created")
SEVERITIES = ("CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN")
MARKERS = {
    "path": "gtog-synthetic-private-path", "query": "gtog-synthetic-private-query",
    "cookie": "gtog-synthetic-private-cookie", "referer": "gtog-synthetic-private-referer",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def summary(line):
    print(line)
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as file:
        file.write(line + "\n")


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def file_sha(path):
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def docker_json(*args):
    return json.loads(subprocess.check_output(["docker", *args], stderr=subprocess.DEVNULL))


def list_field(item, key):
    value = item.get(key, [])
    require(isinstance(value, list) and all(isinstance(entry, dict) for entry in value),
            f"Campo {key} inválido en el informe.")
    return value


def safe_identifier(value):
    return value if isinstance(value, str) and IDENTIFIER.fullmatch(value) else "[omitido]"


def npm_coverage(packages, lock):
    require(lock.get("lockfileVersion") == 3 and isinstance(lock.get("packages"), dict),
            "El control de cobertura requiere un lockfile npm v3 válido.")
    required, conditional = set(), set()
    for path, entry in lock["packages"].items():
        if not path.startswith("node_modules/"):
            continue
        if entry.get("link"):
            require(entry.get("resolved") in lock["packages"], "Enlace npm sin entrada de destino.")
            entry = lock["packages"][entry["resolved"]]
        name = entry.get("name") or path.split("node_modules/")[-1]
        version = entry.get("version")
        require(isinstance(version, str) and version, "Dependencia npm sin versión en el lockfile.")
        item = (name, version)
        if entry.get("optional") or any(entry.get(key) for key in ("os", "cpu", "libc")):
            conditional.add(item)
        else:
            required.add(item)
    inventory = {(pkg.get("Name"), pkg.get("Version")) for pkg in packages}
    require(inventory and all(isinstance(part, str) and part for pair in inventory for part in pair),
            "Inventario npm vacío o inválido.")
    missing = required - inventory
    if missing:
        examples = ", ".join(safe_identifier(f"{name}@{version}") for name, version in sorted(missing)[:5])
        raise ValueError(f"Faltan {len(missing)} dependencias npm requeridas en el inventario: {examples}.")
    require(required, "El lockfile carece de dependencias npm verificables.")
    return {"inventariadas": len(inventory), "requeridas": len(required),
            "condicionales_ausentes": len(conditional - required - inventory)}


def evaluate(report, scope, lock=None):
    artifact_type = "container_image" if scope == "image" else "filesystem"
    require(isinstance(report, dict) and report.get("SchemaVersion") == 2
            and report.get("ArtifactType") == artifact_type, "Esquema u origen de Trivy inválido.")
    results = list_field(report, "Results")
    require(results, "Informe sin resultados.")
    packages, findings = [], []
    secret_count = 0
    for result in results:
        target = result.get("Target")
        require(isinstance(target, str) and target, "Resultado de Trivy sin objetivo.")
        inventory = list_field(result, "Packages")
        if scope == "image" and (result.get("Class"), result.get("Type")) == ("os-pkgs", "alpine"):
            packages.extend(inventory)
        if scope == "npm" and (result.get("Class"), result.get("Type")) == ("lang-pkgs", "npm"):
            if Path(target).name == "package-lock.json":
                packages.extend(inventory)
        secret_count += len(list_field(result, "Secrets"))
        for issue in list_field(result, "Vulnerabilities"):
            severity = issue.get("Severity")
            require(severity in SEVERITIES, "Vulnerabilidad con severidad inesperada.")
            require(all(isinstance(issue.get(key), str) and issue[key]
                        for key in ("VulnerabilityID", "PkgName", "InstalledVersion")),
                    "Hallazgo de vulnerabilidad incompleto.")
            fixed = issue.get("FixedVersion") or ""
            require(isinstance(fixed, str), "Versión corregida inválida.")
            findings.append({
                "id": safe_identifier(issue["VulnerabilityID"]), "package": safe_identifier(issue["PkgName"]),
                "installed": safe_identifier(issue["InstalledVersion"]),
                "fixed": ", ".join(safe_identifier(version.strip()) for version in fixed.split(",")) if fixed else "",
                "severity": severity,
            })
    if scope == "image":
        require(any(pkg.get("Name") == "nginx" and isinstance(pkg.get("Version"), str) and pkg["Version"]
                    for pkg in packages), "Falta el inventario Alpine con NGINX.")
        coverage = {"Alpine": len(packages), "NGINX": True}
    else:
        coverage = npm_coverage(packages, lock)
    counts = Counter(finding["severity"] for finding in findings)
    blocking = counts["CRITICAL"] + counts["HIGH"]
    return {"passed": blocking == 0 and secret_count == 0, "coverage": coverage,
            "severities": {severity: counts[severity] for severity in SEVERITIES},
            "blocking_vulnerabilities": blocking, "secrets": secret_count, "vulnerabilities": findings}


def scan_report(private):
    outputs = {}
    for scope in ("image", "npm"):
        raw = private / "reports" / f"{scope}.json"
        if not raw.is_file() or (private / "reports" / f"{scope}.failed").exists():
            outputs[scope] = {"passed": False, "result": "scanner_error"}
            summary(f"Trivy {scope}: fallo del escáner o de la descarga de la base.")
            continue
        try:
            lock = json.loads((private / "manifests/package-lock.json").read_text()) if scope == "npm" else None
            result = evaluate(json.loads(raw.read_text()), scope, lock)
        except (ValueError, KeyError, TypeError, OSError) as exc:
            detail = str(exc) if type(exc) is ValueError else "Informe o inventario ilegible."
            outputs[scope] = {"passed": False, "result": "invalid_report", "error": detail}
            summary(f"Trivy {scope}: análisis inválido o incompleto. {detail}")
            continue
        result["result"] = "passed" if result["passed"] else "policy_blocked"
        outputs[scope] = result
        coverage = ", ".join(f"{key}={value}" for key, value in result["coverage"].items())
        counts = ", ".join(f"{key}={value}" for key, value in result["severities"].items())
        summary(f"Trivy {scope}: cobertura {coverage}. {counts}. Secretos={result['secrets']}. "
                f"Vulnerabilidades bloqueantes={result['blocking_vulnerabilities']}.")
        for finding in result["vulnerabilities"]:
            if finding["severity"] in ("CRITICAL", "HIGH"):
                summary(f"- {finding['id']} ({finding['severity']}), {finding['package']} {finding['installed']}, "
                        f"versión corregida: {finding['fixed'] or 'sin corrección disponible'}.")
    passed = all(output["passed"] for output in outputs.values())
    write_json(OUTPUT / "trivy-report.json", {"passed": passed, "analyses": outputs})
    summary("Trivy: política conjunta superada." if passed else "Trivy: política conjunta bloqueante.")
    require(passed, "La imagen o las dependencias npm no superaron Trivy.")


def report_bases(path):
    try:
        evidence = json.loads(path.read_text())
        materials = evidence.get("buildx.build.provenance", {}).get("materials", [])
        require(isinstance(materials, list), "Metadatos de procedencia inválidos.")
    except (AttributeError, OSError, ValueError):
        materials = []
    for image in ("node:26.13.1-bookworm-slim", "nginx-unprivileged:1.30.9-alpine-slim"):
        name, tag = image.split(":")
        matches = set()
        for material in materials:
            uri = material.get("uri", "") if isinstance(material, dict) else ""
            if not isinstance(uri, str) or not re.fullmatch(
                rf"pkg:docker/(?:[A-Za-z0-9._-]+/)*{re.escape(name)}@{re.escape(tag)}(?:\?[^#]*)?", uri
            ):
                continue
            digests = material.get("digest")
            digest = digests.get("sha256") if isinstance(digests, dict) else None
            if isinstance(digest, str) and DIGEST.fullmatch("sha256:" + digest):
                matches.add("sha256:" + digest)
        if len(matches) == 1:
            summary(f"Base registrada por Buildx: {image}@{matches.pop()}.")
        else:
            summary(f"Advertencia: Buildx no aportó un digest inequívoco para {image}.")


def inspect_image(image, metadata):
    local = docker_json("image", "inspect", image)[0]
    config = local["Config"]
    require((local["Os"], local["Architecture"], config["User"]) == ("linux", "amd64", "101:101"),
            "Plataforma o usuario de la imagen inesperados.")
    require(set(config["ExposedPorts"]) == {"8080/tcp"} and config["StopSignal"] == "SIGQUIT",
            "El puerto o la señal de parada no coinciden con el contrato.")
    require(DIGEST.fullmatch(local["Id"]) and local["RootFS"]["Layers"], "La imagen carece de identidad o capas.")
    history = subprocess.check_output(["docker", "history", "--no-trunc", "--format", "{{.CreatedBy}}", image],
                                      stderr=subprocess.DEVNULL, text=True)
    names = [item.split("=", 1)[0] for item in config.get("Env", [])]
    secret_name = r"GTOG_API_TARGET|MONGODB|MAILJET|SECRET|PASSWORD|TOKEN|MAPBOX|CREDENTIAL|API_KEY"
    require(not any(re.search(secret_name, name, re.I) for name in names)
            and not re.search(rf"(?:{secret_name})[A-Z_]*\s*=", history, re.I)
            and not re.search(r"mongodb(?:\+srv)?://[^\s]+@", history, re.I),
            "Posibles credenciales o configuración de despliegue en la imagen.")
    report_bases(metadata)


def http(base, path, directory):
    headers_path, body_path = directory / "headers", directory / "body"
    result = subprocess.run(["curl", "--silent", "--show-error", "--noproxy", "*", "--connect-timeout", "2",
                             "--max-time", "4", "--dump-header", str(headers_path), "--output", str(body_path),
                             "--write-out", "%{http_code}", "--header", f"Cookie: probe={MARKERS['cookie']}",
                             "--header", f"Referer: https://example.invalid/{MARKERS['referer']}", base + path],
                            capture_output=True, text=True)
    if result.returncode:
        return None, {}, b"", result.returncode
    require(re.fullmatch(r"[1-5][0-9]{2}", result.stdout), "curl no devolvió un estado HTTP válido.")
    headers = {}
    for line in headers_path.read_text(encoding="iso-8859-1").splitlines():
        if line.startswith("HTTP/"):
            headers.clear()
        elif ":" in line:
            key, value = line.split(":", 1)
            key = key.strip().lower()
            headers.setdefault(key, []).append(value.strip())
    return int(result.stdout), headers, body_path.read_bytes(), 0


def directives(headers):
    return {entry.strip().lower() for value in headers.get("cache-control", []) for entry in value.split(",")}


def positive_max_age(cache):
    return any(re.fullmatch(r'max-age\s*=\s*(?:[1-9][0-9]*|"[1-9][0-9]*")', entry) for entry in cache)


def check_response(response, status, label, cache=None):
    actual, headers, body, transport = response
    require(actual == status, f"Smoke {label}: HTTP {actual or 'sin respuesta'} (curl {transport}), esperado {status}.")
    policies = {entry.strip().lower() for value in headers.get("referrer-policy", []) for entry in value.split(",")}
    require(policies == {"strict-origin"}, f"Smoke {label}: política de referente inesperada.")
    if cache:
        require(cache in directives(headers), f"Smoke {label}: falta la directiva de caché {cache}.")
    return headers, body


def smoke(base, directory, container):
    deadline = time.monotonic() + 15
    while True:
        response = http(base, "/healthz", directory)
        if response[0] is not None or response[3] not in (7, 28, 52, 56) or time.monotonic() >= deadline:
            break
        running = docker_json("inspect", container)[0]["State"]["Running"]
        if not running:
            break
        time.sleep(0.5)
    check_response(response, 200, "disponibilidad", "no-store")
    _, index = check_response(http(base, "/index.html", directory), 200, "documento Angular", "no-cache")
    require(b"<gtog-root" in index, "Smoke documento Angular: falta la raíz de la aplicación.")
    for label, route in (("inicio", "/"), ("eventos", "/events"), ("activación", "/verify-email"),
                         ("invitación", f"/r/{MARKERS['path']}?q={MARKERS['query']}")):
        _, body = check_response(http(base, route, directory), 200, label, "no-cache")
        require(body == index, f"Smoke {label}: la navegación no recibió el documento Angular.")
    for label, route in (("estático", f"/brand/{MARKERS['path']}.svg"), ("API", "/api/auth/me"),
                         ("Actuator", "/actuator/health"), ("OpenAPI", "/v3/api-docs"),
                         ("Swagger", "/swagger-ui.html"), ("configuración ausente", "/config/ausente.json")):
        cache = "no-store" if label == "configuración ausente" else None
        headers, body = check_response(http(base, route, directory), 404, label, cache)
        require(body != index and "immutable" not in directives(headers),
                f"Smoke {label}: un 404 no debe servir Angular ni tener caché inmutable.")
    headers, value = check_response(http(base, "/config/mapbox.json", directory), 200, "montaje de configuración", "no-store")
    require(any(item.split(";", 1)[0].strip().lower() == "application/json" for item in headers.get("content-type", [])),
            "Smoke configuración: falta el tipo application/json.")
    try:
        config = json.loads(value)
    except ValueError:
        raise ValueError("Smoke configuración: JSON ilegible.") from None
    require(isinstance(config, dict) and type(config.get("schemaVersion")) is int and config["schemaVersion"] == 1,
            "Smoke configuración: no se recibió el esquema sintético.")
    assets = re.findall(rb"""(?:src|href)=["']/?((?:main|styles)-[A-Za-z0-9_-]+\.(?:js|css))["']""", index)
    require(any(asset.endswith(b".js") for asset in assets) and any(asset.endswith(b".css") for asset in assets),
            "Smoke caché: no se encontraron bundles JS y CSS en index.html.")
    for asset in assets:
        headers, _ = check_response(http(base, "/" + asset.decode("ascii"), directory), 200, "bundle versionado", "immutable")
        require(positive_max_age(directives(headers)), "Smoke caché: el bundle versionado requiere una vigencia positiva.")
    headers, _ = check_response(http(base, "/fonts/InterVariable.woff2", directory), 200, "fuente sin hash")
    cache = directives(headers)
    require("immutable" not in cache and positive_max_age(cache),
            "Smoke caché: la fuente sin hash debe tener una vigencia positiva sin caché inmutable.")
    summary("Smoke HTTP: disponibilidad, navegación, 404 reservados, JSON, cabeceras y caché verificados.")


def check_logs(container):
    result = subprocess.check_output(["docker", "logs", container], stderr=subprocess.STDOUT)
    require(not any(marker.encode() in result for marker in MARKERS.values()),
            "Smoke privacidad: un marcador sintético aparece en los logs de NGINX.")


def archive_identity():
    with tarfile.open(ARCHIVE) as archive:
        manifest = json.load(archive.extractfile("manifest.json"))
        require(len(manifest) == 1 and len(manifest[0]["RepoTags"]) == 1, "El archivo debe contener una sola imagen etiquetada.")
        config_bytes = archive.extractfile(manifest[0]["Config"]).read()
        config = json.loads(config_bytes)
    layers = config["rootfs"]["diff_ids"]
    require(layers and len(layers) == len(manifest[0]["Layers"]) and all(DIGEST.fullmatch(layer) for layer in layers),
            "Identidad de capas inválida.")
    require((config["os"], config["architecture"]) == ("linux", "amd64"), "Plataforma distinta en el archivo.")
    labels = config["config"]["Labels"]
    oci = {f"org.opencontainers.image.{key}": labels[f"org.opencontainers.image.{key}"] for key in OCI_KEYS}
    require(all(isinstance(value, str) and value for value in oci.values()), "Etiquetas OCI incompletas.")
    return {"config_id": "sha256:" + hashlib.sha256(config_bytes).hexdigest(), "layers": layers,
            "revision": oci["org.opencontainers.image.revision"], "source": oci["org.opencontainers.image.source"],
            "reference": manifest[0]["RepoTags"][0], "oci_labels": oci}


def record_image(image):
    identity = archive_identity()
    local = docker_json("image", "inspect", image)[0]
    revision = os.environ["GITHUB_SHA"]
    checkout = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    require(revision == checkout == identity["revision"]
            and identity["source"] == "https://github.com/alsoft27/gtog_app"
            and identity["reference"] == image, "Revisión, origen o etiqueta de imagen inesperados.")
    require(local["Id"] == identity["config_id"] and local["RootFS"]["Layers"] == identity["layers"],
            "La configuración o las capas del archivo difieren de la imagen probada.")
    identity.update(archive_sha=file_sha(ARCHIVE), run_id=os.environ["GITHUB_RUN_ID"],
                    validation_attempt=os.environ["GITHUB_RUN_ATTEMPT"])
    write_json(IDENTITY, identity)
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as file:
        file.write(f"archive-sha={identity['archive_sha']}\n")


def main():
    command, *args = sys.argv[1:]
    if command == "inspect":
        inspect_image(args[0], Path(args[1]))
    elif command == "smoke":
        smoke(args[0], Path(args[1]), args[2])
    elif command == "logs":
        check_logs(args[0])
    elif command == "record":
        record_image(args[0])
    elif command == "trivy":
        scan_report(Path(args[0]))
    else:
        raise ValueError("Comando de validación desconocido.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError, tarfile.TarError) as error:
        print(str(error) if type(error) is ValueError else "Falló una comprobación de CI.", file=sys.stderr)
        sys.exit(1)
