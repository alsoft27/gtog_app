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
  return 'No se pudo completar la solicitud. Vuelve a intentarlo.';
}

export function apiProblem(error: unknown): { code?: unknown; errors?: unknown; affectedResponses?: unknown } {
  const body: unknown = error instanceof HttpErrorResponse ? error.error : undefined;
  return body && typeof body === 'object' ? body : {};
}
