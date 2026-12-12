import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { EMPTY, Subject, catchError, exhaustMap, takeUntil, takeWhile, timer, type Subscription } from 'rxjs';
import { type SavedGuest } from './event-invitations';
import { EventsApi } from './events-api';

export type InvitationCheckState =
  | { readonly kind: 'checking' }
  | { readonly kind: 'sent' | 'partial' | 'unconfirmed'; readonly sent: number; readonly total: number };

const checkInterval = 2_000;
const checkWindow = 10_000;

@Injectable()
export class EventInvitationCheck {
  private readonly events = inject(EventsApi);
  private readonly stoppedRead = new Subject<void>();
  private readonly current = signal<InvitationCheckState | null>(null);
  private subscription?: Subscription;
  readonly state = this.current.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clear());
  }

  start(eventId: string, guests: readonly SavedGuest[], isReadingDashboard = () => false): void {
    this.clear();
    const expected = new Map(guests.flatMap(({ id, email }) => email ? [[id, email] as const] : []));
    const total = expected.size;
    if (!total) return;

    let sent = 0;
    this.current.set({ kind: 'checking' });
    this.subscription = timer(checkInterval, checkInterval).pipe(
      exhaustMap(() => isReadingDashboard() ? EMPTY : this.events.recordedEmailInvitations(eventId).pipe(
        takeUntil(this.stoppedRead),
        catchError(() => EMPTY),
      )),
      takeUntil(timer(checkWindow)),
      takeWhile((records) => {
        sent = [...expected].filter(([id, email]) => records.get(id) === email).length;
        return sent < total;
      }),
    ).subscribe({
      complete: () => this.current.set({ kind: sent === total ? 'sent' : sent ? 'partial' : 'unconfirmed', sent, total }),
    });
  }

  stopRead(): void {
    this.stoppedRead.next();
  }

  clear(): void {
    this.subscription?.unsubscribe();
    this.subscription = undefined;
    this.current.set(null);
  }
}
