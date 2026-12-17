import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideApiHttp } from '../../../core/http/api-xsrf';
import { type EventStatus } from '../event-model';
import { EventWall } from './event-wall';
import { commentDraft, type EventCommentData, type WallAccess } from './event-wall-model';

const older = { id: '00000000-0000-4000-8000-000000000001', authorName: 'Invitada de prueba', authorType: 'GUEST',
  text: 'Hola', createdAt: '2026-07-14T07:09:00Z', canDelete: false } satisfies EventCommentData;
const newer = { id: '00000000-0000-4000-8000-000000000002', authorName: 'Anfitrión de prueba', authorType: 'HOST',
  text: 'Confirmado', createdAt: '2026-07-14T07:10:00Z', canDelete: true } satisfies EventCommentData;
const hostPath = '/api/events/evt/comments';
const guestPath = '/api/invitations/token/comments';

describe('comment text', () => {
  it('counts Unicode code points and normalizes line endings and exterior Java whitespace', () => {
    expect(commentDraft('\u00a0  \r\n🎉\t💬\rSegunda línea\u2007')).toEqual({
      text: '🎉\t💬\nSegunda línea', length: 17, hasInvalidCharacters: false,
    });
    expect(commentDraft('😀'.repeat(500)).length).toBe(500);
    expect(commentDraft('\u2003\n\t').length).toBe(0);
    for (const bad of ['\u0000texto', '\u000btexto', '\u009ftexto', '\ud800']) {
      expect(commentDraft(bad).hasInvalidCharacters).toBe(true);
    }
  });
});

describe('event wall', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<EventWall>;
  let root: HTMLElement;
  const page = (items: EventCommentData[] = [], nextCursor: string | null = null, canPost = true) => ({ items, nextCursor, canPost });

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=prueba; Path=/';
    TestBed.configureTestingModule({ providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
    http.verify();
  });

  function mount(kind: WallAccess['kind'], status: EventStatus, id = kind === 'host' ? 'evt' : 'token') {
    fixture = TestBed.createComponent(EventWall);
    root = fixture.nativeElement;
    fixture.componentRef.setInput('accessKind', kind);
    fixture.componentRef.setInput('accessId', id);
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
  }

  function button(label: string): HTMLButtonElement {
    return [...root.querySelectorAll('button')].find((item) => item.textContent?.trim() === label)!;
  }

  function press(label: string): void {
    button(label).click();
    fixture.detectChanges();
  }

  function write(value: string) {
    const field = root.querySelector('textarea')!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function submit(): void {
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  }

  function texts() {
    return [...root.querySelectorAll('gtog-event-comment article > p')].map((p) => p.textContent);
  }

  it.each(['GET', 'POST', 'DELETE'])('redirects an expired host session after a wall %s without another wall request', (method) => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    mount('host', 'PUBLISHED');
    const initial = http.expectOne({ method: 'GET', url: hostPath });
    if (method !== 'GET') {
      initial.flush(page([newer]));
      fixture.detectChanges();
      if (method === 'POST') {
        write('Mensaje pendiente');
        submit();
      } else {
        press('Eliminar');
        press('Eliminar comentario');
      }
    }
    const request = method === 'GET' ? initial : http.expectOne({
      method, url: method === 'POST' ? hostPath : hostPath + '/' + newer.id,
    });
    request.flush({}, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/login'], { queryParams: { sesion: 'caducada' }, replaceUrl: true });
    expect(texts()).toEqual([]);
    http.expectNone({ method: 'GET', url: hostPath });
  });

  it('keeps a guest wall 401 local to the invitation', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    mount('guest', 'PUBLISHED');
    http.expectOne(guestPath).flush({}, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(root.textContent).toContain('Ya no tienes acceso al muro');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('honors host CSRF, validates and posts once, then moderates only after confirmation and HTTP 204', () => {
    mount('host', 'DRAFT');
    const read = http.expectOne({ method: 'GET', url: hostPath });
    expect(read.request.params.has('limit')).toBe(false);
    read.flush(page([{ ...older, canDelete: true }]));
    fixture.detectChanges();
    expect(button('Publicar').disabled).toBe(true);
    write(' \u00a0 ');
    expect(button('Publicar').disabled).toBe(true);
    write('😀'.repeat(501));
    expect(button('Publicar').disabled).toBe(true);
    expect(root.textContent).toContain('501 de 500');
    write('😀'.repeat(500));
    expect(button('Publicar').disabled).toBe(false);
    write(' Hola\n<em>equipo</em> 🎉 ');
    submit();
    submit();
    const post = http.expectOne({ method: 'POST', url: hostPath });
    expect(post.request.body).toEqual({ text: 'Hola\n<em>equipo</em> 🎉' });
    expect(post.request.headers.get('X-XSRF-TOKEN')).toBe('prueba');
    expect(post.request.headers.get('Idempotency-Key')).toMatch(/^[a-f0-9-]{36}$/);
    expect(texts()).toEqual(['Hola']);
    post.flush({ ...newer, text: post.request.body.text }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(texts()).toEqual(['Hola\n<em>equipo</em> 🎉', 'Hola']);
    expect(root.querySelector('article em')).toBeNull();
    expect(root.querySelector('textarea')?.value).toBe('');
    expect(root.querySelector('[role=status]')?.textContent).toContain('Comentario publicado');
    expect(root.querySelector('time')?.dateTime).toBe(newer.createdAt);
    expect(root.querySelector('.host-label')?.textContent).toBe('Anfitrión');

    const remove = root.querySelectorAll<HTMLButtonElement>('.delete')[1]; // Host moderates a guest.
    remove.click();
    fixture.detectChanges();
    expect(root.querySelector('dialog')?.open).toBe(true);
    press('Cancelar');
    expect(root.querySelector('dialog')?.open).toBe(false);
    http.expectNone({ method: 'DELETE', url: hostPath + '/' + older.id });
    remove.click();
    fixture.detectChanges();
    press('Eliminar comentario');
    const deletion = http.expectOne({ method: 'DELETE', url: hostPath + '/' + older.id });
    expect(deletion.request.headers.get('X-XSRF-TOKEN')).toBe('prueba');
    expect(texts()).toHaveLength(2);
    deletion.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(texts()).toHaveLength(1);
    expect(root.textContent).toContain('Comentario eliminado');
  });

  it('uses the guest endpoints in FINISHED, reuses the UUID after a lost response and deduplicates HTTP 200', () => {
    mount('guest', 'FINISHED');
    const read = http.expectOne({ method: 'GET', url: guestPath });
    expect(read.request.referrerPolicy).toBe('no-referrer');
    expect(read.request.withCredentials).toBe(true);
    read.flush(page([newer]));
    fixture.detectChanges();
    expect(root.querySelectorAll('.delete')).toHaveLength(1);
    write('Hola');
    submit();
    const first = http.expectOne({ method: 'POST', url: guestPath });
    const key = first.request.headers.get('Idempotency-Key');
    expect(first.request.headers.get('X-XSRF-TOKEN')).toBe('prueba');
    expect(first.request.withCredentials).toBe(true);
    first.error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(root.querySelector('textarea')?.value).toBe('Hola');
    expect(root.textContent).not.toContain('Comentario publicado');
    http.expectNone({ method: 'POST', url: guestPath });

    press('Actualizar comentarios');
    http.expectOne(guestPath).flush(page([{ ...older, canDelete: true }, { ...newer, canDelete: false }]));
    fixture.detectChanges();
    submit();
    const retry = http.expectOne({ method: 'POST', url: guestPath });
    expect(retry.request.headers.get('Idempotency-Key')).toBe(key);
    retry.flush({ ...older, canDelete: true });
    fixture.detectChanges();
    expect(texts()).toEqual(['Confirmado', 'Hola']);
    expect(root.querySelectorAll('.delete')).toHaveLength(1);
    press('Eliminar');
    press('Eliminar comentario');
    const deletion = http.expectOne({ method: 'DELETE', url: guestPath + '/' + older.id });
    expect(deletion.request.headers.get('X-XSRF-TOKEN')).toBe('prueba');
    deletion.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(texts()).toEqual(['Confirmado']);
    http.expectNone('/api/auth/me');
  });

  it('uses the authenticated participation wall for reading, posting and deleting the same guest author', () => {
    const path = '/api/participations/event/comments';
    mount('participant', 'FINISHED', 'event');
    const read = http.expectOne({ method: 'GET', url: path });
    expect(read.request.withCredentials).toBe(true);
    read.flush(page([{ ...older, canDelete: true }, { ...newer, canDelete: false }]));
    fixture.detectChanges();
    expect(root.querySelectorAll('.delete')).toHaveLength(1);
    write('Desde Participo');
    submit();
    const post = http.expectOne({ method: 'POST', url: path });
    expect(post.request.body).toEqual({ text: 'Desde Participo' });
    expect(post.request.headers.get('X-XSRF-TOKEN')).toBe('prueba');
    expect(post.request.headers.get('Idempotency-Key')).toMatch(/^[a-f0-9-]{36}$/);
    post.flush({ ...newer, id: 'my-new-comment', text: 'Desde Participo', canDelete: false }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    press('Eliminar');
    press('Eliminar comentario');
    const deletion = http.expectOne({ method: 'DELETE', url: path + '/' + older.id });
    expect(deletion.request.headers.get('X-XSRF-TOKEN')).toBe('prueba');
    deletion.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(texts()).toContain('Desde Participo');
    expect(root.querySelectorAll('.delete')).toHaveLength(0);
  });

  it('treats the cursor as opaque, deduplicates overlapping pages and resets pagination on refresh', () => {
    mount('guest', 'PUBLISHED', 'token/opaque');
    const path = '/api/invitations/token%2Fopaque/comments';
    http.expectOne(path).flush(page([newer], 'a+/=%?#'));
    fixture.detectChanges();
    press('Ver comentarios anteriores');
    const next = http.expectOne((req) => req.url === path && req.params.get('cursor') === 'a+/=%?#');
    expect(root.textContent).toContain('Cargando comentarios anteriores');
    next.flush(page([newer, older]));
    fixture.detectChanges();
    expect(texts()).toEqual(['Confirmado', 'Hola']);
    expect(button('Ver comentarios anteriores')).toBeUndefined();
    press('Actualizar comentarios');
    http.expectOne(path).flush(page([newer], 'nuevo'));
    fixture.detectChanges();
    expect(texts()).toEqual(['Confirmado']);
    expect(button('Ver comentarios anteriores')).toBeDefined();
  });

  it('waits for Retry-After, keeps the draft intact and cancels its timer on destroy', () => {
    mount('guest', 'PUBLISHED');
    http.expectOne(guestPath).flush(page());
    fixture.detectChanges();
    expect(root.textContent).toContain('¡Inicia la conversación!');
    const rateLimit = { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '3' } };
    vi.useFakeTimers();
    write('Hola');
    submit();
    const post = http.expectOne({ method: 'POST', url: guestPath });
    const key = post.request.headers.get('Idempotency-Key');
    post.flush({ code: 'COMMENT_RATE_LIMIT' }, rateLimit);
    fixture.detectChanges();
    expect(root.querySelector('textarea')?.value).toBe('Hola');
    expect(root.textContent).toContain('Espera unos segundos');
    vi.advanceTimersByTime(2999);
    fixture.detectChanges();
    submit();
    expect(button('Publicar').disabled).toBe(true);
    http.expectNone({ method: 'POST', url: guestPath });
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(button('Publicar').disabled).toBe(false);
    submit();
    const retry = http.expectOne({ method: 'POST', url: guestPath });
    expect(retry.request.headers.get('Idempotency-Key')).toBe(key);
    retry.flush({ code: 'COMMENT_RATE_LIMIT' }, rateLimit);
    const clear = vi.spyOn(globalThis, 'clearTimeout');
    fixture.destroy();
    expect(clear.mock.calls.some(([timer]) => timer !== undefined)).toBe(true);
    clear.mockRestore();
  });

  it('shows an operational limit and keeps the same idempotency key for a manual retry', () => {
    mount('host', 'PUBLISHED');
    http.expectOne(hostPath).flush(page());
    fixture.detectChanges();
    vi.useFakeTimers();
    write('Hola');
    submit();
    const post = http.expectOne({ method: 'POST', url: hostPath });
    post.flush({ code: 'OPERATION_RATE_LIMITED' }, {
      status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '2' },
    });
    fixture.detectChanges();
    expect(root.textContent).toContain('Vuelve a intentarlo en 2 segundos.');
    expect(root.querySelector('textarea')?.value).toBe('Hola');
    vi.advanceTimersByTime(2000);
    fixture.detectChanges();
    http.expectNone(hostPath);
    submit();
    const retry = http.expectOne({ method: 'POST', url: hostPath });
    expect(retry.request.headers.get('Idempotency-Key')).toBe(post.request.headers.get('Idempotency-Key'));
    retry.flush({ code: 'OPERATION_DISABLED' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(root.textContent).toContain('Esta operación no está disponible en este momento.');
    expect(root.querySelector('textarea')?.value).toBe('Hola');
  });

  it.each(['COMMENT_IDEMPOTENCY_CONFLICT', 'COMMENT_DELETED'])('keeps the draft on %s and assigns a new UUID only to changed text', (code) => {
    mount('host', 'PUBLISHED');
    http.expectOne(hostPath).flush(page());
    fixture.detectChanges();
    write('Hola');
    submit();
    const first = http.expectOne({ method: 'POST', url: hostPath });
    first.flush({ code }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(button('Publicar').disabled).toBe(true);
    expect(root.querySelector('textarea')?.value).toBe('Hola');
    expect(root.querySelector('[role=alert]')?.textContent).toContain('texto');
    write('Hola a todos');
    submit();
    const retry = http.expectOne({ method: 'POST', url: hostPath });
    expect(retry.request.headers.get('Idempotency-Key')).not.toBe(first.request.headers.get('Idempotency-Key'));
    retry.flush({ code: 'INVALID_TEXT' }, { status: 422, statusText: 'Unprocessable Entity' });
    fixture.detectChanges();
    expect(root.querySelector('textarea')?.value).toBe('Hola a todos');
    expect(root.textContent).toContain('Revisa el texto');
  });

  it.each(['host', 'guest'] as const)('shows a read-only CANCELLED wall for %s using the server projection', (kind) => {
    mount(kind, 'CANCELLED');
    http.expectOne(kind === 'host' ? hostPath : guestPath).flush(page([{ ...newer, canDelete: false }], null, false));
    fixture.detectChanges();
    expect(root.querySelector('textarea')).toBeNull();
    expect(button('Eliminar')).toBeUndefined();
    expect(root.textContent).toContain('El evento ha sido cancelado. El muro está disponible únicamente para consulta.');
    expect(texts()).toEqual(['Confirmado']);
  });

  it('refreshes permissions after concurrent cancellation and clears protected content on access loss', () => {
    mount('guest', 'PUBLISHED');
    http.expectOne(guestPath).flush(page([newer]));
    fixture.detectChanges();
    write('Hola');
    submit();
    http.expectOne({ method: 'POST', url: guestPath })
      .flush({ code: 'WALL_READ_ONLY' }, { status: 409, statusText: 'Conflict' });
    http.expectOne(guestPath).flush(page([{ ...newer, canDelete: false }], null, false));
    fixture.detectChanges();
    expect(root.querySelector('textarea')).toBeNull();
    expect(button('Eliminar')).toBeUndefined();
    expect(root.textContent).toContain('El evento ha sido cancelado');
    press('Actualizar comentarios');
    http.expectOne(guestPath).flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(texts()).toEqual([]);
    expect(root.textContent).toContain('Ya no tienes acceso');
  });

  it('reconciles an unavailable deletion and cancels the previous context on route reuse', () => {
    mount('host', 'PUBLISHED');
    http.expectOne(hostPath).flush(page([newer]));
    fixture.detectChanges();
    press('Eliminar');
    press('Eliminar comentario');
    http.expectOne({ method: 'DELETE', url: hostPath + '/' + newer.id })
      .flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(texts()).toEqual(['Confirmado']);
    const previous = http.expectOne(hostPath);
    fixture.componentRef.setInput('accessId', 'otro');
    fixture.detectChanges();
    expect(previous.cancelled).toBe(true);
    expect(texts()).toEqual([]);
    http.expectOne('/api/events/otro/comments').flush(page());
    fixture.detectChanges();
    expect(root.textContent).toContain('Todavía no hay comentarios');
  });
});
