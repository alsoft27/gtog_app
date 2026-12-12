import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideApiHttp } from '../../core/http/api-xsrf';
import { EventInvitationCheck } from './event-invitation-check';

const endpoint = '/api/events/event/dashboard';
const guest = (id: string, email: string | null = id + '@example.invalid') => ({ id, email, name: id, phoneE164: null });
const first = guest('first');
const second = guest('second');
const recorded = (recipient: ReturnType<typeof guest>, invitationStatus = 'SENT', deliveryChannel: string | null = 'EMAIL') =>
  ({ id: recipient.id, email: recipient.email, invitationStatus, deliveryChannel });

describe('bounded automatic invitation check', () => {
  let check: EventInvitationCheck;
  let http: HttpTestingController;
  const get = () => http.expectOne({ method: 'GET', url: endpoint });

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideApiHttp(), provideHttpClientTesting(), provideRouter([]), EventInvitationCheck] });
    check = TestBed.inject(EventInvitationCheck);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('confirms all registered emails early, including OPENED with a recorded email channel', () => {
    check.start('event', [first, second]);
    expect(check.state()).toEqual({ kind: 'checking' });
    vi.advanceTimersByTime(1_999);
    http.expectNone(endpoint);
    vi.advanceTimersByTime(1);
    get().flush({ guests: [recorded(first), recorded(second, 'OPENED')] });
    expect(check.state()).toEqual({ kind: 'sent', sent: 2, total: 2 });
    vi.advanceTimersByTime(12_000);
    http.expectNone(() => true);
  });

  it('reports a partial result and ignores previous guests, other channels, other addresses and openings alone', () => {
    const wrongChannel = guest('whatsapp');
    const opened = guest('opened');
    const changed = guest('changed');
    const answered = guest('answered');
    const rows = { guests: [
      recorded(first), recorded(guest('old')), recorded(wrongChannel, 'SENT', 'WHATSAPP'),
      recorded(opened, 'OPENED', null), recorded({ ...changed, email: 'different@example.invalid' }),
      { ...recorded(answered, 'NOT_SENT', 'EMAIL'), answered: true },
    ] };
    check.start('event', [first, wrongChannel, opened, changed, answered, guest('phone', null)]);
    for (let i = 0; i < 4; i++) {
      vi.advanceTimersByTime(2_000);
      get().flush(rows);
    }
    expect(check.state()?.kind).toBe('checking');
    vi.advanceTimersByTime(2_000);
    expect(check.state()).toEqual({ kind: 'partial', sent: 1, total: 5 });
    http.expectNone(() => true);
  });

  it('continues after read errors and ends unconfirmed when the window expires', () => {
    check.start('event', [first]);
    vi.advanceTimersByTime(2_000);
    get().flush({}, { status: 500, statusText: 'Internal Server Error' });
    vi.advanceTimersByTime(2_000);
    get().error(new ProgressEvent('error'));
    for (let i = 0; i < 2; i++) {
      vi.advanceTimersByTime(2_000);
      get().flush({ guests: [recorded(first, 'NOT_SENT', null)] });
    }
    vi.advanceTimersByTime(2_000);
    expect(check.state()).toEqual({ kind: 'unconfirmed', sent: 0, total: 1 });
    http.expectNone(() => true);
  });

  it('skips overlapping reads and cancels a hanging request at ten seconds', () => {
    check.start('event', [first]);
    vi.advanceTimersByTime(2_000);
    const pending = get();
    vi.advanceTimersByTime(7_999);
    http.expectNone(endpoint);
    expect(pending.cancelled).toBe(false);
    vi.advanceTimersByTime(1);
    expect(pending.cancelled).toBe(true);
    expect(check.state()).toEqual({ kind: 'unconfirmed', sent: 0, total: 1 });
  });

  it('cancels the polling when the screen injector is destroyed', () => {
    check.start('event', [first]);
    vi.advanceTimersByTime(2_000);
    const pending = get();
    TestBed.resetTestingModule();
    expect(pending.cancelled).toBe(true);
    vi.advanceTimersByTime(20_000);
    http.expectNone(() => true);
  });

  it('yields to the ordinary dashboard load during management', () => {
    let loading = false;
    check.start('event', [first], () => loading);
    vi.advanceTimersByTime(2_000);
    const checking = get();
    loading = true;
    check.stopRead();
    expect(checking.cancelled).toBe(true);
    vi.advanceTimersByTime(4_000);
    http.expectNone(endpoint);
    loading = false;
    vi.advanceTimersByTime(2_000);
    get().flush({ guests: [recorded(first)] });
    expect(check.state()?.kind).toBe('sent');
  });

  it('does not request the dashboard for guests without email', () => {
    check.start('event', [guest('phone', null)]);
    vi.advanceTimersByTime(20_000);
    expect(check.state()).toBeNull();
    http.expectNone(() => true);
  });
});
