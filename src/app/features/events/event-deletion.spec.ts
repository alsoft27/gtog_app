import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { provideApiHttp } from '../../core/http/api-xsrf';
import { type EventResponse, type EventStatus, type EventSummaryResponse } from './event-model';

const account = { id: 'host', name: 'Ana', email: 'ana@example.invalid', timeZone: 'Europe/Madrid', emailVerified: true };
const event: EventResponse = {
  id: 'evento+2028 @ñ', title: 'Reunión <equipo>', status: 'PUBLISHED', modality: 'IN_PERSON',
  eventType: 'FIXED_DATE', startDate: '2028-05-21', timeZone: 'Europe/Madrid', responseOptions: [],
};
const summary: EventSummaryResponse = { ...event, totalGuests: 3, answered: 2, pending: 1, attending: 1 };
const url = '/api/events/' + encodeURIComponent(event.id);
const statuses: readonly EventStatus[] = ['DRAFT', 'PUBLISHED', 'CANCELLED', 'FINISHED'];
const panel = { guests: [], byOption: [], publicInvitation: { enabled: false, joined: 0, limit: 27, open: false } };

describe('permanent event deletion', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  const root = () => harness.routeNativeElement!;
  const dialog = () => root().querySelector<HTMLDialogElement>('dialog')!;
  const trigger = () => root().querySelector<HTMLButtonElement>('[aria-label="Eliminar evento"]')!;
  const get = (url: string) => vi.waitFor(() => http.expectOne({ method: 'GET', url }));
  const deleteRequest = () => http.expectOne({ method: 'DELETE', url });
  const noDelete = () => http.expectNone((request) => request.method === 'DELETE');

  beforeEach(async () => {
    document.cookie = 'XSRF-TOKEN=delete-test; Path=/';
    TestBed.configureTestingModule({ providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter(routes)] });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
    vi.restoreAllMocks();
    http.verify();
  });

  async function navigate(path: string) {
    const navigation = harness.navigateByUrl(path);
    (await get('/api/auth/me')).flush(account);
    await navigation;
  }

  async function dashboard(events = [summary]) {
    await navigate('/events');
    (await get('/api/events')).flush(events);
    harness.detectChanges();
  }

  async function manage(status: EventStatus) {
    await navigate(url.replace('/api', '') + '/manage');
    (await get(url)).flush({ ...event, status });
    (await get(url + '/dashboard')).flush(panel);
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(trigger()?.disabled).toBe(false);
    });
  }

  function button(label: string, scope: ParentNode = root()): HTMLButtonElement {
    return [...scope.querySelectorAll('button')].find((item) => item.textContent?.trim() === label)!;
  }

  function press(label: string, scope: ParentNode = root()): void {
    button(label, scope).click();
    harness.detectChanges();
  }

  function open(): void {
    trigger().click();
    harness.detectChanges();
    expect(dialog().open).toBe(true);
  }

  async function see(message: string) {
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(root().textContent).toContain(message);
    });
  }

  it('shows a destructive action in Organizo in all four states and supports keyboard cancellation', async () => {
    await dashboard(statuses.map((status, i) => ({ ...summary, id: 'evento-' + i, status })));
    expect(root().querySelectorAll('article [aria-label="Eliminar evento"]')).toHaveLength(4);
    expect(trigger().title).toBe('Eliminar evento');
    const opener = trigger();
    open();
    expect(TestBed.inject(Router).url).toBe('/events');
    expect(dialog().textContent).toContain('Reunión <equipo>');
    expect(dialog().querySelector('equipo')).toBeNull();
    expect(dialog().textContent).toContain('Esta acción no se puede deshacer');
    expect(document.activeElement).toBe(button('Cancelar', dialog()));
    noDelete();
    dialog().dispatchEvent(new Event('cancel', { cancelable: true }));
    harness.detectChanges();
    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(opener);
    open();
    press('Cancelar', dialog());
    expect(dialog().open).toBe(false);
    noDelete();
  });

  it.each(statuses)('offers deletion from management for %s and keeps cancellation separate', async (status) => {
    await manage(status);
    expect(!!button('Cancelar evento')).toBe(status === 'PUBLISHED');
    open();
    expect(dialog().textContent).toContain('¿Eliminar evento?');
    press('Cancelar', dialog());
    noDelete();
    http.expectNone((request) => request.url.endsWith('/cancel'));
  });

  it('preserves filters and sort, counts the event until 204 and updates the empty states', async () => {
    const other: EventSummaryResponse = { ...summary, id: 'otro', title: 'Otro evento', status: 'DRAFT' };
    await dashboard([summary, other]);
    press('Publicados');
    const order = root().querySelector<HTMLSelectElement>('#event-order')!;
    order.value = 'title';
    order.dispatchEvent(new Event('change'));
    harness.detectChanges();
    open();
    const confirm = button('Eliminar evento', dialog());
    confirm.click();
    confirm.click();
    harness.detectChanges();
    const request = deleteRequest();
    expect(request.request.body).toBeNull();
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('delete-test');
    expect(confirm.disabled).toBe(true);
    expect(dialog().textContent).toContain('Eliminando evento');
    expect(root().querySelector('article')).not.toBeNull();
    noDelete();
    request.flush(null, { status: 204, statusText: 'No Content' });
    await see('Evento eliminado correctamente');
    expect(dialog().open).toBe(false);
    expect(root().querySelector('#event-order')).toHaveProperty('value', 'title');
    expect(button('Publicados').getAttribute('aria-pressed')).toBe('true');
    expect(root().textContent).toContain('No hay eventos que coincidan con los filtros');
    expect([...root().querySelectorAll('.stat strong')].map((item) => item.textContent)).toEqual(['1', '0', '3', '2']);
    press('Todos');
    open();
    press('Eliminar evento', dialog());
    http.expectOne({ method: 'DELETE', url: '/api/events/otro' }).flush(null, { status: 204, statusText: 'No Content' });
    await see('Todavía no tienes eventos');
    expect(root().querySelector('.stat strong')?.textContent).toBe('0');
  });

  it('returns from a confirmed management deletion to Organizo with the success message', async () => {
    await manage('FINISHED');
    open();
    press('Eliminar evento', dialog());
    deleteRequest().flush(null, { status: 204, statusText: 'No Content' });
    (await get('/api/auth/me')).flush(account);
    (await get('/api/events')).flush([]);
    await see('Evento eliminado correctamente');
    expect(TestBed.inject(Router).url).toBe('/events');
  });

  it('keeps the session-expiry flow and does not retry', async () => {
    await dashboard();
    open();
    press('Eliminar evento', dialog());
    deleteRequest().flush({}, { status: 401, statusText: 'Unauthorized' });
    await see('Tu sesión ha caducado');
    expect(TestBed.inject(Router).url).toBe('/login?sesion=caducada');
    noDelete();
  });

  it('checks the session after 403 and requires confirmation for a new attempt', async () => {
    await dashboard();
    open();
    press('Eliminar evento', dialog());
    deleteRequest().flush({}, { status: 403, statusText: 'Forbidden' });
    (await get('/api/auth/me')).flush(account);
    await see('No se pudo validar la solicitud');
    expect(root().querySelector('article')).not.toBeNull();
    expect(button('Eliminar evento', dialog()).disabled).toBe(false);
    noDelete();
  });

  it('uses the expired-session path when 403 precedes authentication', async () => {
    await dashboard();
    open();
    press('Eliminar evento', dialog());
    deleteRequest().flush({}, { status: 403, statusText: 'Forbidden' });
    (await get('/api/auth/me')).flush({}, { status: 401, statusText: 'Unauthorized' });
    await see('Tu sesión ha caducado');
    expect(TestBed.inject(Router).url).toBe('/login?sesion=caducada');
    noDelete();
  });

  it('treats a 404 in Organizo as an unavailable event and updates counts without claiming success', async () => {
    await dashboard();
    open();
    press('Eliminar evento', dialog());
    deleteRequest().flush({}, { status: 404, statusText: 'Not Found' });
    await see('El evento ya no está disponible.');
    await see('Todavía no tienes eventos');
    expect(root().textContent).not.toContain('Evento eliminado correctamente');
    noDelete();
  });

  it('reloads the authorized event on conflict and only retries after a new confirmation', async () => {
    await dashboard();
    open();
    press('Eliminar evento', dialog());
    deleteRequest().flush({}, { status: 409, statusText: 'Conflict' });
    expect(button('Eliminar evento', dialog()).disabled).toBe(true);
    (await get(url)).flush({ ...event, title: 'Título actualizado' });
    await see('Se produjo un conflicto transitorio');
    expect(dialog().textContent).toContain('Título actualizado');
    noDelete();
    press('Eliminar evento', dialog());
    deleteRequest().flush(null, { status: 204, statusText: 'No Content' });
    await see('Evento eliminado correctamente');
  });

  it('keeps an uncertain result and allows another read when verification fails', async () => {
    await dashboard();
    open();
    press('Eliminar evento', dialog());
    deleteRequest().error(new ProgressEvent('error'));
    (await get(url)).flush({}, { status: 500, statusText: 'Internal Server Error' });
    await see('No se pudo confirmar el resultado');
    expect(root().querySelector('article')).not.toBeNull();
    expect(button('Eliminar evento', dialog())).toBeUndefined();
    press('Cancelar', dialog());
    open();
    (await get(url)).flush({}, { status: 500, statusText: 'Internal Server Error' });
    await see('No se pudo confirmar el resultado');
    press('Volver a consultar', dialog());
    (await get(url)).flush(event);
    await see('El evento sigue disponible');
    expect(button('Eliminar evento', dialog()).disabled).toBe(false);
    expect(root().textContent).not.toContain('Evento eliminado correctamente');
    noDelete();
  });

  it('shows the management event as unavailable if the read after an uncertain delete returns 404', async () => {
    await manage('CANCELLED');
    open();
    press('Eliminar evento', dialog());
    deleteRequest().flush({}, { status: 500, statusText: 'Internal Server Error' });
    (await get(url)).flush({}, { status: 404, statusText: 'Not Found' });
    await see('Evento no disponible');
    expect(trigger()).toBeNull();
    expect(root().textContent).not.toContain('Evento eliminado correctamente');
    noDelete();
  });
});
