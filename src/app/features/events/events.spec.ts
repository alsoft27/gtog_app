import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { provideApiHttp } from '../../core/http/api-xsrf';
import { EventsApi } from './events-api';

const verified = {
  id: 'host-1', name: 'Ana', email: 'ana@example.invalid', timeZone: 'Europe/Madrid', emailVerified: true,
};
const poll = {
  id: 'consulta', title: 'Encuentro en Ávila', status: 'PUBLISHED', modality: 'ONLINE', eventType: 'DATE_POLL',
  startsAt: null, totalGuests: 8, answered: 5, pending: 3, attending: 0,
};
const fixed = {
  id: 'definida', title: '<img src=x> Cena', status: 'CANCELLED', modality: 'IN_PERSON', eventType: 'FIXED_DATE',
  startsAt: '2027-10-31T02:30', totalGuests: 10, answered: 5, pending: 5, attending: 4,
};
const pollDetail = {
  id: poll.id, title: poll.title, status: poll.status, modality: poll.modality, eventType: poll.eventType,
  timeZone: 'Europe/Madrid', startsAt: null, endsAt: null, responseOptions: [],
  datePoll: {
    pollRevision: 4,
    candidateDates: [
      { id: 'date-2', date: '2027-06-10', startTime: null },
      { id: 'date-1', date: '2027-06-20', startTime: '14:00' },
    ],
  },
  onlineAccess: { platform: 'Meet', password: 'secreto-de-prueba' },
};

describe('host event routes', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter(routes)] });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  async function go(path: string, account = verified) {
    const navigation = harness.navigateByUrl(path);
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(account));
    await navigation;
  }

  function current(): HTMLElement {
    return harness.routeNativeElement!;
  }

  it('sends anonymous entry to login without fetching event data', async () => {
    const navigation = harness.navigateByUrl('/');
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush({}, {
      status: 401, statusText: 'Unauthorized',
    }));
    await navigation;
    expect(TestBed.inject(Router).url).toBe('/login');
    http.expectNone('/api/events');
  });

  it('opens the dashboard after successful login', async () => {
    document.cookie = 'XSRF-TOKEN=prueba; Path=/';
    try {
      await harness.navigateByUrl('/login');
      for (const [id, value] of [['email', verified.email], ['password', 'clave-de-prueba']]) {
        const input = current().querySelector<HTMLInputElement>('#' + id)!;
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      current().querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      http.expectOne({ url: '/api/auth/login', method: 'POST' }).flush(verified);
      await vi.waitFor(() => http.expectOne('/api/auth/me').flush(verified));
      await vi.waitFor(() => http.expectOne('/api/events').flush([]));
      expect(TestBed.inject(Router).url).toBe('/events');
      harness.detectChanges();
      expect(current().textContent).toContain('Todavía no tienes eventos.');
    } finally {
      document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
    }
  });

  it('lists host events, applies local filters and never renders untrusted title HTML', async () => {
    await go('/');
    expect(TestBed.inject(Router).url).toBe('/events');
    expect(current().textContent).toContain('Cargando eventos');
    const list = http.expectOne({ method: 'GET', url: '/api/events' });
    expect(list.request.cache).toBe('no-store');
    expect(list.request.headers.has('X-XSRF-TOKEN')).toBe(false);
    list.flush([poll, fixed]);
    harness.detectChanges();
    expect(current().querySelectorAll('article')).toHaveLength(2);
    expect(current().querySelectorAll('article img')).toHaveLength(0);
    expect(current().textContent).toContain('<img src=x> Cena');
    expect(current().querySelector('article')!.textContent).not.toContain('confirmados');
    expect(current().textContent).toContain('2027-10-31 · 02:30');
    expect(current().querySelectorAll('.stat strong')[2].textContent).toBe('18');

    const search = current().querySelector<HTMLInputElement>('#event-search')!;
    search.value = 'avila';
    search.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(current().querySelectorAll('article')).toHaveLength(1);
    expect(current().textContent).toContain('Encuentro en Ávila');
    search.value = 'consulta que no existe';
    search.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(current().textContent).toContain('No hay eventos que coincidan con los filtros.');
    http.expectNone('/api/events');
  });

  it('retries a failed list and shows a separate empty state', async () => {
    await go('/events');
    http.expectOne('/api/events').flush({}, { status: 500, statusText: 'Internal Server Error' });
    harness.detectChanges();
    expect(current().textContent).toContain('No se pudieron cargar');
    const retry = [...current().querySelectorAll('button')].find((button) => button.textContent === 'Reintentar')!;
    retry.click();
    http.expectOne('/api/events').flush([]);
    harness.detectChanges();
    expect(current().textContent).toContain('Todavía no tienes eventos.');
  });

  it('loads a poll detail via its own read and renders candidates without meeting credentials', async () => {
    await go('/events/consulta');
    http.expectOne({ method: 'GET', url: '/api/events/consulta' }).flush(pollDetail);
    harness.detectChanges();
    expect(current().textContent).toContain('Fechas propuestas');
    expect(current().textContent).toContain('Sin hora');
    expect(current().textContent).toContain('Meet');
    expect(current().textContent).not.toContain('secreto-de-prueba');
    expect(current().querySelector('a[href="/events/consulta/manage"]')).not.toBeNull();
    http.expectNone('/api/events');
  });

  it('treats own missing or inaccessible detail as a generic 404', async () => {
    await go('/events/desconocido');
    http.expectOne('/api/events/desconocido').flush({ detail: 'Información interna' }, {
      status: 404, statusText: 'Not Found',
    });
    harness.detectChanges();
    expect(current().textContent).toContain('Evento no disponible');
    expect(current().textContent).not.toContain('Información interna');
  });

  it('sends a host whose session has expired back to login on a list 401', async () => {
    await go('/events');
    http.expectOne('/api/events').flush({}, { status: 401, statusText: 'Unauthorized' });
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/login?sesion=caducada'));
  });

  it('uses the reserved creation route without writes and redirects an unverified account to verification', async () => {
    await go('/events/new');
    expect(current().textContent).toContain('La creación de eventos se incorporará');
    const unverified = { ...verified, emailVerified: false };
    await go('/events', unverified);
    http.expectOne('/api/events').flush([]);
    const creation = harness.navigateByUrl('/events/new');
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(unverified));
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(unverified));
    await creation;
    expect(TestBed.inject(Router).url).toBe('/profile?verificar=1');
    expect(current().textContent).toContain('Verifica tu correo');
    http.expectNone((request) => request.method !== 'GET');
  });

  it('encodes detail identifiers and rejects successful responses with the wrong identity', async () => {
    const result = firstValueFrom(TestBed.inject(EventsApi).detail('otra/consulta'));
    http.expectOne('/api/events/otra%2Fconsulta').flush(pollDetail);
    await expect(result).rejects.toThrow('Respuesta de eventos inesperada');
  });
});
