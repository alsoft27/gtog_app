import {
  HttpClient, HttpXsrfTokenExtractor, provideHttpClient, withInterceptors, withNoXsrfProtection,
  type HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, of, switchMap, throwError } from 'rxjs';
import { apiStatus, MissingCsrfToken } from './api-errors';

export const authApiPath = '/api/auth';

const xsrfHeader = 'X-XSRF-TOKEN';
const writes = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const apiXsrf: HttpInterceptorFn = (request, next) => {
  const path = request.url.split(/[?#]/, 1)[0];
  if (!writes.has(request.method) || !path.startsWith('/api/')) return next(request);

  // The backend exempts invitation writes only when their session is anonymous.
  const invitation = path.startsWith('/api/invitations/');

  const cookie = inject(HttpXsrfTokenExtractor);
  const send = (token: string) => next(request.clone({ setHeaders: { [xsrfHeader]: token } }));

  const token = cookie.getToken();
  if (token) return send(token);

  // Una sesión anónima recibe la cookie CSRF con el 401 de /me.
  return inject(HttpClient).get<unknown>(authApiPath + '/me', { withCredentials: true, cache: 'no-store' }).pipe(
    catchError((error: unknown) => apiStatus(error) === 401 ? of(null) : throwError(() => error)),
    switchMap((account) => {
      const issued = cookie.getToken();
      if (issued) return send(issued);
      return invitation && account === null ? next(request) : throwError(() => new MissingCsrfToken());
    }),
  );
};

export const provideApiHttp = () =>
  provideHttpClient(withNoXsrfProtection(), withInterceptors([apiXsrf]));
