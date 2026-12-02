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
  totalGuests: 8, answered: 5, pending: 3, attending: 0,
};
const fixed = {
  id: 'definida', title: '<img src=x> Cena', status: 'CANCELLED', modality: 'IN_PERSON', eventType: 'FIXED_DATE',
  startDate: '2027-10-31', startTime: '02:30', startsAt: '2027-10-31T02:30',
  totalGuests: 10, answered: 5, pending: 5, attending: 4,
};
const pollDetail = {
  id: poll.id, title: poll.title, status: poll.status, modality: poll.modality, eventType: poll.eventType,
  timeZone: 'Europe/Madrid', responseOptions: [],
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

  afterEach(() => {
    // Unrelated route scenarios still mount the independent wall.
    for (const request of http.match((req) => req.method === 'GET' && /^\/api\/events\/[^/]+\/comments$/.test(req.url))) {
      if (!request.cancelled) request.flush({ items: [], canPost: true, nextCursor: null });
    }
    http.verify();
  });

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

  it('renders a date-only card and detail and omits the end when it is absent', async () => {
    const partial = { ...fixed, startDate: '2027-10-30', startTime: undefined, startsAt: null, status: 'PUBLISHED' };
    await go('/events');
    http.expectOne('/api/events').flush([partial]);
    harness.detectChanges();
    expect(current().querySelector('.event-date')?.textContent?.trim()).toBe('2027-10-30');

    await go('/events/definida');
    http.expectOne('/api/events/definida').flush({
      ...partial, timeZone: 'Europe/Madrid', endsAt: null, responseOptions: [],
      responseDeadline: '2027-10-29T12:00',
    });
    http.expectOne('/api/events/definida/guests').flush([]);
    harness.detectChanges();
    const entries = [...current().querySelectorAll('dt')];
    expect(entries.find((entry) => entry.textContent === 'Inicio')?.nextElementSibling?.textContent).toBe('2027-10-30');
    expect(entries.some((entry) => entry.textContent === 'Fin')).toBe(false);
    expect(current().textContent).toContain('Publicado');
    expect(current().textContent).not.toContain('00:00');
  });

  it('shows midnight when explicit and preserves the date of an end with no time', async () => {
    await go('/events/definida');
    http.expectOne('/api/events/definida').flush({
      ...fixed, startTime: '00:00:00', startsAt: '2027-10-31T00:00:00', endDate: '2027-11-01', endsAt: null,
      timeZone: 'Europe/Madrid', responseOptions: [],
    });
    http.expectOne('/api/events/definida/guests').flush([]);
    harness.detectChanges();
    const entries = [...current().querySelectorAll('dt')];
    expect(entries.find((entry) => entry.textContent === 'Inicio')?.nextElementSibling?.textContent).toBe('2027-10-31 · 00:00:00');
    expect(entries.find((entry) => entry.textContent === 'Fin')?.nextElementSibling?.textContent).toBe('2027-11-01');
  });

  it('loads a poll detail via its own read and renders candidates without meeting credentials', async () => {
    await go('/events/consulta');
    http.expectOne({ method: 'GET', url: '/api/events/consulta' }).flush(pollDetail);
    http.expectOne('/api/events/consulta/guests').flush([]);
    harness.detectChanges();
    expect(current().textContent).toContain('Fechas propuestas');
    expect(current().querySelectorAll('.candidate-time')).toHaveLength(1);
    expect(current().textContent).toContain('Meet');
    expect(current().querySelector('gtog-platform-identity img')?.getAttribute('src')).toBe('brand/platforms/other.svg');
    expect(current().textContent).not.toContain('secreto-de-prueba');
    expect(current().querySelector('a[href="/events/consulta/manage"]')).not.toBeNull();
    http.expectNone('/api/events');
  });

  it('loads real guests, the quota and the published public link through the existing reads', async () => {
    await go('/events/consulta');
    http.expectOne('/api/events/consulta').flush({ ...pollDetail, publicInvitationEnabled: true });
    harness.detectChanges();
    expect(current().querySelector('h1')?.textContent).toBe(poll.title);
    expect(current().textContent).toContain('Cargando invitados');
    expect(current().textContent).toContain('Consultando el enlace público');
    const guests = http.expectOne({ method: 'GET', url: '/api/events/consulta/guests' });
    expect(guests.request.cache).toBe('no-store');
    guests.flush([
      { id: 'guest-a', name: 'Eva Martínez', email: 'eva@example.invalid', phoneE164: '+34600000000', invitationPath: '/r/personal' },
    ]);
    const dashboard = http.expectOne({ method: 'GET', url: '/api/events/consulta/dashboard' });
    expect(dashboard.request.cache).toBe('no-store');
    dashboard.flush({ publicInvitation: { limit: 27 } });
    http.expectOne({ method: 'GET', url: '/api/events/consulta/public-invitation' }).flush({ enabled: true, path: '/j/registro' });
    harness.detectChanges();
    expect(current().querySelector('.count')?.textContent).toBe('1');
    expect(current().querySelector('.avatar')?.textContent).toBe('EM');
    expect(current().textContent).toContain('eva@example.invalid');
    expect(current().textContent).toContain('+34600000000');
    expect(current().textContent).not.toContain('/r/personal');
    expect(current().textContent).toContain('27 invitados');
    expect(current().textContent).toContain(location.origin + '/j/registro');
  });

  it('preserves the draft action and only reads the quota for enabled draft registration', async () => {
    await go('/events/consulta');
    http.expectOne('/api/events/consulta').flush({ ...pollDetail, status: 'DRAFT', publicInvitationEnabled: true });
    http.expectOne('/api/events/consulta/guests').flush([]);
    http.expectOne('/api/events/consulta/dashboard').flush({ publicInvitation: { limit: 12 } });
    harness.detectChanges();
    expect(current().textContent).toContain('Borrador');
    expect(current().textContent).toContain('El enlace de inscripción estará disponible tras publicar el evento.');
    expect(current().querySelector('a[href="/events/consulta/edit-draft"]')).not.toBeNull();
    http.expectNone('/api/events/consulta/public-invitation');
  });

  it('keeps the detail visible on a guest read error and handles a missing published link', async () => {
    await go('/events/consulta');
    http.expectOne('/api/events/consulta').flush({ ...pollDetail, publicInvitationEnabled: true });
    http.expectOne('/api/events/consulta/guests').flush({}, { status: 500, statusText: 'Internal Server Error' });
    http.expectOne('/api/events/consulta/dashboard').flush({ publicInvitation: { limit: 20 } });
    http.expectOne('/api/events/consulta/public-invitation').flush({ enabled: true, path: null });
    harness.detectChanges();
    expect(current().querySelector('h1')?.textContent).toBe(poll.title);
    expect(current().textContent).toContain('No se pudieron consultar los invitados.');
    expect(current().textContent).not.toContain('Aún no hay invitados añadidos.');
    expect(current().textContent).toContain('El enlace público no está disponible.');
  });

  it('preserves the cancellation reason and does not read or offer the public link for a closed event', async () => {
    await go('/events/consulta');
    http.expectOne('/api/events/consulta').flush({
      ...pollDetail, status: 'CANCELLED', cancellationReason: 'Cambio de planes', publicInvitationEnabled: true,
    });
    http.expectOne('/api/events/consulta/guests').flush([]);
    harness.detectChanges();
    expect(current().textContent).toContain('Cancelado');
    expect(current().textContent).toContain('Cambio de planes');
    expect(current().textContent).toContain('Inscripción pública cerrada');
    expect(current().querySelector('a[href="/events/consulta/manage"]')).toBeNull();
    http.expectNone('/api/events/consulta/public-invitation');
  });

  it('keeps the host actions available if the draft wall cannot load', async () => {
    await go('/events/consulta');
    http.expectOne('/api/events/consulta').flush({ ...pollDetail, status: 'DRAFT' });
    http.expectOne('/api/events/consulta/guests').flush([]);
    harness.detectChanges();
    http.expectOne({ method: 'GET', url: '/api/events/consulta/comments' })
      .flush({}, { status: 500, statusText: 'Error' });
    harness.detectChanges();
    expect(current().querySelector('gtog-event-wall')?.textContent).toContain('No se pudo cargar el muro');
    expect(current().textContent).toContain('Continuar borrador');
  });

  it('treats own missing or inaccessible detail as a generic 404', async () => {
    await go('/events/desconocido');
    http.expectOne('/api/events/desconocido').flush({ detail: 'Información interna' }, {
      status: 404, statusText: 'Not Found',
    });
    harness.detectChanges();
    expect(current().textContent).toContain('Evento no disponible');
    expect(current().textContent).not.toContain('Información interna');
    http.expectNone('/api/events/desconocido/guests');
  });

  it('sends a host whose session has expired back to login on a list 401', async () => {
    await go('/events');
    http.expectOne('/api/events').flush({}, { status: 401, statusText: 'Unauthorized' });
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/login?sesion=caducada'));
  });

  it('opens the creation form without writes and redirects an unverified account to verification', async () => {
    await go('/events/new');
    expect(current().textContent).toContain('Configura tu evento');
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
