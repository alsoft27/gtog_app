import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../../app.routes';
import { provideApiHttp } from '../../../core/http/api-xsrf';
import { type EventResponse } from '../event-model';

const account = { id: 'host-1', name: 'Ana', email: 'ana@example.invalid', timeZone: 'Europe/Madrid', emailVerified: true };
const poll = {
  id: 'id-1', title: 'Encuentro', description: '', timeZone: 'Europe/Madrid', modality: 'ONLINE',
  eventType: 'DATE_POLL', status: 'DRAFT', responseDeadline: '2027-12-01T09:00',
  datePoll: { pollRevision: 0, candidateDates: [
    { id: 'date-a', date: '2027-12-02', startTime: null },
    { id: 'date-b', date: '2027-12-09', startTime: '18:30' },
  ] }, responseOptions: [], onlineAccess: { platform: 'Jitsi', url: 'https://example.invalid/meeting', linkVisibility: 'ALWAYS' },
  publicInvitationEnabled: false, allowResponseChange: true,
} satisfies EventResponse;

const fixed = {
  id: 'id-2', title: 'Encuentro fijo', timeZone: 'Europe/Madrid', modality: 'IN_PERSON', eventType: 'FIXED_DATE',
  status: 'DRAFT', startDate: '2027-12-02', startTime: '15:00', endDate: '2027-12-02', endTime: '18:00',
  responseDeadline: null,
  venue: { placeName: 'Sala', address: 'Calle Mayor', latitude: 1, longitude: 2, placeId: 'id-real-en-fixture' },
  responseOptions: [
    { id: 'opt-a', label: 'Asisto', countsAsAttendance: true },
    { id: 'opt-b', label: 'No asisto', countsAsAttendance: false },
  ],
} satisfies EventResponse;

describe('event creation route', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    document.cookie = 'XSRF-TOKEN=prueba; Path=/';
    TestBed.configureTestingModule({ providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter(routes)] });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // Unrelated route scenarios still mount the independent wall.
    for (const request of http.match((req) => req.method === 'GET' && /^\/api\/events\/[^/]+\/comments$/.test(req.url))) {
      if (!request.cancelled) request.flush({ items: [], canPost: true, nextCursor: null });
    }
    http.verify();
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
  });

  async function open(path: string) {
    const navigation = harness.navigateByUrl(path);
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(account));
    await navigation;
    harness.detectChanges();
  }

  function root(): HTMLElement { return harness.routeNativeElement!; }

  function fill(selector: string, value: string, event = 'input') {
    const control = root().querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    control.value = value;
    control.dispatchEvent(new Event(event, { bubbles: true }));
    harness.detectChanges();
  }

  function submit() {
    root().querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();
  }

  function click(label: string) {
    [...root().querySelectorAll('button')].find((button) => button.textContent!.trim().includes(label))!.click();
    harness.detectChanges();
  }

  async function clickWhenEnabled(label: string) {
    await vi.waitFor(() => {
      harness.detectChanges();
      const button = [...root().querySelectorAll('button')].find((item) => item.textContent?.trim().includes(label));
      expect(button?.disabled).toBe(false);
    });
    click(label);
  }

  async function sees(label: string) {
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().textContent).toContain(label);
    });
  }

  function selectPlatform(label: string) {
    const choices = [...root().querySelectorAll<HTMLLabelElement>('gtog-platform-field label')];
    const choice = choices.find((row) => row.textContent?.includes(label))!;
    choice.querySelector<HTMLInputElement>('input[type=radio]')!.click();
    harness.detectChanges();
  }

  async function fillPoll() {
    await open('/events/new');
    fill('#event-title', poll.title);
    fill('#modality', 'ONLINE', 'change');
    selectPlatform('Otra plataforma');
    fill('#event-platform-name', 'Jitsi');
    fill('#room-url', poll.onlineAccess.url);
    fill('#event-type', 'DATE_POLL', 'change');
    fill('[aria-label="Fecha candidata 1"]', '2027-12-02');
    fill('[aria-label="Fecha candidata 2"]', '2027-12-09');
    const timeFields = root().querySelectorAll<HTMLDetailsElement>('gtog-schedule-fields details');
    expect(timeFields[0].open || timeFields[1].open).toBe(false);
    expect(timeFields[0].querySelector('input')?.value).toBe('');
    expect(timeFields[1].querySelector('input')?.value).toBe('');
    timeFields[1].querySelector('summary')!.click();
    expect(timeFields[1].open).toBe(true);
    fill('[aria-label="Hora opcional, fecha 2"]', '18:30');
    fill('#deadline', poll.responseDeadline);
  }

  const published = { ...fixed, status: 'PUBLISHED', responseDeadline: '2027-12-01T20:00:00', publicInvitationEnabled: false } satisfies EventResponse;
  const publishedUrl = '/api/events/id-2';

  async function editPublished(event: EventResponse = published) {
    await open('/events/id-2/edit');
    http.expectOne({ method: 'GET', url: publishedUrl }).flush(event);
    await sees('Datos del evento');
  }

  async function returnToDetail(event: EventResponse) {
    const url = '/api/events/' + event.id;
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(account));
    await vi.waitFor(() => http.expectOne({ method: 'GET', url }).flush(event));
    const guest = { id: 'guest-kept', name: 'Ana', email: 'ana@example.invalid', phoneE164: null };
    http.expectOne(url + '/guests').flush([guest]);
    http.expectOne(url + '/dashboard').flush({
      guests: [{ ...guest, source: 'HOST', answered: false, invitationStatus: 'SENT', deliveryChannel: 'EMAIL', response: null }],
      byOption: [],
      totals: { guests: 1, answered: 0, pending: 1, attending: 0, totalSelections: 0 },
      publicInvitation: { enabled: !!event.publicInvitationEnabled, joined: 0, limit: 27, open: !!event.publicInvitationEnabled },
      ...(event.datePoll && { availability: { pollRevision: event.datePoll.pollRevision, byCandidate: [],
        pendingGuests: [{ id: guest.id, name: guest.name }], unavailableGuests: [] } }),
    });
    if (event.publicInvitationEnabled) http.expectOne(url + '/public-invitation').flush({ enabled: true, path: '/j/kept-link' });
    await sees('0 respuestas registradas · 1 por responder.');
    expect(TestBed.inject(Router).url).toBe('/events/' + event.id);
    expect(root().querySelector('a[href="/events/' + event.id + '/edit"]')?.textContent).toContain('Editar evento');
    expect(root().textContent).toContain(event.title);
    http.expectNone((request) => request.method !== 'GET');
  }

  it('edits a published event in one step and keeps its required civil times and unchanged deadline', async () => {
    await editPublished();
    expect(root().querySelector<HTMLSelectElement>('#event-type')?.disabled).toBe(true);
    expect(root().querySelector<HTMLSelectElement>('#modality')?.disabled).toBe(true);
    expect(root().querySelector('[role=progressbar]')).toBeNull();
    fill('#event-title', 'Nuevo título');
    submit();
    const write = http.expectOne({ method: 'PUT', url: publishedUrl });
    expect(write.request.body).toEqual({
      title: 'Nuevo título', timeZone: published.timeZone, modality: published.modality, eventType: published.eventType,
      startDate: published.startDate, startTime: published.startTime, endDate: published.endDate, endTime: published.endTime,
    });
    write.flush({ ...published, title: 'Nuevo título' });
    await returnToDetail({ ...published, title: 'Nuevo título' });
  });

  it('explicitly confirms a schedule reset, keeps the fields on cancel and refreshes statistics after the save', async () => {
    await editPublished({ ...published, startDate: '2000-12-02', endDate: '2000-12-02', responseDeadline: '2000-12-01T20:00:00',
      publicInvitationEnabled: true });
    fill('#start-date', '2027-12-03');
    fill('#start-time', '00:00');
    click('Quitar fecha de finalización');
    click('Quitar plazo de respuesta');
    submit();
    submit();
    const first = http.expectOne({ method: 'PUT', url: publishedUrl });
    const snapshot = first.request.body;
    expect(snapshot).toMatchObject({ startDate: '2027-12-03', startTime: '00:00', responseDeadline: null });
    expect(snapshot).not.toHaveProperty('endDate');
    expect(snapshot).not.toHaveProperty('endTime');
    expect(snapshot).not.toHaveProperty('confirmResponseReset');
    const warning = { code: 'RESPONSE_RESET_CONFIRMATION_REQUIRED', affectedResponses: 2 };
    first.flush(warning, { status: 409, statusText: 'Conflict' });
    await sees('Cambiar planificación del evento');
    const dialog = root().querySelector<HTMLDialogElement>('dialog')!;
    expect(dialog.textContent).toContain('2 respuestas afectadas');
    expect(dialog.textContent).toContain('antes de aplicar el cambio');
    dialog.querySelector('button')!.click();
    harness.detectChanges();
    expect(root().querySelector('dialog')).toBeNull();
    expect(root().querySelector<HTMLInputElement>('#start-date')?.value).toBe('2027-12-03');
    http.expectNone({ method: 'PUT', url: publishedUrl });

    submit();
    const retry = http.expectOne({ method: 'PUT', url: publishedUrl });
    expect(retry.request.body).toEqual(snapshot);
    retry.flush(warning, { status: 409, statusText: 'Conflict' });
    await sees('Cambiar planificación del evento');
    click('Confirmar cambio');
    const confirmed = http.expectOne({ method: 'PUT', url: publishedUrl });
    expect(confirmed.request.body).toEqual({ ...snapshot, confirmResponseReset: true });
    const updated = { ...published, startDate: '2027-12-03', startTime: '00:00', endDate: undefined, endTime: undefined,
      responseDeadline: null, publicInvitationEnabled: true };
    confirmed.flush(updated);
    await returnToDetail(updated);
    expect(root().textContent).toContain('2027-12-03 · 00:00');
    await sees('/j/kept-link');
  });

  it('validates the existing deadline against the new start and allows correcting it', async () => {
    await editPublished();
    fill('#start-date', '2027-11-30');
    click('Quitar fecha de finalización');
    submit();
    await sees('El plazo no puede ser posterior al inicio.');
    http.expectNone({ method: 'PUT', url: publishedUrl });
    fill('#deadline', '2027-11-29T20:00');
    submit();
    const write = http.expectOne({ method: 'PUT', url: publishedUrl });
    expect(write.request.body).toMatchObject({ startDate: '2027-11-30', responseDeadline: '2027-11-29T20:00' });
    write.error(new ProgressEvent('error'));
    await sees('Recarga el evento y revisa sus datos');
    submit();
    http.expectNone({ method: 'PUT', url: publishedUrl });

    click('Recargar evento');
    const refreshed = { ...published, title: 'Título cambiado en el servidor' };
    http.expectOne({ method: 'GET', url: publishedUrl }).flush(refreshed);
    await sees('se conservan tus cambios');
    expect(root().querySelector<HTMLInputElement>('#event-title')?.value).toBe(refreshed.title);
    expect(root().querySelector<HTMLInputElement>('#start-date')?.value).toBe('2027-11-30');
    expect(root().querySelector<HTMLInputElement>('#deadline')?.value).toBe('2027-11-29T20:00');
    http.expectNone({ method: 'PUT', url: publishedUrl });
  });

  it('uses the specific location update and drops coordinates for a changed address', async () => {
    await editPublished();
    fill('#address', 'Calle Nueva');
    fill('#directions', 'Puerta lateral');
    submit();
    const write = http.expectOne({ method: 'PUT', url: publishedUrl + '/venue' });
    expect(write.request.body).toEqual({ placeName: 'Sala', address: 'Calle Nueva', directions: 'Puerta lateral' });
    const updated = { ...published, venue: { placeName: 'Sala', address: 'Calle Nueva', directions: 'Puerta lateral' } };
    write.flush(updated);
    await returnToDetail(updated);
  });

  it('uses the specific online update for a published DATE_POLL and keeps the zone and round', async () => {
    await open('/events/id-1/edit');
    const event = { ...poll, status: 'PUBLISHED', modality: 'ONLINE', eventType: 'DATE_POLL' } satisfies EventResponse;
    http.expectOne('/api/events/id-1').flush(event);
    await sees('Datos del evento');
    expect(root().querySelector<HTMLInputElement>('#timezone')?.disabled).toBe(true);
    expect(root().querySelector('#deadline')).toBeNull();
    expect(root().querySelector('input[type=date]')).toBeNull();
    fill('#room-url', 'https://example.invalid/new-room');
    submit();
    const write = http.expectOne({ method: 'PUT', url: '/api/events/id-1/online-access' });
    expect(write.request.body).toMatchObject({ platform: 'Jitsi', url: 'https://example.invalid/new-room' });
    http.expectNone({ method: 'PUT', url: '/api/events/id-1/candidate-dates' });
    write.flush({}, { status: 422, statusText: 'Unprocessable Entity' });
    await sees('No se pudieron guardar los cambios.');
    fill('#event-title', 'Consulta actualizada');
    submit();
    const general = http.expectOne({ method: 'PUT', url: '/api/events/id-1' });
    expect(general.request.body).toMatchObject({ eventType: 'DATE_POLL', timeZone: poll.timeZone, title: 'Consulta actualizada' });
    for (const key of ['datePoll', 'responseDeadline', 'startDate', 'confirmResponseReset', 'allowResponseChange']) {
      expect(general.request.body).not.toHaveProperty(key);
    }
    const updated = { ...event, title: 'Consulta actualizada', onlineAccess: { ...event.onlineAccess, url: 'https://example.invalid/new-room' } };
    general.flush(updated);
    await returnToDetail(updated);
    expect(root().querySelectorAll('.candidate-list li')).toHaveLength(2);
  });

  it.each(['CANCELLED', 'FINISHED'])('keeps %s events read-only on the editor route', async (status) => {
    await open('/events/id-2/edit');
    http.expectOne(publishedUrl).flush({ ...published, status });
    await sees('El evento está en modo de consulta');
    expect(root().querySelector('form')).toBeNull();
    http.expectNone((request) => request.method !== 'GET');
  });

  it('creates one draft, reconciles a lost atomic batch response and publishes separately', async () => {
    await fillPoll();
    submit();
    submit();
    const create = http.expectOne({ method: 'POST', url: '/api/events' });
    expect(create.request.headers.get('X-XSRF-TOKEN')).toBe('prueba');
    expect(create.request.body).not.toHaveProperty('guests');
    expect(create.request.body.onlineAccess.platform).toBe('Jitsi');
    expect(create.request.body).not.toHaveProperty('endsAt');
    expect(create.request.body.datePoll.candidateDates[0].startTime).toBeNull();
    create.flush(poll, { status: 201, statusText: 'Created' });
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(account));
    await vi.waitFor(() => http.expectOne('/api/events/id-1').flush(poll));
    http.expectOne('/api/events/id-1/guests').flush([]);
    await sees('Añade a tus invitados');
    expect(TestBed.inject(Router).url).toBe('/events/id-1/edit-draft');

    fill('#guest-name', 'Eva');
    fill('#guest-email', 'eva@example.invalid');
    submit();
    const queued = root().querySelector('.guest-list > li')!;
    expect(queued.querySelector('.avatar')?.textContent).toBe('E');
    expect(queued.textContent).toContain('Pendiente de guardar');
    expect(queued.textContent).toContain('eva@example.invalid');
    const publicToggle = [...root().querySelectorAll('input[type=checkbox]')][0] as HTMLInputElement;
    publicToggle.click();
    click('Continuar a publicación');
    const intent = http.expectOne({ method: 'PUT', url: '/api/events/id-1/public-invitation' });
    expect(intent.request.body).toEqual({ enabled: true });
    intent.flush({ enabled: true, path: null });

    const batch = await vi.waitFor(() => http.expectOne({ method: 'POST', url: '/api/events/id-1/guests/batch' }));
    expect(batch.request.body.guests).toEqual([{ name: 'Eva', email: 'eva@example.invalid', phone: null }]);
    batch.error(new ProgressEvent('error'));
    await vi.waitFor(() => http.expectOne('/api/events/id-1/guests').flush([
      { id: 'guest-1', name: 'Eva', email: 'eva@example.invalid', phoneE164: null },
    ]));
    await sees('Revisa y publica');
    const capacity = await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/events/id-1/dashboard' }));
    capacity.flush({ publicInvitation: { limit: 27 } });
    await sees('27 invitados');
    const preview = root().querySelector('gtog-event-preview')!;
    expect(preview.querySelectorAll('.guest')).toHaveLength(1);
    const previewDates = preview.querySelectorAll('.candidate-list li');
    expect(previewDates[0].querySelector('.candidate-time')).toBeNull();
    expect(previewDates[1].querySelector('.candidate-time')?.textContent).toContain('18:30');
    expect(preview.textContent).toContain('eva@example.invalid');
    expect(preview.textContent).toContain('El enlace de inscripción estará disponible tras publicar el evento.');
    http.expectNone('/api/events');
    http.expectNone('/api/events/id-1/guests/batch');
    http.expectNone('/api/events/id-1/publish');
    http.expectNone({ method: 'GET', url: '/api/events/id-1/public-invitation' });

    await sees('Invitaciones automáticas');
    expect(root().querySelector('gtog-event-invitation-notice')?.textContent)
      .toContain('Al publicar el evento, GTog intentará enviar automáticamente las invitaciones a los invitados con correo electrónico');
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      await clickWhenEnabled('Publicar evento');
      http.expectOne({ method: 'POST', url: '/api/events/id-1/publish' })
        .flush({ ...poll, publicInvitationEnabled: true, status: 'PUBLISHED' });
      await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/events/id-1/public-invitation' })
        .flush({ enabled: true, path: '/j/prueba-1' }));
      await sees('¡Evento publicado!');
      await sees('/j/prueba-1');
      await sees('Tu evento ya está disponible para los invitados');
      await sees('Invitaciones por correo');
      expect(root().querySelector('gtog-event-invitation-notice')?.textContent)
        .toContain('GTog intentará enviar las invitaciones automáticamente. Puedes consultar su estado desde la gestión del evento');
      expect(root().querySelector('a.primary[href="/events/id-1/manage"]')?.textContent).toBe('Gestionar evento');
      expect(root().querySelector('a[href="/events/id-1/invitations"]')).toBeNull();
      http.expectNone((request) => /send|whatsapp/.test(request.url));
      await sees('Comprobando el envío de las invitaciones por correo…');
      vi.advanceTimersByTime(2_000);
      http.expectOne({ method: 'GET', url: '/api/events/id-1/dashboard' }).flush({ guests: [
        { id: 'guest-1', email: 'eva@example.invalid', invitationStatus: 'SENT', deliveryChannel: 'EMAIL' },
      ] });
      await sees('Se ha enviado correctamente la invitación por correo electrónico');
      vi.advanceTimersByTime(10_000);
      http.expectNone((request) => /dashboard|invitations\/send/.test(request.url));
    } finally {
      vi.useRealTimers();
    }
  });

  it('allows the host to leave publication confirmation while checking email status', async () => {
    await open('/events/id-2/edit-draft');
    http.expectOne('/api/events/id-2').flush(fixed);
    http.expectOne('/api/events/id-2/guests').flush([
      { id: 'guest-1', name: 'Eva', email: 'eva@example.invalid', phoneE164: null },
    ]);
    await sees('Añade a tus invitados');
    await clickWhenEnabled('Continuar a publicación');
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      await clickWhenEnabled('Publicar evento');
      http.expectOne({ method: 'POST', url: '/api/events/id-2/publish' }).flush({ ...fixed, status: 'PUBLISHED' });
      await sees('Comprobando el envío de las invitaciones por correo…');
      vi.advanceTimersByTime(2_000);
      const pending = http.expectOne({ method: 'GET', url: '/api/events/id-2/dashboard' });
      const manage = root().querySelector<HTMLAnchorElement>('a.primary[href="/events/id-2/manage"]')!;
      manage.click();
      await vi.waitFor(() => http.expectOne('/api/auth/me').flush(account));
      await vi.waitFor(() => http.expectOne('/api/events/id-2').flush({ ...fixed, status: 'PUBLISHED' }));
      http.expectOne('/api/events/id-2/dashboard').flush({
        guests: [], byOption: [], publicInvitation: { enabled: false, joined: 0, limit: 27, open: false },
      });
      await sees('Gestionar evento');
      expect(pending.cancelled).toBe(true);
      vi.advanceTimersByTime(12_000);
      http.expectNone((request) => request.url.endsWith('/dashboard') || request.url.endsWith('/invitations/send'));
    } finally {
      vi.useRealTimers();
    }
  });

  it('preserves option IDs when editing a fixed draft and keeps the general PUT separate', async () => {
    await open('/events/id-2/edit-draft');
    http.expectOne('/api/events/id-2').flush(fixed);
    http.expectOne('/api/events/id-2/guests').flush([]);
    await sees('Añade a tus invitados');
    click('Atrás');
    expect(root().querySelector<HTMLSelectElement>('#event-type')!.disabled).toBe(true);
    fill('[aria-label="Opción 1"]', 'Confirmo');
    submit();
    const edit = http.expectOne({ method: 'PUT', url: '/api/events/id-2' });
    expect(edit.request.body).not.toHaveProperty('responseOptions');
    expect(edit.request.body).not.toHaveProperty('datePoll');
    expect(edit.request.body.venue).toEqual(fixed.venue);
    expect(root().querySelector('#latitude')).toBeNull();
    expect(root().querySelector('#place-id')).toBeNull();
    edit.flush(fixed);
    const options = await vi.waitFor(() => http.expectOne({ method: 'PUT', url: '/api/events/id-2/response-options' }));
    expect(options.request.body.responseOptions[0]).toEqual({ id: 'opt-a', label: 'Confirmo', countsAsAttendance: true });
    options.flush({ ...fixed, responseOptions: [{ ...fixed.responseOptions[0], label: 'Confirmo' }, fixed.responseOptions[1]] });
    await sees('Añade a tus invitados');
    http.expectNone('/api/events');
  });

  it('does not retry a creation whose result is unknown', async () => {
    await fillPoll();
    submit();
    http.expectOne({ method: 'POST', url: '/api/events' }).error(new ProgressEvent('error'));
    await sees('No se pudo confirmar la creación');
    submit();
    http.expectNone('/api/events');
  });

  it('maps a rejected atomic batch to its row and retries without creating another draft', async () => {
    await open('/events/id-2/edit-draft');
    http.expectOne('/api/events/id-2').flush(fixed);
    http.expectOne('/api/events/id-2/guests').flush([]);
    await sees('Añade a tus invitados');
    fill('#guest-name', 'Eva');
    fill('#guest-email', 'ocupado@example.invalid');
    submit();
    click('Continuar a publicación');
    http.expectOne('/api/events/id-2/guests/batch').flush({
      errors: [{ index: 0, code: 'DUPLICATE_IN_EVENT' }],
    }, { status: 409, statusText: 'Conflict' });
    await sees('Ya hay un invitado con ese contacto.');
    click('Editar');
    fill('#guest-email', 'libre@example.invalid');
    submit();
    click('Continuar a publicación');
    const retry = http.expectOne('/api/events/id-2/guests/batch');
    expect(retry.request.body.guests[0].email).toBe('libre@example.invalid');
    retry.flush([{ id: 'saved', name: 'Eva', email: 'libre@example.invalid', phoneE164: null }], {
      status: 201, statusText: 'Created',
    });
    await sees('Revisa y publica');
    http.expectNone('/api/events');
  });

  it('retries a suspended batch only after another confirmation of the same rows', async () => {
    await open('/events/id-2/edit-draft');
    http.expectOne('/api/events/id-2').flush(fixed);
    http.expectOne('/api/events/id-2/guests').flush([]);
    await sees('Añade a tus invitados');
    fill('#guest-name', 'Eva');
    fill('#guest-email', 'eva@example.invalid');
    submit();
    click('Continuar a publicación');
    const batch = http.expectOne('/api/events/id-2/guests/batch');
    batch.flush({ code: 'OPERATION_DISABLED' }, { status: 503, statusText: 'Unavailable' });
    await sees('Esta operación no está disponible en este momento.');
    await sees('Eva');
    http.expectNone((request) => request.url.startsWith('/api/events'));
    click('Continuar a publicación');
    const retry = http.expectOne('/api/events/id-2/guests/batch');
    expect(retry.request.body).toEqual(batch.request.body);
    retry.flush([{ id: 'saved', name: 'Eva', email: 'eva@example.invalid', phoneE164: null }], {
      status: 201, statusText: 'Created',
    });
    await sees('Revisa y publica');
  });

  it('uses candidate IDs and pollRevision and blocks blind retry of a conflict', async () => {
    await open('/events/id-1/edit-draft');
    http.expectOne('/api/events/id-1').flush(poll);
    http.expectOne('/api/events/id-1/guests').flush([]);
    await sees('Añade a tus invitados');
    click('Atrás');
    expect(root().querySelector<HTMLInputElement>('#event-platform-name')?.value).toBe('Jitsi');
    fill('[aria-label="Hora opcional, fecha 1"]', '09:30');
    submit();
    const update = http.expectOne({ method: 'PUT', url: '/api/events/id-1' });
    expect(update.request.body).not.toHaveProperty('datePoll');
    update.flush(poll);
    const dates = await vi.waitFor(() => http.expectOne('/api/events/id-1/candidate-dates'));
    expect(dates.request.body).toEqual({
      pollRevision: 0,
      candidateDates: [
        { id: 'date-a', date: '2027-12-02', startTime: '09:30' },
        { id: 'date-b', date: '2027-12-09', startTime: '18:30' },
      ],
    });
    dates.flush({}, { status: 409, statusText: 'Conflict' });
    await sees('Recarga el borrador');
    submit();
    http.expectNone({ method: 'PUT', url: '/api/events/id-1' });
    http.expectNone('/api/events/id-1/candidate-dates');
    click('Recargar borrador');
    http.expectOne('/api/events/id-1').flush({
      ...poll, title: 'Título actualizado por otro anfitrión',
      datePoll: { ...poll.datePoll, pollRevision: 1 },
    });
    http.expectOne('/api/events/id-1/guests').flush([]);
    await sees('se conservan tus cambios');
    expect(root().querySelector<HTMLInputElement>('#event-title')?.value).toBe('Título actualizado por otro anfitrión');
    expect(root().querySelector<HTMLInputElement>('[aria-label="Hora opcional, fecha 1"]')?.value).toBe('09:30');
    http.expectNone((request) => request.method !== 'GET');
  });

  it('warns before abandoning unconfirmed setup changes and keeps them when navigation is cancelled', async () => {
    await open('/events/new');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fill('#event-title', 'Encuentro pendiente');
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);

    await harness.navigateByUrl('/login');
    expect(confirm).toHaveBeenCalledOnce();
    expect(TestBed.inject(Router).url).toBe('/events/new');
    expect(root().querySelector<HTMLInputElement>('#event-title')?.value).toBe('Encuentro pendiente');

    confirm.mockReturnValue(true);
    await harness.navigateByUrl('/login');
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('explains both restricted meeting visibility policies for a date poll without disabling them', async () => {
    await fillPoll();
    fill('#visibility', 'ON_CONFIRMATION', 'change');
    await sees('Indicar disponibilidad en esta consulta no confirma asistencia.');
    expect(root().querySelector('#visibility')?.getAttribute('aria-describedby')).toBe('visibility-hint');
    fill('#visibility', 'HOURS_BEFORE', 'change');
    await sees('no tenga una fecha y hora de inicio definitivas');
    expect(root().querySelector<HTMLInputElement>('#hours-before')).not.toBeNull();
    fill('#visibility', 'ALWAYS', 'change');
    expect(root().querySelector('#visibility-hint')).toBeNull();
  });

  it('removes a draft candidate time and saves another at explicit midnight', async () => {
    await open('/events/id-1/edit-draft');
    http.expectOne('/api/events/id-1').flush(poll);
    http.expectOne('/api/events/id-1/guests').flush([]);
    await sees('Añade a tus invitados');
    click('Atrás');
    const times = root().querySelectorAll<HTMLDetailsElement>('gtog-schedule-fields details');
    expect(times[0].open).toBe(false);
    expect(times[1].open).toBe(true);
    times[0].querySelector('summary')!.click();
    fill('[aria-label="Hora opcional, fecha 1"]', '00:00');
    times[1].querySelector<HTMLButtonElement>('[aria-label^="Quitar hora"]')!.click();
    harness.detectChanges();
    expect(times[1].open).toBe(false);
    expect(times[1].querySelector('input')?.value).toBe('');
    expect(times[1].querySelector('summary')).toBe(document.activeElement);
    submit();
    http.expectOne({ method: 'PUT', url: '/api/events/id-1' }).flush(poll);
    const write = await vi.waitFor(() => http.expectOne('/api/events/id-1/candidate-dates'));
    expect(write.request.body).toEqual({ pollRevision: 0, candidateDates: [
      { id: 'date-a', date: '2027-12-02', startTime: '00:00' },
      { id: 'date-b', date: '2027-12-09', startTime: null },
    ] });
    write.flush({ ...poll, datePoll: { pollRevision: 1, candidateDates: write.request.body.candidateDates } });
    await sees('Añade a tus invitados');
    click('Atrás');
    expect(root().querySelector<HTMLInputElement>('[aria-label="Hora opcional, fecha 1"]')?.value).toBe('00:00');
    expect(root().querySelector<HTMLInputElement>('[aria-label="Hora opcional, fecha 2"]')?.value).toBe('');
  });

  it('keeps fixed times independent and sends a date-only request after a chosen time is cleared', async () => {
    await open('/events/new');
    fill('#event-title', 'Evento sin hora');
    fill('#modality', 'ONLINE', 'change');
    expect(root().querySelector('gtog-platform-field input:checked')).toBeNull();
    selectPlatform('Google Meet');
    fill('#room-url', 'https://example.invalid/sala');
    fill('#start-date', '2027-12-02');
    expect(root().querySelector<HTMLInputElement>('#start-time')?.value).toBe('');
    expect(root().querySelector<HTMLInputElement>('#end-date')?.value).toBe('');
    expect(root().querySelector<HTMLInputElement>('#end-time')?.disabled).toBe(true);
    fill('#start-time', '17:30');
    click('Quitar hora de inicio');
    expect(root().querySelector<HTMLInputElement>('#start-time')?.value).toBe('');
    submit();
    const create = http.expectOne({ method: 'POST', url: '/api/events' });
    expect(create.request.body).toHaveProperty('startDate', '2027-12-02');
    for (const key of ['startTime', 'endDate', 'endTime', 'startsAt', 'endsAt', 'venue']) {
      expect(create.request.body).not.toHaveProperty(key);
    }
    expect(root().textContent).not.toContain('La finalización debe ser posterior');
    create.flush({}, { status: 422, statusText: 'Unprocessable Content' });
    await sees('No se pudo guardar el evento.');
  });

  it('requires start time for Hours Before and keeps the selection available for correction', async () => {
    await open('/events/new');
    fill('#event-title', 'Evento en Zoom');
    fill('#modality', 'ONLINE', 'change');
    selectPlatform('Zoom');
    expect(root().querySelector<HTMLInputElement>('#room-url')?.value).toBe('');
    fill('#room-url', 'https://example.invalid/sala');
    fill('#start-date', '2027-12-02');
    const hoursOption = () => root().querySelector<HTMLOptionElement>('#visibility [value="HOURS_BEFORE"]')!;
    expect(hoursOption().disabled).toBe(true);
    expect(root().querySelector('#visibility-hint')?.textContent).toContain('indica la hora de inicio');
    fill('#start-time', '00:00');
    expect(hoursOption().disabled).toBe(false);
    fill('#visibility', 'HOURS_BEFORE', 'change');
    fill('#hours-before', '2');
    click('Quitar hora de inicio');
    expect(hoursOption().disabled).toBe(true);
    expect(root().querySelector<HTMLSelectElement>('#visibility')?.value).toBe('HOURS_BEFORE');
    submit();
    await sees('indica la hora de inicio');
    http.expectNone({ method: 'POST', url: '/api/events' });
    fill('#start-time', '00:00');
    fill('#end-date', '2027-12-02');
    submit();
    const request = http.expectOne({ method: 'POST', url: '/api/events' });
    expect(request.request.body).toMatchObject({
      startDate: '2027-12-02', startTime: '00:00', endDate: '2027-12-02',
      onlineAccess: { platform: 'Zoom', url: 'https://example.invalid/sala', linkVisibility: 'HOURS_BEFORE', hoursBefore: 2 },
    });
    expect(request.request.body).not.toHaveProperty('endTime');
    expect(request.request.body).not.toHaveProperty('venue');
    request.flush({}, { status: 422, statusText: 'Unprocessable Content' });
    await sees('No se pudo guardar el evento.');
  });

  it('returns to configuration instead of publishing a saved incompatible visibility', async () => {
    const incomplete = {
      ...fixed, startTime: undefined, modality: 'ONLINE', venue: null,
      onlineAccess: { platform: 'Zoom', url: 'https://example.invalid/sala', linkVisibility: 'HOURS_BEFORE', hoursBefore: 2 },
    };
    await open('/events/id-2/edit-draft');
    http.expectOne('/api/events/id-2').flush(incomplete);
    http.expectOne('/api/events/id-2/guests').flush([]);
    await sees('Añade a tus invitados');
    click('Continuar a publicación');
    await sees('Revisa y publica');
    await clickWhenEnabled('Publicar evento');
    await sees('indica la hora de inicio');
    expect(root().querySelector<HTMLSelectElement>('#visibility')?.value).toBe('HOURS_BEFORE');
    http.expectNone('/api/events/id-2/publish');
  });

  it('clears a candidate time independently and keeps the mandatory poll deadline', async () => {
    await fillPoll();
    click('Quitar hora');
    expect(root().querySelector<HTMLInputElement>('[aria-label="Hora opcional, fecha 2"]')?.value).toBe('');
    fill('#deadline', '');
    submit();
    await sees('requiere un plazo de respuesta');
    http.expectNone('/api/events');
  });

  it('creates, reopens, updates and publishes a date-only event with a textual venue', async () => {
    await open('/events/new');
    fill('#event-title', 'Evento presencial');
    fill('#place', 'Biblioteca');
    fill('#address', 'Plaza Mayor 10');
    fill('#start-date', '2027-12-02');
    expect(root().querySelector('#latitude, #longitude, #place-id')).toBeNull();
    submit();
    const create = http.expectOne({ method: 'POST', url: '/api/events' });
    const venue = { placeName: 'Biblioteca', address: 'Plaza Mayor 10' };
    expect(create.request.body.venue).toEqual(venue);
    const textualDraft = {
      ...fixed, title: 'Evento presencial', startTime: undefined, endDate: undefined, endTime: undefined,
      venue: { ...venue, latitude: null, longitude: null, placeId: null },
    };
    create.flush(textualDraft, { status: 201, statusText: 'Created' });
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(account));
    await vi.waitFor(() => http.expectOne('/api/events/id-2').flush(textualDraft));
    http.expectOne('/api/events/id-2/guests').flush([]);
    await sees('Añade a tus invitados');
    click('Atrás');
    expect(root().querySelector<HTMLInputElement>('#address')?.value).toBe(venue.address);
    expect(root().querySelector<HTMLInputElement>('#start-time')?.value).toBe('');
    fill('#directions', 'Entrada lateral');
    submit();
    const edit = http.expectOne({ method: 'PUT', url: '/api/events/id-2' });
    expect(edit.request.body.venue).toEqual({ ...venue, directions: 'Entrada lateral' });
    const edited = { ...textualDraft, venue: { ...textualDraft.venue, directions: 'Entrada lateral' } };
    edit.flush(edited);
    await sees('Añade a tus invitados');
    click('Continuar a publicación');
    await sees('Revisa y publica');
    expect(root().textContent).not.toContain('00:00');
    expect(root().textContent).toContain('Entrada lateral');
    expect(root().textContent).toContain('Aún no hay invitados añadidos.');
    expect(root().textContent).toContain('Inscripción pública desactivada');
    http.expectNone('/api/events/id-2/dashboard');
    await clickWhenEnabled('Editar invitados');
    await sees('Añade a tus invitados');
    click('Continuar a publicación');
    await sees('Revisa y publica');
    await clickWhenEnabled('Editar evento');
    expect(root().querySelector<HTMLInputElement>('#address')?.value).toBe(venue.address);
    expect(root().querySelector<HTMLTextAreaElement>('#directions')?.value).toBe('Entrada lateral');
    expect(root().querySelector<HTMLInputElement>('#start-date')?.value).toBe(textualDraft.startDate);
    submit();
    http.expectOne({ method: 'PUT', url: '/api/events/id-2' }).flush(edited);
    await sees('Añade a tus invitados');
    click('Continuar a publicación');
    await sees('Revisa y publica');
    expect(root().querySelector('gtog-event-invitation-notice')).toBeNull();
    await clickWhenEnabled('Publicar evento');
    const rejected = http.expectOne({ method: 'POST', url: '/api/events/id-2/publish' });
    expect(root().querySelector<HTMLButtonElement>('.review-actions .primary')?.disabled).toBe(true);
    rejected.flush({}, { status: 422, statusText: 'Unprocessable Content' });
    await sees('No se pudo confirmar la publicación.');
    expect(root().querySelector('gtog-event-preview')?.textContent).toContain('Entrada lateral');
    await clickWhenEnabled('Publicar evento');
    http.expectOne({ method: 'POST', url: '/api/events/id-2/publish' }).flush({ ...edited, status: 'PUBLISHED' });
    await sees('¡Evento publicado!');
    expect(root().querySelector('gtog-event-invitation-notice')).toBeNull();
    http.expectNone((request) => request.url.endsWith('/invitations/send'));
  });

  it('clears the end time when the end date is removed and discards metadata only for a changed place', async () => {
    await open('/events/id-2/edit-draft');
    http.expectOne('/api/events/id-2').flush(fixed);
    http.expectOne('/api/events/id-2/guests').flush([]);
    await sees('Añade a tus invitados');
    click('Atrás');
    const endTime = root().querySelector<HTMLInputElement>('#end-time')!;
    expect(endTime.disabled).toBe(false);
    expect(endTime.value).toBe('18:00');
    click('Quitar fecha de finalización');
    expect(endTime.disabled).toBe(true);
    expect(endTime.value).toBe('');
    fill('#end-date', '2027-12-04');
    expect(endTime.disabled).toBe(false);
    expect(endTime.value).toBe('');
    click('Quitar fecha de finalización');
    click('Quitar hora de inicio');
    fill('#place', 'Nueva sala');
    submit();
    const edit = http.expectOne({ method: 'PUT', url: '/api/events/id-2' });
    expect(edit.request.body).toHaveProperty('startDate', fixed.startDate);
    for (const key of ['startTime', 'endDate', 'endTime', 'startsAt', 'endsAt']) {
      expect(edit.request.body).not.toHaveProperty(key);
    }
    expect(edit.request.body.venue).toEqual({ placeName: 'Nueva sala', address: fixed.venue.address });
    edit.flush({}, { status: 422, statusText: 'Unprocessable Content' });
    await sees('No se pudo guardar el evento.');
  });
});
