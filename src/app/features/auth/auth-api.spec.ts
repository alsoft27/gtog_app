import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MissingCsrfToken } from '../../core/http/api-errors';
import { provideApiHttp } from '../../core/http/api-xsrf';
import { AuthApi, type AuthUserResponse } from './auth-api';

const account: AuthUserResponse = {
  id: 'host-1', name: 'Ana', email: 'ana@example.invalid', timeZone: 'Europe/Madrid', emailVerified: true,
};

describe('AuthApi and CSRF', () => {
  let api: AuthApi;
  let http: HttpTestingController;

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
    TestBed.configureTestingModule({ providers: [provideApiHttp(), provideHttpClientTesting()] });
    api = TestBed.inject(AuthApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
  });

  it('bootstraps CSRF from an anonymous 401 before posting the documented login payload', async () => {
    const body = { email: account.email, password: 'prueba-gtog' };
    const login = firstValueFrom(api.login(body));
    const bootstrap = http.expectOne({ method: 'GET', url: '/api/auth/me' });
    expect(bootstrap.request.headers.has('X-XSRF-TOKEN')).toBe(false);
    http.expectNone('/api/auth/login');
    document.cookie = 'XSRF-TOKEN=token%2Bprueba; Path=/';
    bootstrap.flush({}, { status: 401, statusText: 'Unauthorized' });
    const request = http.expectOne({ method: 'POST', url: '/api/auth/login' });
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('token+prueba');
    expect(request.request.body).toEqual(body);
    request.flush(account);
    await expect(login).resolves.toEqual(account);
  });

  it('does not send the mutation when the bootstrap did not issue a CSRF cookie', async () => {
    const request = firstValueFrom(api.forgot({ email: account.email }));
    http.expectOne('/api/auth/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectNone('/api/auth/forgot-password');
    await expect(request).rejects.toBeInstanceOf(MissingCsrfToken);
  });

  it('passes through a failed bootstrap without writing to the API', async () => {
    const request = firstValueFrom(api.verify({ token: 'token-de-prueba', name: account.name, newPassword: 'prueba-gtog', timeZone: 'UTC' }));
    http.expectOne('/api/auth/me').flush({}, { status: 500, statusText: 'Internal Server Error' });
    http.expectNone('/api/auth/verify-email');
    await expect(request).rejects.toMatchObject({ status: 500 });
  });

  it('posts only name and email and handles an empty 202', async () => {
    document.cookie = 'XSRF-TOKEN=token; Path=/';
    const body = { name: account.name, email: account.email };
    const registration = firstValueFrom(api.register(body));
    const request = http.expectOne({ method: 'POST', url: '/api/auth/register' });
    expect(request.request.body).toEqual(body);
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('token');
    request.flush(null, { status: 202, statusText: 'Accepted' });
    await expect(registration).resolves.toBeUndefined();
  });

  it('uses GET /me for the profile and rejects an incomplete successful body', async () => {
    const profile = firstValueFrom(api.me());
    http.expectOne({ method: 'GET', url: '/api/auth/me' }).flush({ ...account, emailVerified: null });
    await expect(profile).rejects.toThrow('Respuesta de cuenta inesperada');
  });

  it('forwards invalid credentials without retrying or exposing them in the response', async () => {
    document.cookie = 'XSRF-TOKEN=token; Path=/';
    const login = firstValueFrom(api.login({ email: account.email, password: 'prueba-gtog' }));
    http.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    await expect(login).rejects.toBeInstanceOf(HttpErrorResponse);
    http.expectNone('/api/auth/login');
  });

  it('handles forgot, verify, reset, resend and logout with their documented empty responses', async () => {
    document.cookie = 'XSRF-TOKEN=token; Path=/';
    const forgot = { email: account.email };
    const verify = { token: 'token-de-verificacion', name: account.name, newPassword: 'nueva-clave', timeZone: account.timeZone };
    const reset = { token: 'token-de-recuperacion', newPassword: 'nueva-clave' };
    const operations = [
      ['forgot-password', api.forgot(forgot), forgot, 202, 'Accepted'],
      ['verify-email', api.verify(verify), verify, 200, 'OK'],
      ['reset-password', api.reset(reset), reset, 200, 'OK'],
      ['resend-verification', api.resend(forgot), forgot, 204, 'No Content'],
      ['logout', api.logout(), null, 204, 'No Content'],
    ] as const;

    for (const [path, operation, body, status, statusText] of operations) {
      const result = firstValueFrom(operation);
      const request = http.expectOne({ method: 'POST', url: '/api/auth/' + path });
      expect(request.request.responseType).toBe('text');
      expect(request.request.body).toEqual(body);
      expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('token');
      request.flush(status === 204 ? null : '', { status, statusText });
      await expect(result).resolves.toBeUndefined();
    }
  });

  it('rejects a proxy fallback HTML response instead of showing an account success', async () => {
    document.cookie = 'XSRF-TOKEN=token; Path=/';
    const reset = firstValueFrom(api.reset({ token: 'token-de-prueba', newPassword: 'nueva-clave' }));
    http.expectOne('/api/auth/reset-password').flush('<!doctype html>');
    await expect(reset).rejects.toThrow('Respuesta de cuenta inesperada');
  });

  it('allows an anonymous invitation without the cookie but blocks an authenticated write without CSRF', async () => {
    const client = TestBed.inject(HttpClient);
    const url = '/api/invitations/join/prueba';
    const anonymous = firstValueFrom(client.post(url, {}));
    http.expectOne('/api/auth/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    const write = http.expectOne(url);
    expect(write.request.headers.has('X-XSRF-TOKEN')).toBe(false);
    write.flush({});
    await anonymous;

    const authenticated = firstValueFrom(client.post(url, {}));
    http.expectOne('/api/auth/me').flush(account);
    http.expectNone(url);
    await expect(authenticated).rejects.toBeInstanceOf(MissingCsrfToken);
  });

  it('adds CSRF to a same-origin invitation mutation and leaves unrelated URLs alone', async () => {
    document.cookie = 'XSRF-TOKEN=token; Path=/';
    const client = TestBed.inject(HttpClient);
    for (const url of ['/api/invitations/join/prueba', 'https://example.invalid/api/auth/login', '/unrelated']) {
      const result = firstValueFrom(client.post(url, {}));
      const request = http.expectOne(url);
      expect(request.request.headers.get('X-XSRF-TOKEN')).toBe(url.startsWith('/api/invitations/') ? 'token' : null);
      request.flush({});
      await result;
    }
  });
});
