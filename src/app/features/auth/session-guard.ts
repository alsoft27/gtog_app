import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthSession } from './auth-session';

export const requireSession: CanActivateFn = () => {
  const router = inject(Router);
  const session = inject(AuthSession);
  const knownSession = session.user() !== null;

  return session.refresh().pipe(
    map((user) => user ? true : router.createUrlTree(['/login'], {
      queryParams: knownSession ? { sesion: 'caducada' } : {},
    })),
    catchError(() => of(router.createUrlTree(['/login'], {
      queryParams: { sesion: 'no-disponible' },
    }))),
  );
};
