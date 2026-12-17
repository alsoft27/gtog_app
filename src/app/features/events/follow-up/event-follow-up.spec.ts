import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../../app.routes';
import { provideApiHttp } from '../../../core/http/api-xsrf';
import { type EventResponse } from '../event-model';
import { safeWhatsAppUrl } from './invitation-api';

const user = { id: 'host', name: 'Ana', email: 'ana@example.invalid', timeZone: 'Europe/Madrid', emailVerified: true };
const api = '/api/events/reunion';
const fixed: EventResponse = {
  id: 'reunion', title: 'Reunión', status: 'PUBLISHED', eventType: 'FIXED_DATE', modality: 'IN_PERSON',
  timeZone: 'Europe/Madrid', startDate: '2028-05-21', responseOptions: [],
};
const candidates = [
  { id: 'day-a', date: '2028-05-21', startTime: null },
  { id: 'day-b', date: '2028-05-22', startTime: '00:00:00' },
];
const poll: EventResponse = {
  ...fixed, eventType: 'DATE_POLL', startDate: undefined,
  datePoll: { pollRevision: 2, candidateDates: candidates },
};
type TestSelection = { optionId: string; label: string | null; known: boolean };
type TestResponse = { selectedOptions: TestSelection[]; answeredAt: string; updatedAt: string };

function guest(id: string, name: string) {
  return {
    id, name, email: (id + '@example.invalid') as string | null,
    phoneE164: '+34612345678' as string | null, source: 'HOST',
    answered: false as boolean, invitationStatus: 'NOT_SENT', deliveryChannel: null as string | null,
    invitationPath: '/r/prueba-' + id, response: null as TestResponse | null,
  };
}
const ana = guest('ana', 'Ángela Pérez');
const bruno = guest('bruno', 'Bruno');
const carla = guest('carla', 'Carla');
const publicGuest = { ...guest('public', 'Mar'), source: 'PUBLIC_LINK' };
const instant = '2028-05-10T16:00:00Z';

const morning = { optionId: 'morning', label: 'Voy al desayuno', countsAsAttendance: true };
const later = { optionId: 'later', label: 'Solo por la tarde', countsAsAttendance: false };

function answer(...selectedOptions: TestSelection[]): TestResponse {
  return { selectedOptions, answeredAt: instant, updatedAt: instant };
}

function panel(guests: ReturnType<typeof guest>[], forPoll = false) {
  const answered = guests.filter((row) => row.answered).length;
  const rows = forPoll ? guests : guests.map((row) => row.answered && !row.response
    ? { ...row, response: answer({ optionId: morning.optionId, label: morning.label, known: true }) } : row);
  const selectionIds = rows.flatMap((row) => row.response?.selectedOptions.map(({ optionId }) => optionId) ?? []);
  return {
    guests: forPoll ? rows.map((row) => ({ ...row, optionKnown: null })) : rows,
    totals: {
      guests: guests.length, answered, pending: guests.length - answered,
      attending: rows.filter((row) => row.response?.selectedOptions.some(({ optionId }) => optionId === 'morning')).length,
      ...(!forPoll && { totalSelections: selectionIds.length }),
    },
    byOption: forPoll ? [] : [morning, later].map((option) => {
      const count = selectionIds.filter((id) => id === option.optionId).length;
      return { ...option, count, percentage: answered ? count * 100 / answered : 0 };
    }),
    publicInvitation: { enabled: true, joined: 1, limit: 27, open: true },
  };
}

describe('host invitations and follow-up', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let clipboard: PropertyDescriptor | undefined;
  const writeText = vi.fn<(value: string) => Promise<void>>();

  beforeEach(async () => {
    document.cookie = 'XSRF-TOKEN=fixture; Path=/';
    clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    TestBed.configureTestingModule({ providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter(routes)] });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
    else Reflect.deleteProperty(navigator, 'clipboard');
    http.verify();
  });

  const root = () => harness.routeNativeElement!;

  async function see(text: string) {
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().textContent).toContain(text);
    });
  }

  async function flush(event: EventResponse, dashboard: object, rows: { id: string; sentAt: string | null }[]) {
    await vi.waitFor(() => http.expectOne({ method: 'GET', url: api }).flush(event));
    const request = http.expectOne({ method: 'GET', url: api + '/dashboard' });
    expect(request.request.cache).toBe('no-store');
    request.flush(dashboard);
    http.expectOne({ method: 'GET', url: api + '/guests' }).flush(rows);
    await see(event.title);
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().textContent).not.toMatch(/Procesando la operación…|Cargando seguimiento…/);
    });
  }

  async function open(view: 'invitations' | 'tracking', event: EventResponse, dashboard: object,
    rows: { id: string; sentAt: string | null }[] = []) {
    const navigation = harness.navigateByUrl('/events/reunion/' + view);
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(user));
    await navigation;
    await flush(event, dashboard, rows);
  }

  async function click(label: string) {
    await vi.waitFor(() => {
      harness.detectChanges();
      const button = [...root().querySelectorAll('button')].find((node) =>
        node.textContent?.trim() === label || node.getAttribute('aria-label') === label);
      expect(button?.disabled).toBe(false);
      button!.click();
    });
    harness.detectChanges();
  }

  function choose(label: string) {
    const checkbox = [...root().querySelectorAll<HTMLInputElement>('input[type=checkbox]')].find((input) =>
      input.getAttribute('aria-label') === label || input.closest('label')?.textContent?.trim() === label);
    expect(checkbox?.disabled).toBe(false);
    checkbox!.click();
    harness.detectChanges();
  }

  function input(selector: string, value: string, event = 'input') {
    const control = root().querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    control.value = value;
    control.dispatchEvent(new Event(event, { bubbles: true }));
    harness.detectChanges();
  }

  it('shows fixed custom responses first, uses answered guests for percentages and separates opened from sent', async () => {
    const opened = { ...ana, invitationStatus: 'OPENED', answered: true, response: answer({ optionId: 'morning', label: 'Voy al desayuno', known: true }) };
    const archived = { ...bruno, answered: true, invitationStatus: 'SENT', response: answer({ optionId: 'old', label: null, known: false }) };
    await open('tracking', fixed, panel([opened, archived, publicGuest]), [
      { id: 'ana', sentAt: null }, { id: 'bruno', sentAt: instant }, { id: 'public', sentAt: null },
    ]);
    const comparison = root().querySelector('gtog-result-comparison')!;
    const rows = root().querySelector('#guest-heading')!;
    expect(comparison.compareDocumentPosition(rows) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(comparison.textContent).toContain('Voy al desayuno');
    expect(comparison.textContent).toContain('Solo por la tarde');
    expect(comparison.textContent).toContain('1 · 50 %');
    expect(comparison.textContent).toContain('selección de una opción que ya no está disponible.');
    expect(root().querySelector('.metrics > :nth-child(2) dd')?.textContent).toBe('1');
    expect(root().querySelector('time[datetime="' + instant + '"]')).not.toBeNull();
    input('#followup-search', 'angela');
    expect(root().querySelectorAll('.guest-row')).toHaveLength(1);
    expect(root().querySelector('.guest-row')?.textContent).toContain('Enlace abierto');
    input('#followup-search', '');
    input('#followup-source', 'PUBLIC_LINK', 'change');
    expect(root().querySelectorAll('.guest-row')).toHaveLength(1);
    expect(root().querySelector('.guest-row')?.textContent).toContain('Pendiente');
    expect(root().querySelector('#registration-heading')?.parentElement?.textContent).toContain('1 de 27');
  });

  it('shows independent server percentages, counts people and selections separately, and filters by any option', async () => {
    const knownMorning = { optionId: morning.optionId, label: morning.label, known: true };
    const knownLater = { optionId: later.optionId, label: later.label, known: true };
    const rows = [
      { ...ana, answered: true, response: answer(knownMorning, knownLater,
        { optionId: 'old-1', label: null, known: false }, { optionId: 'old-2', label: null, known: false }) },
      { ...bruno, answered: true, response: answer(knownLater) },
      { ...carla, answered: true, response: answer(knownMorning) },
      publicGuest,
    ];
    const data = panel(rows);
    await open('tracking', fixed, {
      ...data,
      byOption: data.byOption.map((option) => ({ ...option, percentage: 66.67 })),
    });
    const comparison = root().querySelector('gtog-result-comparison')!;
    expect(comparison.textContent?.match(/66,67 %/g)).toHaveLength(2);
    expect(comparison.textContent).toContain('puede superar el 100 %');
    expect(comparison.textContent).toContain('selecciones de opciones que ya no están disponibles.');
    const metrics = new Map([...root().querySelectorAll('.metrics .card')].map((card) =>
      [card.querySelector('dt')?.textContent, card.querySelector('dd')?.textContent]));
    expect(metrics.get('Invitados')).toBe('4');
    expect(metrics.get('Han respondido')).toBe('3');
    expect(metrics.get('Pendientes de responder')).toBe('1');
    expect(metrics.get('Asistentes')).toBe('2');
    expect(metrics.get('Total de selecciones')).toBe('6');
    const first = root().querySelector('.guest-row')!;
    expect(first.querySelector('[aria-label="Opciones seleccionadas"]')?.textContent).toContain(later.label);
    const details = first.querySelector('details')!;
    expect(details.open).toBe(false);
    details.querySelector('summary')!.click();
    expect(details.open).toBe(true);
    expect(details.querySelector('li')?.textContent).toBe('Opción ya no disponible');

    input('#followup-option', 'later', 'change');
    const filtered = [...root().querySelectorAll('.guest-row')].map((row) => row.textContent);
    expect(filtered).toHaveLength(2);
    expect(filtered[0]).toContain(ana.name);
    expect(filtered[1]).toContain(bruno.name);
  });

  it('shows all maximum ties and individual availability without summing votes as participants', async () => {
    const yes = { ...ana, answered: true };
    const none = { ...bruno, answered: true };
    const data = {
      ...panel([yes, none, carla], true),
      availability: {
        pollRevision: 2,
        byCandidate: candidates.map((candidate) => ({
          candidateDateId: candidate.id, date: candidate.date, startTime: candidate.startTime,
          count: 1, guests: [{ id: ana.id, name: ana.name }],
        })),
        pendingGuests: [{ id: carla.id, name: carla.name }],
        unavailableGuests: [{ id: bruno.id, name: bruno.name }],
      },
    };
    await open('tracking', poll, data);
    const comparison = root().querySelector('gtog-result-comparison')!;
    expect(comparison.textContent).toContain('2 han respondido');
    expect(comparison.textContent).toContain('1 pendientes');
    expect(comparison.textContent).toContain('domingo, 21 de mayo de 2028');
    expect(comparison.textContent).toContain('lunes, 22 de mayo de 2028 · 00:00:00');
    expect(comparison.textContent?.match(/Mayor disponibilidad · empate/g)).toHaveLength(2);
    expect(comparison.textContent?.match(/33 %/g)).toHaveLength(2);
    expect(root().querySelector('#followup-option')).toBeNull();
    expect(root().querySelector('.metrics')?.textContent).not.toContain('Total de selecciones');
    const selectedDates = root().querySelectorAll('.guest-row:first-child .availability-dates li');
    expect(selectedDates).toHaveLength(2);
    expect(selectedDates[0].textContent).not.toContain('00:00');
    expect(selectedDates[1].textContent).toContain('00:00:00');
    expect(root().querySelector('.guest-row details')).toBeNull();
    expect(root().textContent).toContain('Sin disponibilidad en las fechas propuestas.');
    expect(root().querySelector('.guest-row:last-child .response-status')?.textContent).toBe('Pendiente');
    expect(root().querySelector('a[href*="candidate"]')).toBeNull();
  });

  it('discloses additional dates in the tracking row and copies the link without registering a send', async () => {
    const manyDates = [...candidates, { id: 'day-c', date: '2028-05-23', startTime: null }];
    const event = { ...poll, datePoll: { pollRevision: 2, candidateDates: manyDates } };
    await open('tracking', event, {
      ...panel([{ ...ana, answered: true }], true),
      availability: {
        pollRevision: 2,
        byCandidate: manyDates.map(({ id, date, startTime }) => ({
          candidateDateId: id, date, startTime, count: 1, guests: [{ id: ana.id, name: ana.name }],
        })),
        pendingGuests: [], unavailableGuests: [],
      },
    });
    const row = root().querySelector('.guest-row')!;
    const dates = row.querySelector('details')!;
    expect(dates.open).toBe(false);
    expect(dates.querySelector('summary')?.textContent).toBe('Ver disponibilidad (3)');
    dates.querySelector('summary')!.click();
    expect(dates.open).toBe(true);
    expect(dates.querySelector('li')?.textContent).toContain('martes, 23 de mayo');

    await click('Copiar enlace individual de Ángela Pérez');
    await see('¡Enlace copiado!');
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/r/prueba-ana'));
    expect(row.querySelector('gtog-guest-invitation-status')?.textContent).toContain('Sin envío registrado');
    http.expectNone((request) => request.method !== 'GET');
  });

  it.each([[[], 'Todavía no hay invitados.'], [[ana], 'Todavía no hay respuestas.']] as const)(
    'handles an empty comparison without displaying a percentage', async (rows, text) => {
      await open('tracking', fixed, panel([...rows]));
      expect(root().querySelector('gtog-result-comparison')?.textContent).toContain(text);
      expect(root().querySelector('gtog-result-comparison')?.textContent).not.toContain('%');
    },
  );

  it('requires explicit mail confirmation, retains mixed results and permits a deliberate resend', async () => {
    const dashboard = panel([ana, { ...bruno, invitationStatus: 'SENT' }, carla, publicGuest, { ...guest('reply', 'Eva'), answered: true }]);
    await open('invitations', fixed, dashboard);
    await click('Seleccionar todos los filtrados (5)');
    await click('Enviar correo (3)');
    await see('Se excluirán 2 de los seleccionados');
    http.expectNone((request) => request.method === 'POST');
    await click('Confirmar envío de correos');
    const send = http.expectOne({ method: 'POST', url: api + '/invitations/send' });
    expect(send.request.headers.get('X-XSRF-TOKEN')).toBe('fixture');
    expect(send.request.body).toEqual({ guestIds: ['ana', 'bruno', 'carla'] });
    send.flush({
      results: [
        { guestId: 'ana', status: 'SENT', recorded: false },
        { guestId: 'bruno', status: 'FAILED', code: 'RECIPIENT_REJECTED' },
        { guestId: 'carla', status: 'SKIPPED', reason: 'DAILY_LIMIT' },
      ],
      dailyLimit: { limit: 8, remaining: 0, resetsAt: instant },
    });
    await flush(fixed, dashboard, []);
    expect(root().textContent).toContain('El registro falló');
    expect(root().textContent).toContain('El proveedor rechazó el destinatario');
    expect(root().textContent).toContain('Se alcanzó el límite diario');
    expect(root().textContent).toContain('de 8 disponibles');
    expect(root().textContent).toContain('Envío por verificar');
    choose('Seleccionar a Bruno');
    await click('Enviar correo (1)');
    await click('Confirmar envío de correos');
    const resend = http.expectOne({ method: 'POST', url: api + '/invitations/send' });
    expect(resend.request.body).toEqual({ guestIds: ['bruno'] });
    resend.flush({ results: [{ guestId: 'bruno', status: 'SKIPPED', reason: 'THROTTLED' }],
      dailyLimit: { limit: 8, remaining: 0, resetsAt: instant } });
    await flush(fixed, dashboard, []);
    await see('El servidor aún no permite reenviar el correo.');
  });

  it('retains the selection on an operational rejection and retries only suspended recipients after a partial result', async () => {
    const dashboard = panel([ana, bruno]);
    const email = api + '/invitations/send';
    await open('invitations', fixed, dashboard);
    await click('Seleccionar todos los filtrados (2)');
    await click('Enviar correo (2)');
    await click('Confirmar envío de correos');
    const first = http.expectOne({ method: 'POST', url: email });
    expect(first.request.body).toEqual({ guestIds: ['ana', 'bruno'] });
    first.flush({ code: 'OPERATION_RATE_LIMITED' }, {
      status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '8' },
    });
    await see('Vuelve a intentarlo en 8 segundos.');
    http.expectNone((request) => request.url.startsWith(api));

    await click('Enviar correo (2)');
    await click('Confirmar envío de correos');
    http.expectOne({ method: 'POST', url: email }).flush({
      results: [{ guestId: 'ana', status: 'SENT', recorded: true },
        { guestId: 'bruno', status: 'SKIPPED', reason: 'OPERATION_DISABLED' }],
      dailyLimit: { limit: 8, remaining: 7, resetsAt: instant },
    });
    await flush(fixed, dashboard, []);
    await see('Correo aceptado por el proveedor.');
    await see('Omitido. El envío de correo está suspendido temporalmente.');
    expect(root().textContent).not.toContain('Falló el envío');
    http.expectNone(email);

    await click('Enviar correo (1)');
    await click('Confirmar envío de correos');
    const retry = http.expectOne({ method: 'POST', url: email });
    expect(retry.request.body).toEqual({ guestIds: ['bruno'] });
    retry.flush({ code: 'OPERATION_DISABLED' }, { status: 503, statusText: 'Unavailable' });
    await see('Esta operación no está disponible en este momento.');
  });

  it('prepares WhatsApp separately and records only the explicitly declared recipients', async () => {
    const dashboard = panel([ana, publicGuest, { ...bruno, phoneE164: null }]);
    await open('invitations', fixed, dashboard);
    await click('Seleccionar todos los filtrados (3)');
    await click('Preparar WhatsApp (2)');
    await see('Se excluirán 1 de los seleccionados');
    http.expectNone(api + '/invitations/whatsapp-links');
    await click('Confirmar preparación');
    const generated = http.expectOne({ method: 'POST', url: api + '/invitations/whatsapp-links' });
    expect(generated.request.body).toEqual({ guestIds: ['ana', 'public'] });
    generated.flush({ results: [
      { guestId: 'ana', status: 'READY', url: 'https://wa.me/34612345678?text=Prueba', message: 'Prueba' },
      { guestId: 'public', status: 'SKIPPED', reason: 'NO_PHONE' },
    ] });
    await flush(fixed, dashboard, []);
    expect(root().textContent).toContain('Mensaje preparado.');
    expect(root().textContent).toContain('No hay teléfono de contacto.');
    expect(root().querySelector('a[href^="https://wa.me/"]')?.getAttribute('rel')).toBe('noopener noreferrer');
    http.expectNone(api + '/invitations/whatsapp-sent');
    await click('Copiar mensaje');
    expect(writeText).toHaveBeenCalledWith('Prueba');
    await see('Mensaje copiado');
    choose('He enviado la invitación a Ángela Pérez');
    await click('Registrar envíos seleccionados');
    http.expectNone(api + '/invitations/whatsapp-sent');
    await click('Confirmar envíos manuales');
    const confirm = http.expectOne({ method: 'POST', url: api + '/invitations/whatsapp-sent' });
    expect(confirm.request.body).toEqual({ guestIds: ['ana'] });
    confirm.flush({ results: [{ guestId: 'ana', status: 'MARKED' }] });
    await flush(fixed, panel([{ ...ana, invitationStatus: 'SENT', deliveryChannel: 'WHATSAPP' }, publicGuest]),
      [{ id: 'ana', sentAt: instant }]);
    await see('Envío declarado por el anfitrión.');
    expect(root().querySelector('a[href^="https://wa.me/"]')).toBeNull();
  });

  it('refreshes after a possible partial mail operation and blocks a blind resend for that selection', async () => {
    const rows = panel([ana]);
    await open('invitations', fixed, rows);
    choose('Seleccionar a Ángela Pérez');
    await click('Enviar correo (1)');
    await click('Confirmar envío de correos');
    http.expectOne({ method: 'POST', url: api + '/invitations/send' }).flush({}, { status: 409, statusText: 'Conflict' });
    await flush(fixed, rows, []);
    await see('Puede haber operaciones realizadas.');
    expect(root().textContent).toContain('Envío por verificar');
    http.expectNone((request) => request.method === 'POST');
  });

  it('reloads after a WhatsApp confirmation conflict that may have marked part of the batch', async () => {
    const before = panel([ana, bruno]);
    await open('invitations', fixed, before);
    await click('Seleccionar todos los filtrados (2)');
    await click('Preparar WhatsApp (2)');
    http.expectNone(api + '/invitations/whatsapp-links');
    await click('Confirmar preparación');
    http.expectOne({ method: 'POST', url: api + '/invitations/whatsapp-links' }).flush({
      results: [ana, bruno].map(({ id }) => ({
        guestId: id, status: 'READY', url: 'https://wa.me/34612345678?text=Prueba', message: 'Prueba',
      })),
    });
    await flush(fixed, before, []);
    for (const anchor of root().querySelectorAll<HTMLAnchorElement>('a[href^="https://wa.me/"]')) {
      anchor.addEventListener('click', (event) => event.preventDefault(), { once: true });
      anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      harness.detectChanges();
    }
    choose('He enviado la invitación a Ángela Pérez');
    choose('He enviado la invitación a Bruno');
    await click('Registrar envíos seleccionados');
    await click('Confirmar envíos manuales');
    const confirm = http.expectOne({ method: 'POST', url: api + '/invitations/whatsapp-sent' });
    expect(confirm.request.body).toEqual({ guestIds: ['ana', 'bruno'] });
    confirm.flush({}, { status: 409, statusText: 'Conflict' });
    await flush({ ...fixed, status: 'CANCELLED' },
      panel([{ ...ana, invitationStatus: 'SENT', deliveryChannel: 'WHATSAPP' }, bruno]), []);
    await see('Puede haber operaciones realizadas.');
    expect(root().querySelector('.status-label[data-status="SENT"]')?.textContent).toBe('Enviada');
    expect(root().querySelector('.metrics > :nth-child(4) dd')?.textContent).toBe('1');
    expect(root().querySelector('a[href^="https://wa.me/"]')).toBeNull();
    http.expectNone((request) => request.method === 'POST');
  });

  it('retries a failed tracking read and shows the complete response state', async () => {
    const navigation = harness.navigateByUrl('/events/reunion/tracking');
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(user));
    await navigation;
    await see('Cargando seguimiento');
    await vi.waitFor(() => http.expectOne(api).flush(fixed));
    http.expectOne(api + '/guests').flush([]);
    http.expectOne(api + '/dashboard').flush({}, { status: 500, statusText: 'Internal Server Error' });
    await see('No se pudo actualizar el seguimiento');
    await click('Volver a consultar');
    await flush(fixed, panel([{ ...ana, answered: true }]), []);
    await see('Todos los invitados han respondido.');
    expect(root().textContent).toContain('100 %');
  });

  it('keeps a closed event read-only and copies a personal link without writes', async () => {
    await open('invitations', { ...fixed, status: 'CANCELLED' }, panel([ana]));
    expect(root().textContent).toContain('Cancelado');
    expect(root().querySelector('[aria-label="Seleccionar a Ángela Pérez"]')).toBeNull();
    await click('Copiar enlace individual de Ángela Pérez');
    expect(writeText).toHaveBeenCalledWith(location.origin + '/r/prueba-ana');
    http.expectNone((request) => request.method === 'POST');
  });

  it('shows channel restrictions separately from status, combines quick filters with search and keeps hidden selections', async () => {
    const replied = { ...carla, answered: true };
    const invalid = { ...guest('invalid', 'Contacto inválido'), email: null, phoneE164: '123' };
    const opened = { ...bruno, invitationStatus: 'OPENED' };
    const rows = [ana, opened, replied, publicGuest, invalid];
    await open('invitations', fixed, panel(rows), [
      { id: 'bruno', sentAt: instant },
    ]);
    const metrics = () => [...root().querySelectorAll('.metrics dd')].map((value) => value.textContent);
    expect(metrics()).toEqual(['5', '2', '3', '4']);
    expect(root().textContent).toContain('Teléfono no válido');
    expect(root().textContent).toContain('Ya ha respondido');
    expect(root().querySelector('.status-label[data-status="OPENED"]')?.textContent).toBe('Enlace abierto');
    await click('Con correo disponible');
    expect(root().querySelectorAll('.invitation-guest')).toHaveLength(2);
    input('#followup-search', 'angela');
    await click('Seleccionar todos los filtrados (1)');
    input('#followup-search', '');
    await click('Enviados');
    await see('1 fuera del filtro');
    expect(root().querySelectorAll('.invitation-guest')).toHaveLength(1);
    expect(root().querySelector('.invitation-guest')?.textContent).toContain('Bruno');
    choose('Seleccionar a Bruno');
    await see('Enviar correo (2)');
    await see('Preparar WhatsApp (2)');
    await click('Sin envío registrado');
    expect(root().querySelectorAll('.invitation-guest')).toHaveLength(4);
    await click('Con WhatsApp disponible');
    input('#followup-search', '+34 612 345 678');
    expect(root().querySelectorAll('.invitation-guest')).toHaveLength(3);
    await click('Limpiar selección');
    await see('0 seleccionados');
    const send = [...root().querySelectorAll<HTMLButtonElement>('.send-actions button')];
    expect(send.every((button) => button.disabled)).toBe(true);
    http.expectNone((request) => request.method === 'POST');
  });

  it('reads new invitation status on manual refresh and leaves the panel idle between refreshes', async () => {
    const invitee = guest('update', 'Elena');
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      await open('tracking', fixed, panel([invitee]));
      expect(root().querySelector('.status-label')?.textContent).toBe('Sin envío registrado');
      expect(root().textContent).toContain('puede corresponder a un envío pendiente, omitido, fallido o sin registrar');
      vi.advanceTimersByTime(60_000);
      http.expectNone((request) => request.url.startsWith(api));
      await click('Actualizar seguimiento');
      await flush(fixed, panel([{ ...invitee, invitationStatus: 'SENT', deliveryChannel: 'EMAIL' }]), []);
      expect(root().querySelector('.status-label')?.textContent).toBe('Enviada');
      vi.advanceTimersByTime(60_000);
      http.expectNone((request) => request.url.startsWith(api));
    } finally {
      vi.useRealTimers();
    }
  });

  it('selects all filtered guests across pagination and shows how many remain beyond the batch limit', async () => {
    const rows = Array.from({ length: 23 }, (_, index) => guest('bulk-' + index, 'Invitado ' + index));
    await open('invitations', fixed, panel(rows));
    expect(root().querySelectorAll('.invitation-guest')).toHaveLength(20);
    await click('Seleccionar todos los filtrados (23)');
    await see('23 seleccionados');
    await see('Preparar WhatsApp (23)');
    await click('Enviar correo (20)');
    await see('3 invitados aptos quedarán seleccionados');
    await click('Confirmar envío de correos');
    const send = http.expectOne({ method: 'POST', url: api + '/invitations/send' });
    expect(send.request.body.guestIds).toEqual(rows.slice(0, 20).map(({ id }) => id));
    send.flush({
      results: rows.slice(0, 20).map(({ id }) => ({ guestId: id, status: 'SENT', recorded: true })),
      dailyLimit: { limit: 50, remaining: 30, resetsAt: null },
    });
    await flush(fixed, panel(rows), []);
    await see('3 seleccionados');
  });

  it('announces a successful copy and offers manual copy when the clipboard rejects it', async () => {
    await open('invitations', fixed, panel([ana, bruno]));
    await click('Copiar enlace individual de Ángela Pérez');
    await see('Enlace de invitación copiado al portapapeles');
    expect(root().querySelector('gtog-copy-button button')?.textContent).toContain('¡Enlace copiado!');
    expect(root().querySelector('gtog-copy-button [aria-live=polite]')?.textContent).toContain('Enlace de invitación copiado');
    expect(writeText).toHaveBeenCalledWith(location.origin + '/r/prueba-ana');

    writeText.mockRejectedValueOnce(new Error('Clipboard denied'));
    await click('Copiar enlace individual de Bruno');
    await see('Copia el texto manualmente.');
    const rows = root().querySelectorAll('.invitation-guest');
    expect(rows[1].querySelector('textarea')?.value).toBe(location.origin + '/r/prueba-bruno');
    expect(rows[1].querySelector('.toast')).toBeNull();
    expect(rows[1].querySelector('.status-label')?.textContent).toBe('Sin envío registrado');
    http.expectNone((request) => request.method === 'POST');
  });

  it('rejects foreign WhatsApp links and malformed recipients', () => {
    expect(safeWhatsAppUrl('https://wa.me.example.invalid/34612345678?text=Hola')).toBeNull();
    expect(safeWhatsAppUrl('https://wa.me/no-valido?text=Hola')).toBeNull();
  });
});
