import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../../app.routes';
import { provideApiHttp } from '../../../core/http/api-xsrf';
import { type ManagedGuest } from '../event-dashboard-data';
import { type EventResponse } from '../event-model';

const account = { id: 'host', name: 'Ana', email: 'ana@example.invalid', timeZone: 'Europe/Madrid', emailVerified: true };
const url = '/api/events/reunion';
const fixed: EventResponse = {
  id: 'reunion', title: 'Reunión', status: 'PUBLISHED', eventType: 'FIXED_DATE', modality: 'ONLINE',
  timeZone: 'Europe/Madrid', startDate: '2028-05-21', onlineAccess: { platform: 'Zoom' },
  responseOptions: [
    { id: 'yes', label: 'Asisto', countsAsAttendance: true },
    { id: 'maybe', label: 'Quizá', countsAsAttendance: false },
    { id: 'no', label: 'No asisto', countsAsAttendance: false },
  ],
};
const poll: EventResponse = {
  ...fixed, eventType: 'DATE_POLL', startDate: undefined, responseOptions: [], responseDeadline: '2028-05-20T19:00',
  datePoll: { pollRevision: 4, candidateDates: [
    { id: 'day-a', date: '2028-05-21', startTime: null },
    { id: 'day-b', date: '2028-05-22', startTime: '18:00:00' },
  ] },
};
const guest = { id: 'guest-a', name: 'Ángela Pérez', email: 'angela@example.invalid', phoneE164: '+34612345678', source: 'HOST', answered: true } satisfies ManagedGuest;
const publicGuest = { id: 'guest-b', name: 'Mar', email: null, phoneE164: null, source: 'PUBLIC_LINK', answered: false } satisfies ManagedGuest;

function panel(guests: readonly ManagedGuest[] = [guest, publicGuest], enabled = false) {
  return {
    guests,
    byOption: [{ optionId: 'yes', count: 1 }],
    publicInvitation: { enabled, joined: 1, limit: 27, open: enabled },
  };
}

describe('host event management', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    document.cookie = 'XSRF-TOKEN=fixture; Path=/';
    TestBed.configureTestingModule({ providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter(routes)] });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    http.verify();
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  async function see(value: string) {
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().textContent).toContain(value);
    });
  }

  async function click(label: string) {
    const button = await vi.waitFor(() => {
      harness.detectChanges();
      const result = [...root().querySelectorAll('button')].find((button) =>
        button.textContent?.trim() === label || button.getAttribute('aria-label') === label);
      expect(result?.matches(':disabled')).toBe(false);
      expect(result?.closest('fieldset')?.disabled ?? false).toBe(false);
      return result!;
    });
    button.click();
    harness.detectChanges();
  }

  function fill(selector: string, value: string, event = 'input') {
    const input = root().querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event(event, { bubbles: true }));
    harness.detectChanges();
  }

  async function refresh(event: EventResponse, response = panel(), link?: string | null) {
    await vi.waitFor(() => http.expectOne({ method: 'GET', url }).flush(event));
    const dashboard = http.expectOne({ method: 'GET', url: url + '/dashboard' });
    expect(dashboard.request.cache).toBe('no-store');
    dashboard.flush(response);
    if (link !== undefined) {
      await vi.waitFor(() => http.expectOne({ method: 'GET', url: url + '/public-invitation' })
        .flush({ enabled: true, path: link }));
    }
    await see(event.title);
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().textContent).not.toMatch(/Procesando cambios…|Cargando datos del evento…/);
    });
  }

  async function open(event: EventResponse, response = panel(), link?: string | null) {
    const navigation = harness.navigateByUrl('/events/reunion/manage');
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(account));
    await navigation;
    await refresh(event, response, link);
  }

  it('shares the overview and links to the existing configuration only for drafts', async () => {
    await open({ ...fixed, status: 'DRAFT' });
    expect(root().querySelector('gtog-event-preview')).not.toBeNull();
    expect(root().querySelector('a[href="/events/reunion/edit-draft?paso=configurar"]')?.textContent)
      .toContain('Editar datos generales');
    expect(root().textContent).not.toContain('Cancelar evento');
    http.expectNone((request) => request.method !== 'GET');
  });

  it('locks used attendance controls and keeps option IDs when editing a published event', async () => {
    await open(fixed);
    expect(root().querySelector('a[href*="edit-draft"]')).toBeNull();
    expect(root().querySelector('a[href="/events/reunion/edit"]')?.textContent).toContain('Editar evento');
    await click('Opciones de respuesta');
    expect(root().querySelector<HTMLInputElement>('[aria-label="Asistencia, opción 1"]')?.disabled).toBe(true);
    expect(root().querySelector<HTMLButtonElement>('[aria-label="Eliminar opción 1"]')?.disabled).toBe(true);
    fill('[aria-label="Opción 1"]', 'Confirmo asistencia');
    await click('＋ Añadir opción');
    fill('[aria-label="Opción 4"]', 'Llevaré bebida');
    await click('Guardar cambios');
    const request = http.expectOne({ method: 'PUT', url: url + '/response-options' });
    expect(request.request.body.responseOptions[0]).toEqual({ id: 'yes', label: 'Confirmo asistencia', countsAsAttendance: true });
    expect(request.request.body.responseOptions[3]).toEqual({ label: 'Llevaré bebida', countsAsAttendance: false });
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('fixture');
    const edited = { ...fixed, responseOptions: [
      { ...fixed.responseOptions[0], label: 'Confirmo asistencia' }, ...fixed.responseOptions.slice(1),
      { id: 'drink', label: 'Llevaré bebida', countsAsAttendance: false },
    ] };
    request.flush(edited);
    await refresh(edited);
    await see('Opciones guardadas.');
  });

  it('reorders without invalidating votes, asks before changing dates and handles an obsolete revision', async () => {
    await open(poll);
    await click('Fechas propuestas');
    await click('Subir fecha 2');
    await click('Guardar cambios');
    const reorder = http.expectOne({ method: 'PUT', url: url + '/candidate-dates' });
    expect(reorder.request.body.pollRevision).toBe(4);
    expect(reorder.request.body.candidateDates.map(({ id }: { id: string }) => id)).toEqual(['day-b', 'day-a']);
    const reordered = { ...poll, datePoll: { pollRevision: 4, candidateDates: [...poll.datePoll!.candidateDates].reverse() } };
    reorder.flush(reordered);
    await refresh(reordered);

    expect(root().querySelector<HTMLInputElement>('[aria-label="Hora opcional, fecha 1"]')?.value).toMatch(/^18:00/);
    await click('Quitar hora de la fecha candidata 1');
    expect(root().querySelector<HTMLInputElement>('[aria-label="Hora opcional, fecha 1"]')?.value).toBe('');
    expect(root().querySelector<HTMLDetailsElement>('gtog-schedule-fields details')?.open).toBe(false);
    expect(root().querySelector<HTMLInputElement>('[aria-label="Fecha candidata 1"]')?.value).toBe('2028-05-22');
    await click('Guardar cambios');
    http.expectNone(url + '/candidate-dates');
    await see('Las respuestas de la ronda actual dejarán de estar vigentes.');
    await click('Confirmar cambio de fechas');
    const write = http.expectOne({ method: 'PUT', url: url + '/candidate-dates' });
    expect(write.request.body).toEqual({ pollRevision: 4, candidateDates: [
      { id: 'day-b', date: '2028-05-22', startTime: null }, { id: 'day-a', date: '2028-05-21', startTime: null },
    ] });
    write.flush({}, { status: 409, statusText: 'Conflict' });
    await see('Recarga el evento y revisa el cambio');
    expect(root().querySelector<HTMLInputElement>('[aria-label="Hora opcional, fecha 1"]')?.value).toBe('');
    http.expectNone(url + '/candidate-dates');
    await click('Recargar datos del evento');
    await refresh({ ...reordered, datePoll: { ...reordered.datePoll!, pollRevision: 5 } });
    await see('se conservan tus cambios');
    expect(root().querySelector<HTMLInputElement>('[aria-label="Hora opcional, fecha 1"]')?.value).toBe('');
    http.expectNone(url + '/candidate-dates');
    await click('Guardar cambios');
    await click('Confirmar cambio de fechas');
    const reviewed = http.expectOne({ method: 'PUT', url: url + '/candidate-dates' });
    expect(reviewed.request.body.pollRevision).toBe(5);
    expect(reviewed.request.body.candidateDates[0].startTime).toBeNull();
    const updated = { ...reordered, datePoll: { pollRevision: 6, candidateDates: reviewed.request.body.candidateDates } };
    reviewed.flush(updated);
    await refresh(updated);
  });

  it.each([
    { event: poll, section: 'Fechas propuestas', field: '[aria-label="Fecha candidata 1"]', value: '2028-05-25' },
    { event: fixed, section: 'Opciones de respuesta', field: '[aria-label="Opción 2"]', value: 'Llevaré bebida' },
  ])('keeps unsaved schedule and deadline changes while adding a guest for $event.eventType', async ({ event, section, field, value }) => {
    await open(event, panel([]));
    await click(section);
    fill(field, value);
    await click('Plazo de respuesta');
    fill('#management-deadline', '2028-05-19T13:00');
    await click('Invitados');
    fill('#management-guest-name', guest.name);
    fill('#management-guest-email', guest.email);
    await click('Incorporar invitado');
    http.expectOne({ method: 'POST', url: url + '/guests' }).flush(guest, { status: 201, statusText: 'Created' });
    await refresh(event, panel([guest]));
    await click(section);
    expect(root().querySelector<HTMLInputElement>(field)?.value).toBe(value);
    await click('Plazo de respuesta');
    expect(root().querySelector<HTMLInputElement>('#management-deadline')?.value).toBe('2028-05-19T13:00');

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await harness.navigateByUrl('/login');
    expect(confirm).toHaveBeenCalledOnce();
    expect(TestBed.inject(Router).url).toBe('/events/reunion/manage');
  });

  it('uses a null deadline for a fixed event and leaves publication state to the backend', async () => {
    await open({ ...fixed, responseDeadline: '2028-05-20T20:00:00' });
    await click('Plazo de respuesta');
    fill('#management-deadline', '');
    await click('Guardar plazo');
    const write = http.expectOne({ method: 'PUT', url: url + '/response-deadline' });
    expect(write.request.body).toEqual({ responseDeadline: null });
    write.flush({}, { status: 409, statusText: 'Conflict' });
    await see('Recarga el evento');
    expect(root().textContent).toContain('Publicado');
    expect(root().textContent).not.toContain('Finalizado');
  });

  it('filters guests and edits a public guest without requiring contact', async () => {
    await open(fixed);
    await click('Invitados');
    fill('#management-guest-search', 'angela');
    expect(root().querySelector('.guest-list')?.textContent).toContain('Ángela Pérez');
    expect(root().querySelector('.guest-list')?.textContent).not.toContain('Mar');
    fill('#management-guest-search', '');
    fill('#management-guest-filter', 'PUBLIC_LINK', 'change');
    await click('Editar a Mar');
    fill('#management-guest-name', 'Mar Soler');
    await click('Guardar invitado');
    const edit = http.expectOne({ method: 'PUT', url: url + '/guests/guest-b' });
    expect(edit.request.body).toEqual({ name: 'Mar Soler', email: null, phone: null });
    const updated = { ...publicGuest, name: 'Mar Soler' };
    edit.flush(updated);
    await refresh(fixed, panel([guest, updated]));
    await see('Invitado actualizado.');
    expect(root().querySelector('.guest-list')?.textContent).toContain('Mar Soler');
  });

  it('adds an individual guest and handles atomically rejected batch rows', async () => {
    await open(fixed, panel([]));
    await click('Invitados');
    await see('Aún no hay invitados añadidos.');
    fill('#management-guest-name', guest.name);
    fill('#management-guest-email', guest.email);
    await see('GTog intentará enviar automáticamente la invitación al nuevo invitado con correo electrónico');
    await click('Incorporar invitado');
    const add = http.expectOne({ method: 'POST', url: url + '/guests' });
    expect(add.request.body).toEqual({ name: guest.name, email: guest.email, phone: null });
    add.flush(guest, { status: 201, statusText: 'Created' });
    await refresh(fixed, panel([guest]));
    await see('Invitado incorporado.');
    await see('Comprobando el envío de las invitaciones por correo…');
    expect(root().querySelector('form gtog-event-invitation-notice')).toBeNull();
    http.expectNone(url + '/invitations/send');
    fill('#management-guest-name', 'Otra persona');
    fill('#management-guest-email', guest.email);
    await click('Añadir al lote');
    await click('Guardar lote');
    const batch = http.expectOne({ method: 'POST', url: url + '/guests/batch' });
    expect(batch.request.body.guests).toEqual([{ name: 'Otra persona', email: guest.email, phone: null }]);
    batch.flush({ errors: [{ index: 0, code: 'DUPLICATE_IN_EVENT' }] }, { status: 409, statusText: 'Conflict' });
    await see('El contacto ya pertenece a este evento.');
    expect(root().querySelector('.batch')?.textContent).toContain('Otra persona');
  });

  it('keeps the guest form on a rate limit and allows an explicit retry', async () => {
    await open(fixed, panel([]));
    await click('Invitados');
    fill('#management-guest-name', guest.name);
    fill('#management-guest-email', guest.email);
    await click('Incorporar invitado');
    const request = http.expectOne({ method: 'POST', url: url + '/guests' });
    request.flush({ code: 'OPERATION_RATE_LIMITED' }, {
      status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '1' },
    });
    await see('Vuelve a intentarlo en 1 segundo.');
    expect(root().querySelector<HTMLInputElement>('#management-guest-name')!.value).toBe(guest.name);
    expect(root().querySelector<HTMLInputElement>('#management-guest-email')!.value).toBe(guest.email);
    http.expectNone((req) => req.url.startsWith(url));
    await click('Incorporar invitado');
    const retry = http.expectOne({ method: 'POST', url: url + '/guests' });
    expect(retry.request.body).toEqual(request.request.body);
    retry.flush({ code: 'OPERATION_DISABLED' }, { status: 503, statusText: 'Unavailable' });
    await see('Esta operación no está disponible en este momento.');
  });

  it.each([
    { status: 'DRAFT', email: 'eva@example.invalid', phone: '' },
    { status: 'PUBLISHED', email: '', phone: '+34612345678' },
  ] as const)('adds a guest without an automatic invitation notice for %o', async ({ status, email, phone }) => {
    const event = { ...fixed, status };
    await open(event, panel([]));
    await click('Invitados');
    fill('#management-guest-name', 'Eva');
    if (email) fill('#management-guest-email', email);
    if (phone) fill('#management-guest-phone', phone);
    expect(root().querySelector('gtog-event-invitation-notice')).toBeNull();
    await click('Incorporar invitado');
    const write = http.expectOne({ method: 'POST', url: url + '/guests' });
    expect(write.request.body).toEqual({ name: 'Eva', email: email || null, phone: phone || null });
    const row = { ...guest, name: 'Eva', email: email || null, phoneE164: phone || null };
    write.flush(row, { status: 201, statusText: 'Created' });
    await refresh(event, panel([row]));
    await see('Invitado incorporado.');
    http.expectNone(url + '/invitations/send');
  });

  it('shows the automatic invitation notice for a published batch and confirms only newly incorporated guests', async () => {
    await open(fixed, panel([guest]));
    await click('Invitados');
    for (const [name, email] of [['Eva', 'eva@example.invalid'], ['Luis', 'luis@example.invalid']]) {
      fill('#management-guest-name', name);
      fill('#management-guest-email', email);
      await click('Añadir al lote');
    }
    await see('GTog intentará enviar automáticamente las invitaciones a los nuevos invitados con correo electrónico');
    await click('Guardar lote');
    const batch = http.expectOne({ method: 'POST', url: url + '/guests/batch' });
    expect(batch.request.body.guests.map(({ email }: { email: string }) => email)).toEqual(['eva@example.invalid', 'luis@example.invalid']);
    const rows = [
      { ...guest, id: 'guest-eva', name: 'Eva', email: 'eva@example.invalid' },
      { ...guest, id: 'guest-luis', name: 'Luis', email: 'luis@example.invalid' },
    ];
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      batch.flush(rows, { status: 201, statusText: 'Created' });
      await refresh(fixed, panel([guest, ...rows]));
      await see('Invitados incorporados.');
      await see('Comprobando el envío de las invitaciones por correo…');
      for (let i = 0; i < 4; i++) {
        vi.advanceTimersByTime(2_000);
        http.expectOne({ method: 'GET', url: url + '/dashboard' }).flush({ guests: [
          { ...guest, invitationStatus: 'SENT', deliveryChannel: 'EMAIL' },
          { ...rows[0], invitationStatus: 'SENT', deliveryChannel: 'EMAIL' },
          { ...rows[1], invitationStatus: 'OPENED', deliveryChannel: null },
        ] });
      }
      vi.advanceTimersByTime(2_000);
      await see('Se han enviado 1 de las 2 invitaciones por correo electrónico');
      expect(root().textContent).not.toContain('Invitaciones enviadas');
      http.expectNone(url + '/invitations/send');
    } finally {
      vi.useRealTimers();
    }
  });

  it('confirms removal of a guest with a response and reads the remaining contacts', async () => {
    await open(poll);
    await click('Invitados');
    await click('Eliminar a Ángela Pérez');
    await see('También se eliminará su disponibilidad de la ronda actual.');
    http.expectNone((request) => request.method === 'DELETE');
    await click('Confirmar eliminación');
    const remove = http.expectOne({ method: 'DELETE', url: url + '/guests/guest-a?confirmDeleteResponse=true' });
    remove.flush(null, { status: 204, statusText: 'No Content' });
    await refresh(poll, panel([publicGuest]));
    await see('Invitado eliminado.');
    expect(root().querySelector('.guest-list')?.textContent).not.toContain('Ángela Pérez');
  });

  it('uses real quota and links, confirms revocation and displays the new link after activation', async () => {
    const enabled = { ...fixed, publicInvitationEnabled: true };
    await open(enabled, panel(undefined, true), '/j/anterior');
    await click('Enlace público');
    await see('1 de 27');
    const input = () => root().querySelector<HTMLInputElement>('#management-public-url');
    expect(input()?.value).toBe(location.origin + '/j/anterior');
    const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    const writeText = vi.fn<(value: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    try {
      await click('Copiar enlace público');
      await see('Enlace público copiado al portapapeles');
      expect(writeText).toHaveBeenCalledWith(location.origin + '/j/anterior');
      http.expectNone((request) => request.method !== 'GET');
    } finally {
      if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }
    await click('Revocar enlace');
    await see('Los invitados que ya se inscribieron se conservan.');
    http.expectNone((request) => request.method === 'PUT');
    await click('Confirmar revocación');
    const revoke = http.expectOne({ method: 'PUT', url: url + '/public-invitation' });
    expect(revoke.request.body).toEqual({ enabled: false });
    revoke.flush({ enabled: false, path: null });
    await refresh(fixed);
    await see('Inscripción pública desactivada.');
    expect(input()).toBeNull();
    await click('Activar inscripción pública');
    const activate = http.expectOne({ method: 'PUT', url: url + '/public-invitation' });
    expect(activate.request.body).toEqual({ enabled: true });
    activate.flush({ enabled: true, path: '/j/nuevo' });
    await refresh(enabled, panel(undefined, true), '/j/nuevo');
    await see('Inscripción abierta.');
    expect(input()?.value).toBe(location.origin + '/j/nuevo');
  });

  it('cancels after explicit confirmation and leaves the result in read-only mode', async () => {
    await open(fixed);
    await click('Cancelar evento');
    await see('Esta acción es irreversible.');
    fill('#cancel-reason', ' Cambio de planes ');
    http.expectNone((request) => request.method === 'POST');
    await click('Confirmar cancelación');
    const cancel = http.expectOne({ method: 'POST', url: url + '/cancel' });
    expect(cancel.request.body).toEqual({ reason: 'Cambio de planes' });
    http.expectNone((request) => request.method === 'DELETE');
    const cancelled = { ...fixed, status: 'CANCELLED' as const, cancellationReason: 'Cambio de planes' };
    cancel.flush(cancelled);
    await refresh(cancelled);
    await see('Cancelado');
    expect(root().textContent).toContain('Cambio de planes');
    expect(root().textContent).not.toContain('Cancelar evento');
    expect(root().querySelector('[aria-label="Eliminar evento"]')).not.toBeNull();
    await click('Invitados');
    expect(root().textContent).not.toContain('Incorporar invitado');
    expect(root().querySelector('[aria-label="Eliminar a Ángela Pérez"]')).toBeNull();
  });
});
