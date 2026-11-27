import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, defer, map, of, tap, throwError } from 'rxjs';
import { apiStatus } from '../../core/http/api-errors';
import { AuthApi, type AuthUserResponse, type LoginRequest } from './auth-api';

@Injectable({ providedIn: 'root' })
export class AuthSession {
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly current = signal<AuthUserResponse | null>(null);
  private stateVersion = 0;
  readonly user = this.current.asReadonly();

  refresh() {
    return defer(() => {
      const version = ++this.stateVersion;
      return this.api.me().pipe(
        catchError((error: unknown) => apiStatus(error) === 401 ? of(null) : throwError(() => error)),
        map((user) => {
          // Una lectura anterior no puede restaurar una sesión cerrada después.
          if (version === this.stateVersion) this.current.set(user);
          return this.current();
        }),
      );
    });
  }

  signIn(credentials: LoginRequest) {
    return this.api.login(credentials).pipe(tap((user) => this.update(user)));
  }

  signOut() {
    return this.api.logout().pipe(tap(() => this.clear()));
  }

  clear(): void {
    this.update(null);
  }

  expire(): void {
    this.clear();
    void this.router.navigate(['/login'], { queryParams: { sesion: 'caducada' }, replaceUrl: true });
  }

  private update(user: AuthUserResponse | null): void {
    this.stateVersion++;
    this.current.set(user);
  }
}
