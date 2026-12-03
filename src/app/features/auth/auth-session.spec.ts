import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom, isObservable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { provideApiHttp } from '../../core/http/api-xsrf';
import { AuthSession } from './auth-session';
import { requireSession } from './session-guard';

const account = {
  id: 'host-1', name: 'Ana', email: 'ana@example.invalid', timeZone: 'UTC', emailVerified: true,
};

describe('AuthSession and route protection', () => {
  let session: AuthSession;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter([])] });
    session = TestBed.inject(AuthSession);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    document.cookie = 'XSRF-TOKEN=test; Path=/';
  });

  afterEach(() => {
    http.verify();
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
  });

  function checkGuard() {
    const snapshot = router.routerState.snapshot;
    const check = TestBed.runInInjectionContext(() => requireSession(snapshot.root, snapshot));
    if (!isObservable(check)) throw new Error('The guard must check the server');
    return firstValueFrom(check);
  }

  it('allows an authenticated host to use the read-only profile', async () => {
    const guard = checkGuard();
    http.expectOne('/api/auth/me').flush(account);
    await expect(guard).resolves.toBe(true);
    expect(session.user()).toEqual(account);
  });

  it('redirects an anonymous user and treats an unavailable API separately', async () => {
    const anonymous = checkGuard();
    http.expectOne('/api/auth/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(router.serializeUrl(await anonymous as UrlTree)).toBe('/login');
    const unavailable = checkGuard();
    http.expectOne('/api/auth/me').flush({}, { status: 500, statusText: 'Internal Server Error' });
    expect(router.serializeUrl(await unavailable as UrlTree)).toBe('/login?sesion=no-disponible');
  });

  it('clears an expired session and reports the reason to the login view', async () => {
    const login = firstValueFrom(session.signIn({ email: account.email, password: 'prueba' }));
    http.expectOne('/api/auth/login').flush(account);
    await login;
    const expired = checkGuard();
    http.expectOne('/api/auth/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(router.serializeUrl(await expired as UrlTree)).toBe('/login?sesion=caducada');
    expect(session.user()).toBeNull();
  });

  it('keeps the account on a failed logout and prevents a stale read restoring a closed session', async () => {
    const current = firstValueFrom(session.refresh());
    http.expectOne('/api/auth/me').flush(account);
    await current;

    const denied = firstValueFrom(session.signOut());
    http.expectOne('/api/auth/logout').flush('', { status: 403, statusText: 'Forbidden' });
    await expect(denied).rejects.toMatchObject({ status: 403 });
    expect(session.user()).toEqual(account);

    const stale = firstValueFrom(session.refresh());
    const read = http.expectOne('/api/auth/me');
    const logout = firstValueFrom(session.signOut());
    http.expectOne('/api/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await logout;
    read.flush(account);
    await expect(stale).resolves.toBeNull();
    expect(session.user()).toBeNull();
  });
});
