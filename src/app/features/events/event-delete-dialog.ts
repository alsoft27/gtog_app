import { Component, DestroyRef, ElementRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiStatus, authErrorMessage, MissingCsrfToken } from '../../core/http/api-errors';
import { AuthSession } from '../auth/auth-session';
import { type EventHeader } from './event-model';
import { EventWriteApi } from './event-write-api';
import { EventsApi } from './events-api';

export interface EventDeletion {
  readonly id: string;
  readonly kind: 'deleted' | 'unavailable';
}

export const eventDeletedMessage = 'Evento eliminado correctamente';

type Target = Pick<EventHeader, 'id' | 'title'>;
type Phase = 'confirm' | 'deleting' | 'checking' | 'unverified';

@Component({
  selector: 'gtog-event-delete-dialog',
  template: `
    <dialog #dialog class="card" role="alertdialog" aria-labelledby="event-delete-title"
      aria-describedby="event-delete-description event-delete-warning" (cancel)="$event.preventDefault(); dismiss()">
      <h2 id="event-delete-title">¿Eliminar evento?</h2>
      <p id="event-delete-description">Vas a eliminar definitivamente el evento <strong>{{ target()?.title }}</strong>, junto con todos sus invitados, respuestas y comentarios</p>
      <p id="event-delete-warning" class="warning"><strong>Esta acción no se puede deshacer</strong></p>
      @if (processing()) {
        <p role="status">{{ phase() === 'deleting' ? 'Eliminando evento…' : 'Comprobando el estado del evento…' }}</p>
      }
      @if (message()) { <p class="notice error" role="alert">{{ message() }}</p> }
      <div class="actions">
        <button #cancel type="button" autofocus [disabled]="processing()" (click)="dismiss()">Cancelar</button>
        @if (phase() === 'unverified') {
          <button type="button" (click)="checkAgain()">Volver a consultar</button>
        } @else {
          <button type="button" class="danger" [disabled]="processing()" (click)="confirm()">Eliminar evento</button>
        }
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      inline-size: min(94vw, 35rem);
      margin: auto;
      color: var(--text);
      overflow-wrap: anywhere;
      box-shadow: 0 16px 48px rgb(0 0 0 / 20%);
    }
    dialog::backdrop { background: rgb(0 0 0 / 55%); }
    .warning { color: var(--error); }
    .actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
  `,
})
export class EventDeleteDialog {
  private readonly writes = inject(EventWriteApi);
  private readonly events = inject(EventsApi);
  private readonly session = inject(AuthSession);
  private readonly destroy = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly cancel = viewChild.required<ElementRef<HTMLButtonElement>>('cancel');
  private readonly unverified = new Set<string>();
  private opener: HTMLButtonElement | null = null;
  private verificationMessage = '';

  protected readonly target = signal<Target | null>(null);
  protected readonly phase = signal<Phase>('confirm');
  protected readonly message = signal('');
  readonly processing = computed(() => this.phase() === 'deleting' || this.phase() === 'checking');
  readonly settled = output<EventDeletion>();

  open(event: Target, opener: HTMLButtonElement): void {
    if (this.target()) return;
    this.opener = opener;
    this.target.set(event);
    this.phase.set('confirm');
    this.message.set('');
    const dialog = this.dialog().nativeElement;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    this.cancel().nativeElement.focus();
    if (this.unverified.has(event.id)) {
      this.verificationMessage = 'No se pudo confirmar el resultado de la eliminación.';
      this.verify(event);
    }
  }

  protected dismiss(): void {
    if (!this.processing()) this.close();
  }

  protected confirm(): void {
    const event = this.target();
    if (!event || this.phase() !== 'confirm') return;
    this.phase.set('deleting');
    this.message.set('');
    this.writes.deleteEvent(event.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => this.finish(event, 'deleted'),
      error: (error: unknown) => this.handleFailure(event, error),
    });
  }

  protected checkAgain(): void {
    const event = this.target();
    if (event && this.phase() === 'unverified') this.verify(event);
  }

  private handleFailure(event: Target, error: unknown): void {
    const status = apiStatus(error);
    if (status === 401) {
      this.close();
    } else if (status === 404) {
      this.finish(event, 'unavailable');
    } else if (status === 403 || error instanceof MissingCsrfToken) {
      this.phase.set('checking');
      this.message.set(authErrorMessage(error));
      this.session.refresh().pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: (user) => {
          if (!user) this.session.expire();
          this.phase.set('confirm');
        },
        error: () => this.phase.set('confirm'),
      });
    } else {
      this.verificationMessage = status === 409
        ? 'Se produjo un conflicto transitorio al eliminar el evento.'
        : 'No se pudo confirmar el resultado de la eliminación.';
      this.verify(event);
    }
  }

  private verify(event: Target): void {
    this.unverified.add(event.id);
    this.phase.set('checking');
    this.message.set(this.verificationMessage);
    this.events.detail(event.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (current) => {
        this.unverified.delete(event.id);
        this.target.set(current);
        this.phase.set('confirm');
        this.message.set(this.verificationMessage + ' El evento sigue disponible. Confirma la eliminación si quieres volver a intentarlo.');
      },
      error: (failure: unknown) => {
        const status = apiStatus(failure);
        if (status === 404) this.finish(event, 'unavailable');
        else if (status === 401) this.close();
        else {
          this.phase.set('unverified');
          this.message.set('No se pudo confirmar el resultado de la eliminación. Vuelve a consultar el estado del evento.');
        }
      },
    });
  }

  private finish(event: Target, kind: EventDeletion['kind']): void {
    this.unverified.delete(event.id);
    this.close();
    this.settled.emit({ id: event.id, kind });
  }

  private close(): void {
    const dialog = this.dialog().nativeElement;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    this.phase.set('confirm');
    this.target.set(null);
    this.opener?.focus();
    this.opener = null;
  }
}
