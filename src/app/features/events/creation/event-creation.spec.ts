import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../../app.routes';
import { provideApiHttp } from '../../../core/http/api-xsrf';

const account = { id: 'host-1', name: 'Ana', email: 'ana@example.invalid', timeZone: 'Europe/Madrid', emailVerified: true };
const poll = {
  id: 'id-1', title: 'Encuentro', description: '', timeZone: 'Europe/Madrid', modality: 'ONLINE',
  eventType: 'DATE_POLL', status: 'DRAFT', responseDeadline: '2027-12-01T09:00',
  datePoll: { pollRevision: 0, candidateDates: [
    { id: 'date-a', date: '2027-12-02', startTime: null },
    { id: 'date-b', date: '2027-12-09', startTime: '18:30' },
  ] }, responseOptions: [], onlineAccess: { platform: 'Jitsi', url: 'https://example.invalid/meeting', linkVisibility: 'ALWAYS' },
  publicInvitationEnabled: false, allowResponseChange: true,
};

const fixed = {
  id: 'id-2', title: 'Encuentro fijo', timeZone: 'Europe/Madrid', modality: 'IN_PERSON', eventType: 'FIXED_DATE',
  status: 'DRAFT', startDate: '2027-12-02', startTime: '15:00', endDate: '2027-12-02', endTime: '18:00',
  responseDeadline: null,
  venue: { placeName: 'Sala', address: 'Calle Mayor', latitude: 1, longitude: 2, placeId: 'id-real-en-fixture' },
  responseOptions: [
    { id: 'opt-a', label: 'Asisto', countsAsAttendance: true },
    { id: 'opt-b', label: 'No asisto', countsAsAttendance: false },
  ],
};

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

    await clickWhenEnabled('Publicar evento');
    http.expectOne({ method: 'POST', url: '/api/events/id-1/publish' })
      .flush({ ...poll, publicInvitationEnabled: true, status: 'PUBLISHED' });
    await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/events/id-1/public-invitation' })
      .flush({ enabled: true, path: '/j/prueba-1' }));
    await sees('¡Tu evento está publicado!');
    await sees('/j/prueba-1');
    http.expectNone((request) => /send|whatsapp/.test(request.url));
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
    await clickWhenEnabled('Publicar evento');
    const rejected = http.expectOne({ method: 'POST', url: '/api/events/id-2/publish' });
    expect(root().querySelector<HTMLButtonElement>('.review-actions .primary')?.disabled).toBe(true);
    rejected.flush({}, { status: 422, statusText: 'Unprocessable Content' });
    await sees('No se pudo confirmar la publicación.');
    expect(root().querySelector('gtog-event-preview')?.textContent).toContain('Entrada lateral');
    await clickWhenEnabled('Publicar evento');
    http.expectOne({ method: 'POST', url: '/api/events/id-2/publish' }).flush({ ...edited, status: 'PUBLISHED' });
    await sees('¡Tu evento está publicado!');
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
