import { InjectionToken } from '@angular/core';

export interface RuntimeConfiguration {
  readonly mapboxPublicToken: string | null;
}

export const runtimeConfiguration = new InjectionToken<RuntimeConfiguration | null>('Configuración de GTog', {
  providedIn: 'root',
  factory: () => null,
});

function configurationFields(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function mapboxPublicToken(value: unknown): string | null {
  const rawToken = configurationFields(value)?.['publicToken'];
  const token = typeof rawToken === 'string' ? rawToken.trim() : '';
  return /^pk\.[\w.-]+$/.test(token) ? token : null;
}

function fetchConfiguration(signal: AbortSignal): Promise<Response> {
  return fetch('/config/mapbox.json', {
    signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
  });
}

async function loadRuntimeConfiguration(): Promise<RuntimeConfiguration> {
  const response = await fetchConfiguration(AbortSignal.timeout(5_000));
  if (response.status !== 200 || !/^application\/json(?:\s*;|$)/i.test(response.headers.get('Content-Type') ?? '')) {
    throw new Error('Configuración del despliegue no disponible');
  }
  const value: unknown = await response.json();
  if (configurationFields(value)?.['schemaVersion'] !== 1) {
    throw new Error('Versión de configuración incompatible');
  }
  return { mapboxPublicToken: mapboxPublicToken(value) };
}

export async function loadLocalMapboxToken(signal: AbortSignal): Promise<string | null> {
  const response = await fetchConfiguration(signal);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Configuración del mapa no disponible');
  const value: unknown = await response.json().catch(() => null);
  return mapboxPublicToken(value);
}

export async function startWithRuntimeConfiguration(
  requireExternalConfiguration: boolean,
  start: (configuration: RuntimeConfiguration | null) => Promise<unknown>,
  showStartupError: () => void,
): Promise<void> {
  try {
    const configuration = requireExternalConfiguration ? await loadRuntimeConfiguration() : null;
    await start(configuration);
  } catch {
    showStartupError();
  }
}
