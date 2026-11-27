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
    fill('email', 'ana@example.invalid');
    fill('password', 'clave-de-prueba');
    submit();
    expect(harness.routeNativeElement!.querySelector<HTMLButtonElement>('[type=submit]')!.disabled).toBe(true);
    submit();
    const request = http.expectOne('/api/auth/login');
    request.flush({}, { status: 401, statusText: 'Unauthorized' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Correo o contraseña incorrectos.');
    expect(field('email').value).toBe('ana@example.invalid');
    expect(field('password').value).toBe('');
  });

  it('keeps registration separate from login when the server has already verified the account', async () => {
    await harness.navigateByUrl('/register');
    fill('name', 'Ana');
    fill('email', 'ana@example.invalid');
    fill('new-password', 'clave-de-prueba');
    submit();
    const request = http.expectOne('/api/auth/register');
    request.flush({
      id: 'host-1', name: 'Ana', email: 'ana@example.invalid', timeZone: 'UTC', emailVerified: true,
    }, { status: 201, statusText: 'Created' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Tu correo ya está verificado.');
    expect(TestBed.inject(AuthSession).user()).toBeNull();
    http.expectNone('/api/auth/login');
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

  it('refreshes the existing account after verification without creating a session', async () => {
    history.replaceState(null, '', '/verify-email#token=token-de-prueba');
    await harness.navigateByUrl('/verify-email');
    expect(location.hash).toBe('');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('button.primary')!.click();
    const request = http.expectOne('/api/auth/verify-email');
    expect(request.request.body).toEqual({ token: 'token-de-prueba' });
    request.flush('', { status: 200, statusText: 'OK' });
    http.expectOne('/api/auth/me').flush({
      id: 'host-1', name: 'Ana', email: 'ana@example.invalid', timeZone: 'UTC', emailVerified: true,
    });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Correo verificado');
    expect(harness.routeNativeElement!.querySelector('a.primary')?.getAttribute('href')).toBe('/profile');
    http.expectNone('/api/auth/login');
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
