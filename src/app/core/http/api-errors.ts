import { HttpErrorResponse } from '@angular/common/http';

export class MissingCsrfToken extends Error {}

export function apiStatus(error: unknown): number | undefined {
  return error instanceof HttpErrorResponse ? error.status : undefined;
}

export function authErrorMessage(error: unknown): string {
  if (error instanceof MissingCsrfToken || apiStatus(error) === 403) {
    return 'No se pudo validar la solicitud. Comprueba que las cookies estén habilitadas y vuelve a intentarlo.';
  }
  if (apiStatus(error) === 0) {
    return 'No se pudo conectar con GTog. Comprueba tu conexión y vuelve a intentarlo.';
  }
  return operationalErrorMessage(error) ?? 'No se pudo completar la solicitud. Vuelve a intentarlo.';
}

export function apiProblem(error: unknown): { code?: unknown; errors?: unknown; affectedResponses?: unknown } {
  const body: unknown = error instanceof HttpErrorResponse ? error.error : undefined;
  return body && typeof body === 'object' ? body : {};
}

export function retryAfterSeconds(error: unknown): number | undefined {
  if (!(error instanceof HttpErrorResponse)) return undefined;
  const header = error.headers.get('Retry-After')?.trim();
  const seconds = header && /^\d+$/.test(header) ? Number(header) : 0;
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : undefined;
}

export function operationalErrorMessage(error: unknown): string | undefined {
  const status = apiStatus(error);
  const { code } = apiProblem(error);
  const limited = status === 429 && code === 'OPERATION_RATE_LIMITED';
  if (!limited && !(status === 503 && code === 'OPERATION_DISABLED')) return undefined;

  const message = limited ? 'Has alcanzado el límite temporal de esta operación.' : 'Esta operación no está disponible en este momento.';
  const seconds = retryAfterSeconds(error);
  if (seconds === undefined) return `${message} Vuelve a intentarlo más tarde.`;
  return `${message} Vuelve a intentarlo en ${seconds === 1 ? '1 segundo' : `${seconds} segundos`}.`;
}
