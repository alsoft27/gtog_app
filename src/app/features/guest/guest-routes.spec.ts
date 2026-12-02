import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { provideApiHttp } from '../../core/http/api-xsrf';
import { AuthSession } from '../auth/auth-session';
import { GuestJoin } from './guest-join';
import { GuestMapProvider } from './guest-map-provider';
import { type PublicInvitation, type PublicJoinPreview } from './guest-model';

const guestApi = '/api/invitations/test-personal';
const joinApi = '/api/invitations/join/test-public';
const fixed: PublicInvitation = {
  title: 'Reunión de lectura', description: '<b>Descripción del evento</b>', guest: { name: 'Sofía' },
  status: 'PUBLISHED', modality: 'ONLINE', eventType: 'FIXED_DATE', startDate: '2028-05-21',
  timeZone: 'Europe/Madrid', canRespond: true, canChangeResponse: false, scheduleVersion: 0,
  responseOptions: [{ id: 'principal', label: 'Voy al debate' }, { id: 'tarde', label: 'Solo al coloquio' }],
  onlineAccessInfo: { platform: 'Zoom', linkVisibility: 'HOURS_BEFORE' },
};
const datePoll = {
  pollRevision: 7,
  candidateDates: [
    { id: 'mon', date: '2028-05-22', startTime: '00:00:00' },
    { id: 'tue', date: '2028-05-23', startTime: null },
  ],
};
const poll: PublicInvitation = { ...fixed, eventType: 'DATE_POLL', startDate: undefined, scheduleVersion: undefined, datePoll };
const joined = { invitationPath: '/r/test-personal' };
const join: PublicJoinPreview = {
  title: fixed.title, status: 'PUBLISHED', modality: 'ONLINE', eventType: 'FIXED_DATE', timeZone: 'Europe/Madrid',
  startDate: fixed.startDate, canJoin: true, alreadyJoined: false, onlineAccessInfo: { platform: 'Zoom' },
};
const answeredAt = '2028-05-11T04:30:00Z';

describe('public guest routes', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  const loadMap = vi.fn<GuestMapProvider['load']>();
  const root = () => harness.routeNativeElement!;

  beforeEach(async () => {
    loadMap.mockReset().mockResolvedValue({ kind: 'unconfigured' });
    TestBed.configureTestingModule({
      providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter(routes),
        { provide: GuestMapProvider, useValue: { load: loadMap } }],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    // Unrelated route scenarios still mount the independent wall.
    for (const request of http.match((req) => req.method === 'GET' && /^\/api\/invitations\/[^/]+\/comments$/.test(req.url))) {
      if (!request.cancelled) request.flush({ items: [], canPost: true, nextCursor: null });
    }
    http.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function get(url: string) {
    return vi.waitFor(() => http.expectOne({ method: 'GET', url }));
  }

  async function open(path: string, url: string, body: object, status = 200) {
    const navigation = harness.navigateByUrl(path);
    (await get(url)).flush(body, { status, statusText: status === 200 ? 'OK' : 'Not found' });
    await navigation;
    harness.detectChanges();
  }

  function invitation(value = fixed) {
    return open('/r/test-personal', guestApi, value);
  }

  function registration(value = join) {
    return open('/j/test-public', joinApi, value);
  }

  async function see(message: string) {
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().textContent).toContain(message);
    });
  }

  function press(label: string) {
    const button = [...root().querySelectorAll('button')].find((item) => item.textContent?.trim() === label);
    expect(button?.disabled).toBe(false);
    button!.click();
    harness.detectChanges();
  }

  function enter(selector: string, value: string) {
    const field = root().querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    harness.detectChanges();
  }

  function submit() {
    root().querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();
  }

  it('loads without a session bootstrap even for a signed-in host and paints the public shell', async () => {
    TestBed.inject(AuthSession).refresh().subscribe();
    http.expectOne('/api/auth/me').flush({
      id: 'host', name: 'PRIVATE HOST', email: 'host@example.invalid', timeZone: 'Europe/Madrid', emailVerified: true,
    });
    expect(TestBed.inject(AuthSession).user()?.name).toBe('PRIVATE HOST');
    await invitation();
    http.expectNone('/api/auth/me');
    (await get(guestApi + '/comments')).flush({ items: [], canPost: true, nextCursor: null });
    harness.detectChanges();
    expect(root().querySelector('gtog-event-wall textarea')).not.toBeNull();
    expect(root().textContent).toContain('Hola, Sofía');
    expect(root().textContent).toContain('<b>Descripción del evento</b>');
    expect(root().querySelector('b')).toBeNull();
    expect(root().textContent).not.toContain('PRIVATE HOST');
    expect(root().querySelector('nav')).toBeNull();
    expect(root().querySelector('img[alt^="GTog"]')).not.toBeNull();
    expect(root().querySelector('[aria-label="Tema oscuro"]')).not.toBeNull();
    expect(root().textContent).toContain('domingo, 21 de mayo de 2028');
    expect(root().textContent).not.toMatch(/00:00|\bFin\b/);
  });

  it.each([
    ['/r/test-personal', guestApi, 'Invitación no disponible'],
    ['/j/test-public', joinApi, 'Inscripción no disponible'],
  ])('uses the same generic 404 view for unknown and revoked links at %s', async (path, url, title) => {
    await open(path, url, { detail: 'PRIVATE TOKEN' }, 404);
    expect(root().textContent).toContain(title);
    expect(root().textContent).not.toContain('PRIVATE TOKEN');
    expect(root().querySelector('form')).toBeNull();
  });

  it('does not request the API for a malformed route token', async () => {
    await harness.navigateByUrl('/r/test%2Fprivate');
    await see('Invitación no disponible');
    http.expectNone(() => true);
  });

  it('joins once with credentials, validates the path and opens the returned invitation', async () => {
    await registration();
    expect(root().querySelector<HTMLSelectElement>('#guest-join-phone-country')?.value).toBe('ES');
    enter('#guest-join-name', '  Sofía  ');
    enter('#guest-join-phone', '+33 612345678');
    submit();
    submit();
    const write = http.expectOne({ method: 'POST', url: joinApi });
    expect(write.request.withCredentials).toBe(true);
    expect(write.request.headers.has('X-XSRF-TOKEN')).toBe(false);
    expect(write.request.body).toEqual({ name: 'Sofía', email: null, phone: '+33612345678' });
    expect(root().textContent).not.toContain('Inscripción realizada');
    write.flush(joined, { status: 201, statusText: 'Created' });
    (await get(guestApi)).flush(fixed);
    await see('Inscripción realizada');
    expect(TestBed.inject(Router).url).toBe('/r/test-personal');
  });

  it('does not offer another form when the server recognizes the cookie', async () => {
    const navigation = harness.navigateByUrl('/j/test-public');
    const request = await get(joinApi);
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.cache).toBe('no-store');
    request.flush({ ...join, canJoin: false, alreadyJoined: true, ...joined });
    await navigation;
    await see('Ver mi invitación');
    expect(root().querySelector('form')).toBeNull();
    expect(root().querySelector('a[href="/r/test-personal"]')).not.toBeNull();
  });

  it('honors canJoin=false with a neutral message until the server provides the reason', async () => {
    await registration({ ...join, canJoin: false });
    expect(root().querySelector('form')).toBeNull();
    expect(root().textContent).toContain('no se admiten nuevas inscripciones');
    expect(root().textContent).not.toContain('plazas');
  });

  it('lists public candidate dates without inventing hours and preserves explicit midnight', async () => {
    await registration({ ...join, eventType: 'DATE_POLL', startDate: undefined, datePoll });
    const candidates = root().querySelectorAll('.date-list li');
    expect(candidates).toHaveLength(2);
    expect(candidates[0].textContent).toContain('lunes, 22 de mayo de 2028 · 00:00:00');
    expect(candidates[1].textContent?.trim()).toBe('martes, 23 de mayo de 2028');
    expect(root().querySelector('input[type="time"]')).toBeNull();
  });

  it('refreshes after a full-capacity conflict and shows the recognized error code', async () => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).flush({ code: 'PUBLIC_LINK_FULL' }, { status: 409, statusText: 'Conflict' });
    (await get(joinApi)).flush({ ...join, canJoin: false });
    await see('Ya no quedan plazas disponibles.');
    expect(root().querySelector('form')).toBeNull();
  });

  it('rechecks after an uncertain registration and prevents a repeated POST in the same visit', async () => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).error(new ProgressEvent('error'));
    (await get(joinApi)).flush(join);
    await see('No se pudo confirmar la inscripción.');
    expect(root().querySelector('form')).toBeNull();
    await see('contacta con quien te envió el enlace');
    press('Volver a consultar');
    (await get(joinApi)).flush({ ...join, canJoin: false, alreadyJoined: true, ...joined });
    await see('Ver mi invitación');
    http.expectNone({ method: 'POST', url: joinApi });
  });

  it('distinguishes closed admission from an unconfirmed registration and retains entered details', async () => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    enter('#guest-join-email', 'sofia@example.invalid');
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).flush({}, { status: 408, statusText: 'Request Timeout' });
    (await get(joinApi)).flush({ ...join, canJoin: false });
    await see('En este momento no se admiten nuevas inscripciones.');
    await see('No se pudo confirmar la inscripción.');
    expect(root().querySelector('form')).toBeNull();
    expect(root().textContent).not.toContain('Volver a consultar');
    const component: GuestJoin = harness.routeDebugElement!.componentInstance;
    expect(component['form'].getRawValue()).toEqual({ name: 'Sofía', email: 'sofia@example.invalid', phone: '' });
    http.expectNone({ method: 'POST', url: joinApi });
  });

  it.each([
    ['HOURS_BEFORE', 'mientras no haya una fecha y hora de inicio definitivas'],
    ['ON_CONFIRMATION', 'Indicar tu disponibilidad en esta consulta no habilita el acceso'],
  ] as const)('explains unavailable meeting access for date polls with %s', async (linkVisibility, message) => {
    await invitation({ ...poll, onlineAccessInfo: { platform: 'Zoom', linkVisibility } });
    await see(message);
    expect(root().textContent).not.toContain('Acceder a la reunión');
  });

  it('rejects a cross-origin invitation path after registration', async () => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).flush(
      { invitationPath: '//example.invalid/r/test' }, { status: 201, statusText: 'Created' },
    );
    (await get(joinApi)).flush(join);
    await see('No se pudo confirmar la inscripción.');
    expect(TestBed.inject(Router).url).toBe('/j/test-public');
  });

  it('submits a custom fixed response, then restores it for editing only after server confirmation', async () => {
    await invitation();
    expect(root().textContent).toContain('Voy al debate');
    expect(root().querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBe(true);
    submit();
    http.expectNone({ method: 'PUT', url: guestApi + '/response' });
    const checkboxes = root().querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    checkboxes[1].click();
    await see('1 opción seleccionada');
    enter('#guest-response-email', 'sofia@example.invalid');
    submit();
    submit();
    const request = http.expectOne({ method: 'PUT', url: guestApi + '/response' });
    expect(request.request.headers.has('X-XSRF-TOKEN')).toBe(false);
    expect(request.request.body).toEqual({ responseOptionIds: ['tarde'], scheduleVersion: 0, email: 'sofia@example.invalid' });
    expect(root().textContent).not.toContain('Respuesta guardada.');
    request.flush({ ...fixed, canChangeResponse: true, myResponse: { responseOptionIds: ['tarde'], answeredAt } });
    await see('Respuesta guardada.');
    expect(root().querySelector('.summary')?.textContent).toContain('Solo al coloquio');
    expect(root().textContent).not.toContain('sofia@example.invalid');
    press('Cambiar mi respuesta');
    const choices = root().querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    expect(choices[1].checked).toBe(true);
    expect(root().querySelector('#guest-response-heading')?.closest('section')?.querySelector('textarea')).toBeNull();
    choices[0].click();
    choices[1].click();
    submit();
    const edited = http.expectOne({ method: 'PUT', url: guestApi + '/response' });
    expect(edited.request.body).toEqual({ responseOptionIds: ['principal'], scheduleVersion: 0 });
    edited.flush({ ...fixed, myResponse: { responseOptionIds: ['principal'], answeredAt }, canRespond: false });
    await see('Voy al debate');
    expect(root().textContent).not.toContain('Cambiar mi respuesta');
  });

  it('keeps a valid fixed selection after a network error and reloads without repeating the write', async () => {
    await invitation();
    root().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    submit();
    http.expectOne({ method: 'PUT', url: guestApi + '/response' }).error(new ProgressEvent('error'));
    (await get(guestApi)).flush(fixed);
    await see('No se pudo conectar');
    expect(root().querySelector<HTMLInputElement>('input[type=checkbox]')?.checked).toBe(true);
    http.expectNone({ method: 'PUT', url: guestApi + '/response' });
  });

  it('restores a multiple response from GET, preserves historical selections until save, and uses the returned meeting access', async () => {
    const snapshot: PublicInvitation = {
      ...fixed, canChangeResponse: true, onlineAccessInfo: { platform: 'Zoom', linkVisibility: 'ON_CONFIRMATION' },
      myResponse: { responseOptionIds: ['principal', 'historical', 'tarde'], answeredAt },
    };
    await invitation(snapshot);
    await see('Alguna opción de tu respuesta guardada ya no está disponible.');
    const displayed = () => [...root().querySelectorAll('.summary li')].map((node) => node.textContent);
    expect(displayed()).toEqual(['Voy al debate', 'Solo al coloquio']);
    expect(root().textContent).not.toContain('historical');
    expect(root().textContent).not.toContain('Acceder a la reunión');
    press('Cambiar mi respuesta');
    let options = root().querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    expect([...options].map(({ checked }) => checked)).toEqual([true, true]);
    await see('2 opciones seleccionadas');
    options[0].click();
    press('Cancelar edición');
    expect(displayed()).toEqual(['Voy al debate', 'Solo al coloquio']);
    http.expectNone({ method: 'PUT', url: guestApi + '/response' });

    press('Cambiar mi respuesta');
    options = root().querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    options[1].click();
    options[0].click();
    harness.detectChanges();
    expect(root().querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBe(true);
    options[0].click();
    options[1].click();
    harness.detectChanges();
    press('Enviar respuesta');
    const request = http.expectOne({ method: 'PUT', url: guestApi + '/response' });
    expect(request.request.body).toEqual({ responseOptionIds: ['principal', 'tarde'], scheduleVersion: 0 });
    request.flush({
      ...snapshot, canChangeResponse: false, myResponse: { responseOptionIds: ['tarde', 'principal'], answeredAt },
      onlineAccess: { url: 'https://meet.example.invalid/authorized' },
    });
    await see('Respuesta guardada.');
    expect(displayed()).toEqual(['Solo al coloquio', 'Voy al debate']);
    expect(root().textContent).not.toContain('ya no está disponible');
    expect(root().textContent).not.toContain('Cambiar mi respuesta');
    expect(root().querySelector('a[href="https://meet.example.invalid/authorized"]')).not.toBeNull();
  });

  it.each([
    [400, 'No se pudo guardar la selección'],
    [422, 'La respuesta no es válida'],
  ] as const)('shows a fixed-response HTTP %s without losing the selection or reporting success', async (status, message) => {
    await invitation();
    const options = root().querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    options[0].click();
    options[1].click();
    harness.detectChanges();
    press('Enviar respuesta');
    http.expectOne({ method: 'PUT', url: guestApi + '/response' }).flush({}, { status, statusText: 'Invalid selection' });
    if (status === 422) (await get(guestApi)).flush(fixed);
    await see(message);
    expect([...root().querySelectorAll<HTMLInputElement>('input[type=checkbox]')].map(({ checked }) => checked))
      .toEqual([true, true]);
    expect(root().textContent).not.toContain('Respuesta guardada.');
    http.expectNone({ method: 'PUT', url: guestApi + '/response' });
  });

  it('reloads a stale fixed schedule, clears the selection and waits for a new explicit response', async () => {
    await invitation({ ...fixed, scheduleVersion: 2 });
    root().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    harness.detectChanges();
    press('Enviar respuesta');
    const obsolete = http.expectOne({ method: 'PUT', url: guestApi + '/response' });
    expect(obsolete.request.body).toEqual({ responseOptionIds: ['principal'], scheduleVersion: 2 });
    obsolete.flush({ code: 'STALE_SCHEDULE' }, { status: 409, statusText: 'Conflict' });
    (await get(guestApi)).flush({ ...fixed, startDate: '2028-05-24', scheduleVersion: 3 });
    await see('El anfitrión ha cambiado la fecha o el horario del evento.');
    await see('miércoles, 24 de mayo de 2028');
    expect(root().querySelector<HTMLInputElement>('input[type=checkbox]')?.checked).toBe(false);
    expect(root().querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBe(true);
    http.expectNone({ method: 'PUT', url: guestApi + '/response' });
    root().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    harness.detectChanges();
    press('Enviar respuesta');
    const reviewed = http.expectOne({ method: 'PUT', url: guestApi + '/response' });
    expect(reviewed.request.body).toEqual({ responseOptionIds: ['principal'], scheduleVersion: 3 });
    reviewed.flush({ ...fixed, startDate: '2028-05-24', scheduleVersion: 3,
      myResponse: { responseOptionIds: ['principal'], answeredAt } });
    await see('Respuesta guardada.');
  });

  it('keeps the finished invitation wall active without response permission and does not expose it on registration', async () => {
    await registration();
    expect(root().querySelector('gtog-event-wall')).toBeNull();
    http.expectNone((req) => req.url.endsWith('/comments'));
    await invitation({ ...fixed, status: 'FINISHED', canRespond: false, canChangeResponse: false });
    (await get(guestApi + '/comments')).flush({ items: [], nextCursor: null, canPost: true });
    harness.detectChanges();
    expect(root().querySelector('gtog-event-wall textarea')).not.toBeNull();
    expect(root().textContent).toContain('Añadir a mi calendario');
    http.expectNone('/api/auth/me');
  });

  it('guards closed or cancelled invitations and permits ICS for a finished fixed event', async () => {
    await invitation({ ...fixed, status: 'CANCELLED', canRespond: false, cancellationReason: 'Cambio de planes' });
    (await get(guestApi + '/comments')).flush({ items: [], nextCursor: null, canPost: false });
    harness.detectChanges();
    expect(root().querySelector('gtog-event-wall')?.textContent).toContain('disponible únicamente para consulta');
    expect(root().textContent).toContain('Cambio de planes');
    expect(root().querySelector('form')).toBeNull();
    expect(root().textContent).not.toContain('Añadir a mi calendario');
    await open('/r/other-token', '/api/invitations/other-token', { ...fixed, status: 'FINISHED', canRespond: false });
    expect(root().textContent).toContain('El evento ha finalizado.');
    expect(root().textContent).toContain('Añadir a mi calendario');
    expect(root().textContent).not.toContain('Acceder a la reunión');
  });

  it('submits multiple candidate IDs and distinguishes no availability from a pending response', async () => {
    await invitation(poll);
    const boxes = root().querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    expect(boxes).toHaveLength(3);
    expect(boxes[2].checked).toBe(false);
    expect(boxes[0].parentElement?.textContent).toContain('00:00:00');
    expect(boxes[1].parentElement?.textContent).not.toContain('00:00');
    expect(root().textContent).not.toContain('Añadir a mi calendario');
    press('Guardar disponibilidad');
    await see('Selecciona alguna fecha');
    http.expectNone({ method: 'PUT', url: guestApi + '/availability' });
    boxes[0].click();
    boxes[1].click();
    harness.detectChanges();
    await see('2 fechas seleccionadas');
    press('Guardar disponibilidad');
    const change = http.expectOne({ method: 'PUT', url: guestApi + '/availability' });
    expect(change.request.body).toEqual({ candidateDateIds: ['mon', 'tue'], pollRevision: 7 });
    change.flush({
      ...poll, canChangeResponse: true, myAvailability: { candidateDateIds: ['mon', 'tue'], pollRevision: 7, answeredAt },
      pollResults: { pollRevision: 7, votes: [{ name: 'NOT FROM GET', answered: true, candidateDateIds: ['mon'] }] },
    });
    await see('Disponibilidad guardada.');
    expect(root().textContent).not.toContain('NOT FROM GET');
    expect(root().querySelector('.summary')?.textContent).toContain('martes');
    press('Cambiar mi respuesta');
    const newBoxes = root().querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    expect(newBoxes[0].checked && newBoxes[1].checked).toBe(true);
    newBoxes[2].click();
    harness.detectChanges();
    expect(newBoxes[0].checked || newBoxes[1].checked).toBe(false);
    press('Guardar disponibilidad');
    const none = http.expectOne({ method: 'PUT', url: guestApi + '/availability' });
    expect(none.request.body).toEqual({ candidateDateIds: [], pollRevision: 7 });
    none.flush({ ...poll, canRespond: false, myAvailability: { candidateDateIds: [], pollRevision: 7, answeredAt } });
    await see('Tu disponibilidad');
    expect(root().querySelector('.summary')?.textContent).toContain('Ninguna de las fechas');
  });

  it('reloads a poll revision conflict and asks the guest to review new choices', async () => {
    await invitation(poll);
    root().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    press('Guardar disponibilidad');
    http.expectOne({ method: 'PUT', url: guestApi + '/availability' }).flush({}, { status: 409, statusText: 'Conflict' });
    (await get(guestApi)).flush({ ...poll, datePoll: { ...datePoll, pollRevision: 8 } });
    await see('Las fechas propuestas han cambiado.');
    expect(root().querySelector<HTMLInputElement>('input[type=checkbox]')?.checked).toBe(false);
  });

  it('displays authorized GET results including pending votes and repeated names', async () => {
    await invitation({
      ...poll, canRespond: false,
      pollResults: { pollRevision: 7, votes: [
        { name: 'Nombre repetido', answered: true, candidateDateIds: ['mon', 'tue'] },
        { name: 'Nombre repetido', answered: true, candidateDateIds: [] },
        { name: 'Bruno', answered: false, candidateDateIds: [] },
      ] },
    });
    const results = root().querySelector('gtog-guest-poll-results')!;
    expect(results.textContent?.match(/33 %/g)).toHaveLength(2);
    expect(results.textContent?.match(/Mayor disponibilidad · empate/g)).toHaveLength(2);
    expect(results.querySelectorAll('tbody tr')).toHaveLength(3);
    press('Por persona');
    expect(results.textContent).toContain('Ninguna de las fechas');
    expect(results.textContent).toContain('Sin responder');
  });

  it('only shows a meeting link from the authorized projection and uses a safe destination', async () => {
    await invitation();
    expect(root().textContent).toContain('El enlace se mostrará cuando esté disponible');
    expect(root().textContent).not.toContain('Acceder a la reunión');
    press('Actualizar invitación');
    (await get(guestApi)).flush({ ...fixed, onlineAccess: { url: 'https://meet.example.invalid/room', password: 'autorizada' } });
    await see('Acceder a la reunión');
    const link = root().querySelector('a[href="https://meet.example.invalid/room"]');
    expect(link?.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(root().textContent).toContain('autorizada');
    press('Actualizar invitación');
    (await get(guestApi)).flush({ ...fixed, onlineAccess: { url: 'javascript:alert(1)' } });
    await see('El enlace de acceso no está disponible.');
    expect(root().querySelector('a[href*="javascript"]')).toBeNull();
  });

  it('downloads the server ICS and refreshes the invitation on a calendar conflict', async () => {
    await invitation();
    const create = vi.fn().mockReturnValue('blob:fixture');
    const revoke = vi.fn();
    vi.stubGlobal('URL', class extends URL {
      static override createObjectURL = create;
      static override revokeObjectURL = revoke;
    });
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    press('Añadir a mi calendario (.ics)');
    const calendar = http.expectOne({ method: 'GET', url: guestApi + '/calendar' });
    expect(calendar.request.responseType).toBe('blob');
    const file = new Blob(['BEGIN:VCALENDAR'], { type: 'text/calendar' });
    calendar.flush(file);
    expect(create).toHaveBeenCalledWith(file);
    expect((clicked.mock.instances[0] as HTMLAnchorElement).download).toBe('event.ics');
    harness.detectChanges();
    press('Añadir a mi calendario (.ics)');
    http.expectOne({ method: 'GET', url: guestApi + '/calendar' }).flush(new Blob(['{}']), { status: 409, statusText: 'Conflict' });
    await see('No se pudo descargar el calendario');
    (await get(guestApi)).flush({ ...fixed, status: 'CANCELLED', canRespond: false });
    await see('El evento ha sido cancelado.');
  });

  it('leaves venue text and response actions available if the map provider fails', async () => {
    loadMap.mockResolvedValue({ kind: 'error' });
    await invitation({
      ...fixed, modality: 'IN_PERSON', venue: { placeName: 'Biblioteca', address: 'Calle Mayor 10', directions: 'Puerta lateral' },
    });
    expect(loadMap).not.toHaveBeenCalled();
    press('Ver mapa');
    await see('El mapa no está disponible');
    expect(root().textContent).toContain('Calle Mayor 10');
    expect(root().textContent).toContain('Puerta lateral');
    expect(root().textContent).toContain('Enviar respuesta');
    expect(root().querySelector('img[alt="Mapa del lugar del evento"]')).toBeNull();
  });

  it('loads the map only on request, presents a private directions link and releases the image on exit', async () => {
    const image = new Blob(['map'], { type: 'image/png' });
    const create = vi.fn().mockReturnValue('blob:map-fixture');
    const revoke = vi.fn();
    vi.stubGlobal('URL', class extends URL {
      static override createObjectURL = create;
      static override revokeObjectURL = revoke;
    });
    loadMap.mockResolvedValue({ kind: 'found', precision: 'reliable', image, directions: 'https://maps.apple.com/directions?destination=40,-3' });
    await invitation({ ...fixed, modality: 'IN_PERSON', venue: { placeName: 'Biblioteca', address: 'Calle Mayor 10' } });
    expect(loadMap).not.toHaveBeenCalled();
    press('Ver mapa');
    await see('Cómo llegar');
    expect(create).toHaveBeenCalledWith(image);
    expect(root().querySelector('img[alt="Mapa del lugar del evento"]')?.getAttribute('src')).toBe('blob:map-fixture');
    expect(root().querySelector('a[href^="https://maps.apple.com"]')?.getAttribute('referrerpolicy')).toBe('no-referrer');
    await registration();
    expect(revoke).toHaveBeenCalledWith('blob:map-fixture');
  });
  it('labels approximate locations, keeps the original directions visible and hides the navigation link', async () => {
    const image = new Blob(['map'], { type: 'image/png' });
    vi.stubGlobal('URL', class extends URL {
      static override createObjectURL = vi.fn().mockReturnValue('blob:approximate-map');
      static override revokeObjectURL = vi.fn();
    });
    loadMap.mockResolvedValue({ kind: 'found', precision: 'approximate', image, directions: null });
    await invitation({ ...fixed, modality: 'IN_PERSON', venue: {
      placeName: 'Biblioteca', address: 'Calle Mayor 10', directions: 'Puerta lateral',
    } });
    press('Ver mapa');
    await see('Ubicación aproximada.');
    expect(root().textContent).toContain('Calle Mayor 10');
    expect(root().textContent).toContain('Puerta lateral');
    expect(root().textContent).not.toContain('Cómo llegar');
    expect(root().querySelector('img[alt="Mapa aproximado de la zona del evento"]')).not.toBeNull();
  });

});
