import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { provideApiHttp } from '../../core/http/api-xsrf';
import { AuthSession } from './auth-session';

describe('Account screens', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  const initialUrl = location.href;
  const initialState = history.state;

  beforeEach(async () => {
    document.cookie = 'XSRF-TOKEN=test; Path=/';
    TestBed.configureTestingModule({
      providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter(routes)],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    history.replaceState(initialState, '', initialUrl);
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
  });

  function field(id: string) {
    return harness.routeNativeElement!.querySelector<HTMLInputElement>('#' + id)!;
  }

  function fill(id: string, value: string) {
    const input = field(id);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function submit() {
    harness.routeNativeElement!.querySelector<HTMLFormElement>('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();
  }

  it('blocks simultaneous login writes and clears only the password after invalid credentials', async () => {
    await harness.navigateByUrl('/login');
    expect(harness.routeNativeElement!.querySelector('a[href="/resend-verification"]')).toBeNull();
    fill('email', 'ana@example.invalid');
    fill('password', 'clave-de-prueba');
    submit();
    expect(harness.routeNativeElement!.querySelector<HTMLButtonElement>('[type=submit]')!.disabled).toBe(true);
    submit();
    const request = http.expectOne('/api/auth/login');
    request.flush({}, { status: 401, statusText: 'Unauthorized' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Correo o contraseña incorrectos.');
    expect(harness.routeNativeElement!.querySelector('a[href="/resend-verification"]')).toBeNull();
    expect(field('email').value).toBe('ana@example.invalid');
    expect(field('password').value).toBe('');
  });

  it('registers with name and email and shows a neutral acknowledgement after the empty 202', async () => {
    await harness.navigateByUrl('/register');
    expect([...harness.routeNativeElement!.querySelectorAll('form input, form select')].map(({ id }) => id))
      .toEqual(['name', 'email']);
    expect(harness.routeNativeElement!.querySelector('a[href="/resend-verification"]')).not.toBeNull();
    fill('name', 'Ana');
    fill('email', 'ana@example.invalid');
    submit();
    const request = http.expectOne({ method: 'POST', url: '/api/auth/register' });
    expect(request.request.body).toEqual({ name: 'Ana', email: 'ana@example.invalid' });
    request.flush(null, { status: 202, statusText: 'Accepted' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Si corresponde, recibirás un enlace');
    expect(harness.routeNativeElement!.querySelector('a[href="/login"]')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('a[href="/resend-verification"]')).not.toBeNull();
    expect(TestBed.inject(AuthSession).user()).toBeNull();
    http.expectNone('/api/auth/login');
  });

  it.each([
    [429, 'OPERATION_RATE_LIMITED', 'Vuelve a intentarlo en 15 segundos.'],
    [503, 'OPERATION_DISABLED', 'Esta operación no está disponible en este momento.'],
  ] as const)('keeps login credentials after an operational %s and submits again only by choice', async (status, code, message) => {
    await harness.navigateByUrl('/login');
    fill('email', 'ana@example.invalid');
    fill('password', 'clave-de-prueba');
    submit();
    const request = http.expectOne({ method: 'POST', url: '/api/auth/login' });
    request.flush({ code }, { status, statusText: 'Protected operation', headers: status === 429 ? { 'Retry-After': '15' } : {} });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain(message);
    expect(field('email').value).toBe('ana@example.invalid');
    expect(field('password').value).toBe('clave-de-prueba');
    expect(TestBed.inject(AuthSession).user()).toBeNull();
    http.expectNone('/api/auth/login');
    submit();
    const retry = http.expectOne({ method: 'POST', url: '/api/auth/login' });
    expect(retry.request.body).toEqual(request.request.body);
    expect(retry.request.headers.get('X-XSRF-TOKEN')).toBe('test');
    retry.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(field('password').value).toBe('');
  });

  it('resends activation publicly with CSRF from an anonymous bootstrap and handles the empty 204', async () => {
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
    await harness.navigateByUrl('/resend-verification');
    http.expectNone('/api/auth/me');
    fill('email', 'ana@example.invalid');
    submit();
    const csrf = http.expectOne({ method: 'GET', url: '/api/auth/me' });
    http.expectNone('/api/auth/resend-verification');
    document.cookie = 'XSRF-TOKEN=resend; Path=/';
    csrf.flush({}, { status: 401, statusText: 'Unauthorized' });
    const request = http.expectOne({ method: 'POST', url: '/api/auth/resend-verification' });
    expect(request.request.body).toEqual({ email: 'ana@example.invalid' });
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('resend');
    request.flush(null, { status: 204, statusText: 'No Content' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Si corresponde, recibirás un enlace');
    expect(TestBed.inject(AuthSession).user()).toBeNull();
  });

  it('shows a neutral acknowledgement after the recovery request', async () => {
    await harness.navigateByUrl('/forgot-password');
    fill('email', 'ana@example.invalid');
    submit();
    http.expectOne('/api/auth/forgot-password').flush(null, { status: 202, statusText: 'Accepted' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Si existe una cuenta asociada a ese correo');
  });

  it('checks matching passwords before submitting a reset and discards the link on 400', async () => {
    history.replaceState(null, '', '/reset-password#token=token-de-prueba');
    await harness.navigateByUrl('/reset-password');
    expect(location.hash).toBe('');
    fill('new-password', 'clave-de-prueba');
    fill('repeat-password', 'clave-diferente');
    submit();
    expect(harness.routeNativeElement!.textContent).toContain('Las contraseñas no coinciden.');
    http.expectNone('/api/auth/reset-password');
    fill('repeat-password', 'clave-de-prueba');
    submit();
    const request = http.expectOne('/api/auth/reset-password');
    expect(request.request.body).toEqual({ token: 'token-de-prueba', newPassword: 'clave-de-prueba' });
    request.flush('', { status: 400, statusText: 'Bad Request' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('El enlace no es válido');
  });

  function preview(token: string) {
    const request = http.expectOne({ method: 'POST', url: '/api/auth/verify-email/preview' });
    expect(request.request.body).toEqual({ token });
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('test');
    request.flush({ name: 'Sofía', email: 'sofia@example.invalid' });
    harness.detectChanges();
  }

  it('removes the activation fragment and waits for explicit submission without starting a session', async () => {
    const options = Intl.DateTimeFormat().resolvedOptions();
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...options, timeZone: 'Europe/Madrid' });
    history.replaceState(null, '', '/verify-email#token=token-de-prueba');
    await harness.navigateByUrl('/verify-email');
    expect(location.hash).toBe('');
    expect(field('zone')).toBeNull();
    preview('token-de-prueba');
    expect(field('name').value).toBe('Sofía');
    expect(field('verification-email').value).toBe('sofia@example.invalid');
    expect(field('verification-email').readOnly).toBe(true);
    fill('name', 'Elena');
    fill('new-password', 'clave-de-prueba');
    fill('repeat-password', 'clave-diferente');
    submit();
    http.expectNone('/api/auth/verify-email');
    fill('repeat-password', 'clave-de-prueba');
    submit();
    const request = http.expectOne('/api/auth/verify-email');
    expect(request.request.body).toEqual({
      token: 'token-de-prueba', name: 'Elena', newPassword: 'clave-de-prueba', timeZone: 'Europe/Madrid',
    });
    request.flush(null, { status: 200, statusText: 'OK' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Cuenta activada');
    expect(harness.routeNativeElement!.querySelector('a.primary')?.getAttribute('href')).toBe('/login');
    expect(TestBed.inject(AuthSession).user()).toBeNull();
    http.expectNone(() => true);
  });

  it('offers login and public resend after the generic 400 for invalid, expired or used activation links', async () => {
    history.replaceState(null, '', '/verify-email#token=enlace-no-valido');
    await harness.navigateByUrl('/verify-email');
    http.expectOne('/api/auth/verify-email/preview').flush('', { status: 400, statusText: 'Bad Request' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('ha caducado o ya se ha utilizado');
    expect(harness.routeNativeElement!.querySelector('a[href="/resend-verification"]')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('a[href="/login"]')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    http.expectNone(() => true);
  });

  it('uses UTC when the browser omits its zone and keeps the activation token after a 422', async () => {
    const options = Intl.DateTimeFormat().resolvedOptions();
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...options, timeZone: '' });
    history.replaceState(null, '', '/verify-email#token=mismo-enlace');
    await harness.navigateByUrl('/verify-email');
    preview('mismo-enlace');
    fill('new-password', 'clave-de-prueba');
    fill('repeat-password', 'clave-de-prueba');
    submit();
    const first = http.expectOne('/api/auth/verify-email');
    expect(first.request.body).toEqual({ token: 'mismo-enlace', name: 'Sofía', newPassword: 'clave-de-prueba', timeZone: 'UTC' });
    first.flush('', { status: 422, statusText: 'Unprocessable Entity' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Puedes volver a intentarlo con este enlace');
    expect(location.hash).toBe('');
    fill('new-password', 'clave-corregida');
    fill('repeat-password', 'clave-corregida');
    submit();
    const retry = http.expectOne('/api/auth/verify-email');
    expect(retry.request.body).toEqual({ token: 'mismo-enlace', name: 'Sofía', newPassword: 'clave-corregida', timeZone: 'UTC' });
    retry.flush(null, { status: 200, statusText: 'OK' });
  });

  it.each([
    ['verify-email', 'a'.repeat(72), 'a'.repeat(73)],
    ['reset-password', 'a'.repeat(72), 'a'.repeat(73)],
    ['verify-email', '🔑'.repeat(18), '🔑'.repeat(18) + 'a'],
    ['reset-password', '🔑'.repeat(18), '🔑'.repeat(18) + 'a'],
  ])('accepts 72 UTF-8 bytes and blocks 73 for /%s', async (route, limit, tooLong) => {
    history.replaceState(null, '', '/' + route + '#token=token-de-prueba');
    await harness.navigateByUrl('/' + route);
    if (route === 'verify-email') preview('token-de-prueba');
    const url = '/api/auth/' + route;
    fill('new-password', 'a'.repeat(7));
    fill('repeat-password', 'a'.repeat(7));
    submit();
    expect(harness.routeNativeElement!.textContent).toContain('Utiliza al menos 8 caracteres.');
    http.expectNone(url);
    fill('new-password', tooLong);
    fill('repeat-password', tooLong);
    submit();
    expect(harness.routeNativeElement!.textContent).toContain('La contraseña supera los 72 bytes UTF-8.');
    http.expectNone(url);
    fill('new-password', limit);
    fill('repeat-password', limit);
    submit();
    const request = http.expectOne(url);
    expect(request.request.body.newPassword).toBe(limit);
    request.flush(null, { status: 200, statusText: 'OK' });
  });

  it('accepts another reset link in the same document and clears the fragment from the router URL', async () => {
    await harness.navigateByUrl('/reset-password');
    expect(harness.routeNativeElement!.textContent).toContain('El enlace no es válido');
    await harness.navigateByUrl('/reset-password#token=otro-enlace-de-prueba');
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/reset-password'));
    harness.detectChanges();
    fill('new-password', 'clave-de-prueba');
    fill('repeat-password', 'clave-de-prueba');
    submit();
    const request = http.expectOne('/api/auth/reset-password');
    expect(request.request.body).toEqual({ token: 'otro-enlace-de-prueba', newPassword: 'clave-de-prueba' });
    request.flush('', { status: 200, statusText: 'OK' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Contraseña actualizada');
    http.expectNone('/api/auth/login');
  });
});
