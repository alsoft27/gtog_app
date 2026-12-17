import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { provideApiHttp } from '../../core/http/api-xsrf';
import { type AuthUserResponse } from '../auth/auth-api';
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
const fixedSelection = { scheduleVersion: 0, responseOptionIds: ['principal'] };
const joined = { invitationPath: '/r/test-personal', response: { responseOptionIds: ['principal'] } };
const account: AuthUserResponse = {
  id: 'guest', name: 'Sofía', email: 'sofia@example.invalid', timeZone: 'Europe/Madrid', emailVerified: true,
};
const join: PublicJoinPreview = {
  title: fixed.title, status: 'PUBLISHED', modality: 'ONLINE', eventType: 'FIXED_DATE', timeZone: 'Europe/Madrid',
  startDate: fixed.startDate, canJoin: true, acceptsResponses: true, alreadyJoined: false, scheduleVersion: 0, responseOptions: fixed.responseOptions, onlineAccessInfo: { platform: 'Zoom' },
};
const answeredAt = '2028-05-11T04:30:00Z';

describe('public guest routes', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  const loadMap = vi.fn<GuestMapProvider['load']>();
  const root = () => harness.routeNativeElement!;

  beforeEach(async () => {
    document.cookie = 'XSRF-TOKEN=guest-test; Path=/';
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
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
    http.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function get(url: string) {
    return vi.waitFor(() => http.expectOne({ method: 'GET', url }));
  }

  async function open(path: string, url: string, body: object, status = 200, user?: AuthUserResponse) {
    const navigation = harness.navigateByUrl(path);
    (await get(url)).flush(body, { status, statusText: status === 200 ? 'OK' : 'Not found' });
    await navigation;
    harness.detectChanges();
    finishSession(user);
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().textContent).not.toContain('Comprobando tu sesión…');
    });
  }

  function finishSession(user?: AuthUserResponse) {
    for (const request of http.match('/api/auth/me')) {
      if (user) request.flush(user);
      else request.flush({}, { status: 401, statusText: 'Unauthorized' });
    }
    harness.detectChanges();
  }

  function tick(index = 0) {
    root().querySelectorAll<HTMLInputElement>('input[type=checkbox]')[index].click();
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

  function statusBeforeDetails(title: string) {
    const status = root().querySelector('gtog-guest-response-status')!;
    const primaryHeading = status.querySelector('h1')!;
    const details = status.querySelector('gtog-guest-event-header.compact')!;
    expect(primaryHeading.textContent).toBe(title);
    expect(details.querySelector('h2')?.textContent).toBe('Detalles del evento');
    expect(details.textContent).toContain(fixed.title);
    expect(primaryHeading.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    return { status, details };
  }

  function press(label: string) {
    harness.detectChanges();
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

  it('shows the signed-in identity in a public invitation and keeps the public shell', async () => {
    await open('/r/test-personal', guestApi, fixed, 200, account);
    const wall = await get(guestApi + '/comments');
    expect(wall.request.withCredentials).toBe(true);
    wall.flush({ items: [], canPost: true, nextCursor: null });
    await see('Participas como Sofía');
    expect(root().querySelector('#guest-response-email')).toBeNull();
    expect(root().querySelector('gtog-event-wall textarea')).not.toBeNull();
    expect(root().textContent).toContain('<b>Descripción del evento</b>');
    expect(root().querySelector('b')).toBeNull();
    expect(root().querySelector('nav')).toBeNull();
    expect(root().querySelector('img[alt^="GTog"]')).not.toBeNull();
    expect(root().querySelector('[aria-label="Tema oscuro"]')).not.toBeNull();
    expect(root().textContent).toContain('domingo, 21 de mayo de 2028');
    expect(root().textContent).not.toMatch(/00:00|Fin/);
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
    finishSession();
    http.expectNone((req) => req.url.startsWith('/api/invitations/'));
  });

  it('keeps event deletion outside both guest routes', async () => {
    await registration();
    expect(root().querySelector('[aria-label="Eliminar evento"], gtog-event-delete-dialog')).toBeNull();
    await invitation();
    expect(root().querySelector('[aria-label="Eliminar evento"], gtog-event-delete-dialog')).toBeNull();
  });

  it('joins and responds once with credentials, then offers the authorized individual link', async () => {
    await registration();
    expect(root().querySelector('#guest-join-phone')).toBeNull();
    enter('#guest-join-name', '  Sofía  ');
    tick();
    submit();
    submit();
    const write = http.expectOne({ method: 'POST', url: joinApi });
    expect(write.request.withCredentials).toBe(true);
    expect(write.request.headers.get('X-XSRF-TOKEN')).toBe('guest-test');
    expect(write.request.body).toEqual({ name: 'Sofía', response: fixedSelection });
    expect(root().textContent).not.toContain('Respuesta registrada');
    write.flush(joined, { status: 201, statusText: 'Created' });
    await see('Respuesta registrada');
    expect(root().querySelector('#guest-activation-title')).toBeNull();
    expect(root().querySelector('a[href="/r/test-personal"]')).not.toBeNull();
    expect(TestBed.inject(Router).url).toBe('/j/test-public');
  });

  it('lets a guest retry a suspended join without reloading or losing the response', async () => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    tick();
    submit();
    const request = http.expectOne({ method: 'POST', url: joinApi });
    request.flush({ code: 'OPERATION_DISABLED' }, { status: 503, statusText: 'Unavailable' });
    await see('Esta operación no está disponible en este momento.');
    expect(root().querySelector<HTMLInputElement>('#guest-join-name')!.value).toBe('Sofía');
    expect(root().querySelector<HTMLInputElement>('input[type=checkbox]')!.checked).toBe(true);
    http.expectNone(joinApi);
    submit();
    const retry = http.expectOne({ method: 'POST', url: joinApi });
    expect(retry.request.body).toEqual(request.request.body);
    retry.flush(joined, { status: 201, statusText: 'Created' });
    await see('Respuesta registrada');
  });

  it('allows an update by cookie even when the cup is full and accepts a 200 with a link', async () => {
    await registration({ ...join, canJoin: false, alreadyJoined: true, ...joined });
    await see('El cupo está completo');
    expect(root().querySelector('a[href="/r/test-personal"]')).not.toBeNull();
    tick();
    submit();
    const write = http.expectOne({ method: 'POST', url: joinApi });
    expect(write.request.body).toEqual({ response: fixedSelection });
    write.flush(joined);
    await see('Respuesta registrada');
    expect(root().querySelector('a[href="/r/test-personal"]')).not.toBeNull();
  });

  it('gates the form by acceptsResponses rather than the availability of places', async () => {
    await registration({ ...join, canJoin: false, acceptsResponses: false });
    expect(root().querySelector('form')).toBeNull();
    await see('El evento ya no admite respuestas.');
  });

  it('sends an explicit empty poll selection with optional email and accepts a 200 without a link', async () => {
    await registration({
      ...join, canJoin: false, eventType: 'DATE_POLL', startDate: undefined, datePoll, modality: 'IN_PERSON',
      venue: { placeName: 'Biblioteca', address: 'Calle Mayor 10' },
    });
    const checkboxes = root().querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    expect(checkboxes).toHaveLength(3);
    expect(checkboxes[0].parentElement?.textContent).toContain('00:00:00');
    expect(checkboxes[1].parentElement?.textContent).not.toContain('00:00');
    expect(checkboxes[2].checked).toBe(false);
    submit();
    http.expectNone({ method: 'POST', url: joinApi });
    enter('#guest-join-email', account.email);
    tick(2);
    submit();
    const write = http.expectOne({ method: 'POST', url: joinApi });
    expect(write.request.body).toEqual({ email: account.email, response: { pollRevision: 7, candidateDateIds: [] } });
    write.flush({ response: { pollRevision: 7, candidateDateIds: [] } });
    await see('Respuesta registrada');
    const { status, details } = statusBeforeDetails('¡Respuesta registrada!');
    const activation = status.querySelector('#guest-activation-title')!;
    expect(activation.textContent).toBe('¡Ya casi tienes tu cuenta GTog!');
    expect(activation.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(details.textContent).toContain('Calle Mayor 10');
    expect(details.querySelector('gtog-guest-venue-map')?.textContent).toContain('Ver mapa');
    expect(status.textContent).toContain('No necesitas hacer nada más para confirmarla');
    expect(status.textContent).toContain('Si no encuentras el correo, revisa la carpeta de spam');
    expect(status.querySelectorAll('.benefits li')).toHaveLength(4);
    expect(status.querySelector('a[href="/resend-verification"]')?.textContent).toBe('Solicitar correo de activación');
    expect(status.textContent).not.toContain('correo enviado');
    expect(root().querySelector('a[href^="/r/"]')).toBeNull();
  });

  async function loginAs(user: AuthUserResponse) {
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().querySelector('#password')).not.toBeNull();
    });
    enter('#email', user.email);
    enter('#password', 'clave-de-prueba');
    submit();
    http.expectOne({ method: 'POST', url: '/api/auth/login' }).flush(user);
  }

  it('checks the account, preserves the selection and waits for explicit continuation after login', async () => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    enter('#guest-join-email', 'SOFIA@example.invalid');
    tick();
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).flush({ code: 'PARTICIPANT_AUTHENTICATION_REQUIRED' }, {
      status: 401, statusText: 'Unauthorized',
    });
    await see('Tu respuesta todavía no se ha registrado');
    const { status } = statusBeforeDetails('Debes iniciar sesión para responder');
    expect(status.textContent).toContain('El correo electrónico indicado está asociado a una cuenta de GTog');
    expect(status.textContent).toContain('Conservaremos tu selección');
    expect(root().textContent).not.toContain('¡Respuesta registrada!');
    expect(root().querySelector('form')).toBeNull();
    press('Iniciar sesión para responder');
    await loginAs({ ...account, id: 'other', email: 'otra@example.invalid' });
    await see('Has iniciado sesión con otra cuenta');
    expect(TestBed.inject(Router).url).toBe('/login');
    http.expectNone(joinApi);
    await loginAs(account);
    (await get(joinApi)).flush(join);
    (await get('/api/auth/me')).flush(account);
    await see('Continuar respuesta');
    expect(root().querySelector<HTMLInputElement>('input[type=checkbox]')?.checked).toBe(true);
    http.expectNone({ method: 'POST', url: joinApi });
    press('Continuar respuesta');
    const write = http.expectOne({ method: 'POST', url: joinApi });
    expect(write.request.body).toEqual({ response: fixedSelection });
    write.flush({ response: joined.response });
    await see('Respuesta registrada');
  });

  it('discards the saved selection if the schedule changed during login', async () => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    enter('#guest-join-email', account.email);
    tick();
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).flush({ code: 'PARTICIPANT_AUTHENTICATION_REQUIRED' }, {
      status: 401, statusText: 'Unauthorized',
    });
    press('Iniciar sesión para responder');
    await loginAs(account);
    (await get(joinApi)).flush({ ...join, scheduleVersion: 1 });
    (await get('/api/auth/me')).flush(account);
    await see('La planificación ha cambiado');
    await see('Participas como Sofía');
    expect(root().querySelector<HTMLInputElement>('input[type=checkbox]')?.checked).toBe(false);
    expect(root().querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBe(true);
    http.expectNone({ method: 'POST', url: joinApi });
  });

  it('continues a no-email public response through the authorized individual link and lets the backend verify ownership', async () => {
    await registration({ ...join, canJoin: false, alreadyJoined: true, ...joined });
    tick();
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).flush({ code: 'PARTICIPANT_AUTHENTICATION_REQUIRED' }, {
      status: 401, statusText: 'Unauthorized',
    });
    (await get(joinApi)).flush({ ...join, canJoin: false, alreadyJoined: true, ...joined });
    await see('Tu respuesta todavía no se ha registrado');
    expect(statusBeforeDetails('Debes iniciar sesión para responder').status.textContent)
      .toContain('Tu participación está asociada a una cuenta de GTog');
    expect(root().textContent).not.toContain('El correo electrónico indicado');
    press('Iniciar sesión para responder');
    const other = { ...account, id: 'other', email: 'otra@example.invalid' };
    await loginAs(other);
    (await get(guestApi)).flush(fixed);
    (await get('/api/auth/me')).flush(other);
    await see('Continuar respuesta');
    expect(TestBed.inject(Router).url).toBe('/r/test-personal');
    http.expectNone({ method: 'PUT', url: guestApi + '/response' });
    press('Continuar respuesta');
    const write = http.expectOne({ method: 'PUT', url: guestApi + '/response' });
    expect(write.request.body).toEqual(fixedSelection);
    write.flush({ code: 'PARTICIPANT_IDENTITY_CONFLICT' }, { status: 409, statusText: 'Conflict' });
    await see('Esta cuenta no puede responder con esta invitación.');
    press('Cambiar de cuenta');
    await loginAs(account);
    (await get(guestApi)).flush(fixed);
    (await get('/api/auth/me')).flush(account);
    await see('Continuar respuesta');
    press('Continuar respuesta');
    http.expectOne({ method: 'PUT', url: guestApi + '/response' }).flush({
      ...fixed, myResponse: { responseOptionIds: ['principal'], answeredAt },
    });
    await see('Respuesta guardada.');
    expect(root().querySelector('#guest-activation-title')).toBeNull();
    http.expectNone({ method: 'POST', url: joinApi });
  });

  it('blocks continuation without an authorized individual link or an expected email', async () => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    tick();
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).flush({ code: 'PARTICIPANT_AUTHENTICATION_REQUIRED' }, {
      status: 401, statusText: 'Unauthorized',
    });
    (await get(joinApi)).flush(join);
    await see('se necesita un enlace individual autorizado');
    expect(root().querySelector('a[href="/events?tab=participo"]')).not.toBeNull();
    expect(root().querySelector('form')).toBeNull();
    http.expectNone({ method: 'POST', url: joinApi });
  });

  it('accepts an individual availability receipt with email without showing the previous private projection', async () => {
    await invitation({ ...poll, onlineAccess: { url: 'https://meet.example.invalid/private' } });
    enter('#guest-response-email', account.email);
    tick(2);
    press('Guardar disponibilidad');
    const write = http.expectOne({ method: 'PUT', url: guestApi + '/availability' });
    expect(write.request.body).toEqual({ pollRevision: 7, candidateDateIds: [], email: account.email });
    write.flush({ response: { pollRevision: 7, candidateDateIds: [] } });
    await see('Respuesta registrada');
    const { status } = statusBeforeDetails('¡Respuesta registrada!');
    expect(status.querySelector('#guest-activation-title')).not.toBeNull();
    expect(root().querySelector('gtog-event-wall, a[href^="/r/"], a[href*="example.invalid/private"]')).toBeNull();
    expect(status.textContent).not.toContain('Sofía');
  });

  it('uses the existing activation resend page, CSRF and uniform acknowledgement', async () => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    enter('#guest-join-email', account.email);
    tick();
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).flush(joined, { status: 201, statusText: 'Created' });
    await see('¡Ya casi tienes tu cuenta GTog!');
    expect(root().querySelector('a[href="/r/test-personal"]')).not.toBeNull();
    root().querySelector<HTMLAnchorElement>('a[href="/resend-verification"]')!.click();
    await see('Solicita un enlace de activación');
    http.expectNone('/api/auth/resend-verification');
    enter('#email', account.email);
    submit();
    const resend = http.expectOne({ method: 'POST', url: '/api/auth/resend-verification' });
    expect(resend.request.body).toEqual({ email: account.email });
    expect(resend.request.headers.get('X-XSRF-TOKEN')).toBe('guest-test');
    resend.flush(null, { status: 204, statusText: 'No Content' });
    await see('Si corresponde, recibirás un enlace');
  });

  it('promotes individual login and keeps only compact event details until the user signs in', async () => {
    await invitation({ ...fixed, onlineAccess: { url: 'https://meet.example.invalid/private' } });
    tick();
    submit();
    http.expectOne({ method: 'PUT', url: guestApi + '/response' }).flush(
      { code: 'PARTICIPANT_AUTHENTICATION_REQUIRED' }, { status: 401, statusText: 'Unauthorized' },
    );
    await see('Tu respuesta todavía no se ha registrado');
    expect(statusBeforeDetails('Debes iniciar sesión para responder').status.textContent)
      .toContain('Tu participación está asociada a una cuenta de GTog');
    expect(root().querySelector('a[href*="example.invalid/private"], gtog-event-wall')).toBeNull();
    press('Iniciar sesión para responder');
    await loginAs(account);
    (await get(guestApi)).flush(fixed);
    (await get('/api/auth/me')).flush(account);
    await see('Continuar respuesta');
    expect(root().querySelector<HTMLInputElement>('input[type=checkbox]')?.checked).toBe(true);
    http.expectNone({ method: 'PUT', url: guestApi + '/response' });
  });

  it('uses the session without redundant identity fields', async () => {
    await open('/j/test-public', joinApi, join, 200, account);
    await see('Participas como Sofía');
    expect(root().querySelector('#guest-join-name, #guest-join-email')).toBeNull();
    tick();
    submit();
    const write = http.expectOne({ method: 'POST', url: joinApi });
    expect(write.request.body).toEqual({ response: fixedSelection });
    expect(write.request.headers.get('X-XSRF-TOKEN')).toBe('guest-test');
    write.flush({ response: joined.response });
    await see('Ir a Mis eventos');
    expect(root().querySelector('#guest-activation-title')).toBeNull();
  });

  it('refreshes after a full-capacity conflict and keeps the update path available when open', async () => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    tick();
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).flush({ code: 'PUBLIC_LINK_FULL' }, { status: 409, statusText: 'Conflict' });
    (await get(joinApi)).flush({ ...join, canJoin: false });
    await see('Ya no quedan plazas disponibles.');
    expect(root().querySelector('form')).not.toBeNull();
  });

  it.each([0, 408])('rechecks after an uncertain registration (%s) and prevents a repeated POST in the same visit', async (status) => {
    await registration();
    enter('#guest-join-name', 'Sofía');
    enter('#guest-join-email', account.email);
    tick();
    submit();
    const write = http.expectOne({ method: 'POST', url: joinApi });
    if (status) write.flush({}, { status, statusText: 'Request Timeout' });
    else write.error(new ProgressEvent('error'));
    (await get(joinApi)).flush(join);
    await see('No se pudo confirmar el envío.');
    expect(root().querySelector('form')).toBeNull();
    const component: GuestJoin = harness.routeDebugElement!.componentInstance;
    expect(component['form'].getRawValue()).toEqual({ name: 'Sofía', email: account.email });
    press('Volver a consultar');
    (await get(joinApi)).flush({ ...join, canJoin: false, alreadyJoined: true, ...joined });
    await see('Ver mi invitación');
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
    tick();
    submit();
    http.expectOne({ method: 'POST', url: joinApi }).flush(
      { invitationPath: '//example.invalid/r/test', response: joined.response }, { status: 201, statusText: 'Created' },
    );
    await see('Respuesta registrada');
    expect(root().querySelector('a[href*="example.invalid"]')).toBeNull();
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
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('guest-test');
    expect(request.request.body).toEqual({ responseOptionIds: ['tarde'], scheduleVersion: 0, email: 'sofia@example.invalid' });
    expect(root().textContent).not.toContain('Respuesta guardada.');
    request.flush({ ...fixed, canChangeResponse: true, myResponse: { responseOptionIds: ['tarde'], answeredAt } });
    await see('¡Ya casi tienes tu cuenta GTog!');
    statusBeforeDetails('¡Respuesta registrada!');
    press('Ver mi invitación');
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

  it('keeps the selection and optional email when an individual response is suspended', async () => {
    await invitation();
    tick();
    enter('#guest-response-email', 'sofia@example.invalid');
    submit();
    const request = http.expectOne({ method: 'PUT', url: guestApi + '/response' });
    request.flush({ code: 'OPERATION_DISABLED' }, { status: 503, statusText: 'Unavailable' });
    await see('Esta operación no está disponible en este momento.');
    expect(root().querySelector<HTMLInputElement>('#guest-response-email')!.value).toBe('sofia@example.invalid');
    expect(root().querySelector<HTMLInputElement>('input[type=checkbox]')!.checked).toBe(true);
    http.expectNone(guestApi);
    http.expectNone(guestApi + '/response');
    submit();
    const retry = http.expectOne({ method: 'PUT', url: guestApi + '/response' });
    expect(retry.request.body).toEqual(request.request.body);
    retry.flush({ ...fixed, myResponse: { responseOptionIds: ['principal'], answeredAt } });
    await see('¡Respuesta registrada!');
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
    [400, 'Revisa la selección'],
    [422, 'Revisa la selección'],
  ] as const)('shows a fixed-response HTTP %s without losing the selection or reporting success', async (status, message) => {
    await invitation();
    const options = root().querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    options[0].click();
    options[1].click();
    harness.detectChanges();
    press('Enviar respuesta');
    http.expectOne({ method: 'PUT', url: guestApi + '/response' }).flush({}, { status, statusText: 'Invalid selection' });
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
    http.expectOne({ method: 'PUT', url: guestApi + '/availability' }).flush({ code: 'STALE_POLL_REVISION' }, { status: 409, statusText: 'Conflict' });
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

  it('keeps the original address visible when no place can be located', async () => {
    loadMap.mockResolvedValue({ kind: 'not-found' });
    await invitation({ ...fixed, modality: 'IN_PERSON', venue: { placeName: 'Biblioteca', address: 'Calle Mayor 10' } });
    expect(loadMap).not.toHaveBeenCalled();
    press('Ver mapa');
    await see('No hemos podido localizar este lugar en el mapa. Consulta la dirección facilitada por el anfitrión');
    expect(root().textContent).toContain('Calle Mayor 10');
    expect(root().textContent).not.toContain('Cómo llegar');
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
    const button = root().querySelector<HTMLButtonElement>('gtog-guest-venue-map button')!;
    button.click();
    button.click();
    harness.detectChanges();
    await see('Cómo llegar');
    await see('La ubicación mostrada en el mapa es orientativa. Consulta la dirección y las indicaciones facilitadas por el anfitrión');
    expect(loadMap).toHaveBeenCalledOnce();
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
    await see('La ubicación mostrada en el mapa es orientativa. Consulta la dirección y las indicaciones facilitadas por el anfitrión');
    expect(root().textContent).toContain('Calle Mayor 10');
    expect(root().textContent).toContain('Puerta lateral');
    expect(root().textContent).not.toContain('Cómo llegar');
    expect(root().querySelector('img[alt="Mapa aproximado de la zona del evento"]')).not.toBeNull();
  });

});
