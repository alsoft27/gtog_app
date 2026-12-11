import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { provideApiHttp } from '../../core/http/api-xsrf';
import { type PublicInvitation } from '../guest/guest-model';
import { type ParticipationSummary } from './participations-api';

const account = { id: 'guest', name: 'Sofía', email: 'sofia@example.invalid', timeZone: 'Europe/Madrid', emailVerified: true };
const answeredAt = '2028-05-21T11:00:00Z';
const invitation: PublicInvitation = {
  title: 'Reunión de lectura', guest: { name: account.name }, status: 'PUBLISHED',
  eventType: 'FIXED_DATE', modality: 'IN_PERSON', timeZone: account.timeZone,
  startDate: '2028-06-01', startTime: '10:00:00', scheduleVersion: 2,
  canRespond: true, canChangeResponse: true, responseOptions: [
    { id: 'no', label: 'No puedo asistir' }, { id: 'notes', label: 'Quiero las notas' },
  ], myResponse: { responseOptionIds: ['no', 'notes'], answeredAt },
};
const fixed: ParticipationSummary = {
  ...invitation, eventId: 'fixed', hostName: 'Elena', responseStatus: 'ANSWERED',
};
const datePoll = { pollRevision: 3, candidateDates: [{ id: 'one', date: '2028-06-01', startTime: null }] };
const poll: ParticipationSummary = {
  eventId: 'poll', title: 'Consulta de fechas', hostName: null, status: 'FINISHED', eventType: 'DATE_POLL',
  modality: 'ONLINE', timeZone: account.timeZone, datePoll, responseStatus: 'ANSWERED',
  myAvailability: { candidateDateIds: [], pollRevision: 3, answeredAt }, canRespond: false, canChangeResponse: false,
};
const base = '/api/participations';
const detail = base + '/fixed';

describe('authenticated participation routes', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    document.cookie = 'XSRF-TOKEN=participation-test; Path=/';
    TestBed.configureTestingModule({ providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter(routes)] });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    http.verify();
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const root = () => harness.routeNativeElement!;
  const get = (url: string) => vi.waitFor(() => http.expectOne({ method: 'GET', url }));

  async function open(path: string) {
    const navigation = harness.navigateByUrl(path);
    (await get('/api/auth/me')).flush(account);
    await navigation;
    harness.detectChanges();
  }

  async function see(text: string) {
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().textContent).toContain(text);
    });
  }

  function press(label: string) {
    const button = [...root().querySelectorAll('button')].find((item) => item.textContent?.trim() === label);
    expect(button?.disabled).toBe(false);
    button!.click();
    harness.detectChanges();
  }

  it('opens Organizo by default and loads Participo only when selected', async () => {
    await open('/events');
    (await get('/api/events')).flush([]);
    await see('Todavía no tienes eventos');
    http.expectNone(base);
    root().querySelector<HTMLAnchorElement>('a[href="/events?tab=participo"]')!.click();
    (await get(base)).flush([]);
    await see('Todavía no tienes participaciones');
    expect(root().querySelector('a[href="/events/new"]')).not.toBeNull();
    expect(root().querySelector('.dashboard-tabs a[aria-current="page"]')?.textContent).toContain('Participo');
  });

  it('shows only listed participations and supports status filters and empty results', async () => {
    await open('/events?tab=participo');
    (await get(base)).flush([fixed, poll, {
      ...fixed, eventId: 'cancelled', title: 'Encuentro cancelado', status: 'CANCELLED', hostName: null,
      responseStatus: 'PENDING', myResponse: null, canRespond: false, canChangeResponse: false,
    }]);
    await see('Anfitrión: Elena');
    await see('No puedo asistir');
    await see('Quiero las notas');
    await see('Ninguna de las fechas');
    await see('Pendiente de responder');
    expect(root().querySelectorAll('article')).toHaveLength(3);
    expect(root().textContent).not.toContain('null');
    expect(root().querySelector('[aria-label="Eliminar evento"], gtog-event-delete-dialog')).toBeNull();
    expect(root().querySelector('a[href="/participations/fixed"]')).not.toBeNull();
    press('Finalizados');
    await see('Consulta de fechas');
    expect(root().querySelectorAll('article')).toHaveLength(1);
    press('Cancelados');
    await see('Encuentro cancelado');
    press('Publicados');
    const search = root().querySelector<HTMLInputElement>('#event-search')!;
    search.value = 'inexistente';
    search.dispatchEvent(new Event('input'));
    await see('No hay participaciones que coincidan');
    http.expectNone('/api/events');
  });

  it('edits the detail, downloads a permitted calendar and lists the latest response on return', async () => {
    await open('/participations/fixed');
    (await get(detail)).flush({ eventId: 'fixed', hostName: 'Elena', invitation, canDownloadCalendar: true });
    (await get(detail + '/comments')).flush({ items: [], nextCursor: null, canPost: true });
    await see('No puedo asistir');
    expect(root().querySelector('[aria-label="Eliminar evento"], gtog-event-delete-dialog')).toBeNull();
    press('Cambiar mi respuesta');
    expect(root().querySelector('#guest-response-email')).toBeNull();
    root().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    harness.detectChanges();
    press('Enviar respuesta');
    const response = http.expectOne({ method: 'PUT', url: detail + '/response' });
    expect(response.request.body).toEqual({ scheduleVersion: 2, responseOptionIds: ['notes'] });
    expect(response.request.headers.get('X-XSRF-TOKEN')).toBe('participation-test');
    const updated = { ...invitation, myResponse: { responseOptionIds: ['notes'], answeredAt } };
    response.flush({ eventId: 'fixed', hostName: 'Elena', invitation: updated, canDownloadCalendar: true });
    await see('Respuesta guardada.');

    const create = vi.fn().mockReturnValue('blob:fixture');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: create, revokeObjectURL: revoke }));
    const anchor = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    press('Añadir a mi calendario (.ics)');
    const calendar = await get(detail + '/calendar');
    expect(calendar.request.responseType).toBe('blob');
    calendar.flush(new Blob(['BEGIN:VCALENDAR'], { type: 'text/calendar' }));
    expect(create).toHaveBeenCalledOnce();
    expect(anchor).toHaveBeenCalledOnce();
    anchor.mockRestore();

    root().querySelector<HTMLAnchorElement>('a[href="/events?tab=participo"]')!.click();
    (await get('/api/auth/me')).flush(account);
    (await get(base)).flush([{ ...fixed, myResponse: updated.myResponse }]);
    await see('Quiero las notas');
    expect(root().textContent).not.toContain('No puedo asistir');
    expect(revoke).toHaveBeenCalledWith('blob:fixture');
    http.expectNone((request) => request.url.startsWith('/api/invitations/'));
  });

  it('refreshes a stale poll before an explicit empty response and uses calendar permission from the server', async () => {
    await open('/participations/poll');
    const url = base + '/poll';
    const projection: PublicInvitation = {
      ...invitation, eventType: 'DATE_POLL', datePoll, myResponse: undefined, canChangeResponse: false,
    };
    (await get(url)).flush({ eventId: 'poll', hostName: null, invitation: projection, canDownloadCalendar: false });
    (await get(url + '/comments')).flush({ items: [], nextCursor: null, canPost: true });
    await see('Ninguna de las fechas');
    const chooseNone = () => {
      root().querySelectorAll<HTMLInputElement>('input[type=checkbox]')[1].click();
      harness.detectChanges();
      press('Guardar disponibilidad');
      return http.expectOne({ method: 'PUT', url: url + '/response' });
    };
    const stale = chooseNone();
    expect(stale.request.body).toEqual({ pollRevision: 3, candidateDateIds: [] });
    stale.flush({ code: 'STALE_POLL_REVISION' }, { status: 409, statusText: 'Conflict' });
    const newPoll = { ...datePoll, pollRevision: 4 };
    (await get(url)).flush({ eventId: 'poll', hostName: null, invitation: { ...projection, datePoll: newPoll }, canDownloadCalendar: false });
    await see('Las fechas propuestas han cambiado.');
    expect(root().querySelectorAll<HTMLInputElement>('input[type=checkbox]')[1].checked).toBe(false);
    http.expectNone({ method: 'PUT', url: url + '/response' });
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().querySelector<HTMLFieldSetElement>('gtog-guest-response-selection fieldset')?.disabled).toBe(false);
    });
    const reviewed = chooseNone();
    expect(reviewed.request.body).toEqual({ pollRevision: 4, candidateDateIds: [] });
    reviewed.flush({ eventId: 'poll', hostName: null, canDownloadCalendar: false, invitation: {
      ...projection, datePoll: newPoll, myAvailability: { pollRevision: 4, candidateDateIds: [], answeredAt },
    } });
    await see('Tu disponibilidad');
    expect(root().textContent).not.toContain('Añadir a mi calendario');
  });

  it('returns to login on an expired authenticated session', async () => {
    await open('/events?tab=participo');
    (await get(base)).flush({}, { status: 401, statusText: 'Unauthorized' });
    await see('Tu sesión ha caducado');
    expect(TestBed.inject(Router).url).toBe('/login?sesion=caducada');
  });
});
