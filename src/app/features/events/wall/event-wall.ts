import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, signal, untracked, viewChild, type ElementRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { apiProblem, apiStatus } from '../../../core/http/api-errors';
import { AuthSession } from '../../auth/auth-session';
import { GuestLoginHandoff } from '../../guest/guest-response-continuation';
import { type EventStatus } from '../event-model';
import { EventComment } from './event-comment';
import { EventWallApi } from './event-wall-api';
import { commentDraft, commentLimit, mergeComments, type EventCommentData, type WallAccess } from './event-wall-model';

type Operation = 'refresh' | 'older' | 'post' | 'delete';
const rateMessage = 'Espera unos segundos antes de publicar otro comentario.';

@Component({
  selector: 'gtog-event-wall',
  imports: [EventComment],
  templateUrl: './event-wall.html',
  styleUrl: './event-wall.css',
})
export class EventWall {
  readonly accessKind = input.required<WallAccess['kind']>();
  readonly accessId = input.required<string>();
  readonly status = input.required<EventStatus>();
  private readonly access = computed((): WallAccess => ({ kind: this.accessKind(), id: this.accessId() }));
  private readonly api = inject(EventWallApi);
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly contextEnded = new Subject<void>();
  private readonly confirmation = viewChild.required<ElementRef<HTMLDialogElement>>('confirmation');
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly items = signal<readonly EventCommentData[]>([]);
  protected readonly cursor = signal<string | null>(null);
  protected readonly hasPage = signal(false);
  protected readonly canPost = signal(false);
  protected readonly busy = signal<Operation | null>('refresh');
  protected readonly notice = signal('');
  protected readonly issue = signal('');
  protected readonly rawText = signal('');
  protected readonly draft = computed(() => commentDraft(this.rawText()));
  protected readonly limit = commentLimit;
  protected readonly lockedByServer = signal(false);
  protected readonly coolingDown = signal(false);
  protected readonly blockedText = signal<string | null>(null);
  protected readonly pendingDelete = signal<{ comment: EventCommentData; opener: HTMLButtonElement } | null>(null);
  private attempt: { text: string; key: string } | null = null;
  private cooldownTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly loginAvailable = computed(() => this.accessKind() === 'guest' && this.hasPage() && !this.canPost() && !this.lockedByServer()
    && (this.status() === 'PUBLISHED' || this.status() === 'FINISHED'));
  protected readonly user = this.session.user;

  protected readonly canSubmit = computed(() => {
    const { text, length, hasInvalidCharacters } = this.draft();
    return this.canPost() && !this.busy() && !this.coolingDown()
      && length > 0 && length <= this.limit && !hasInvalidCharacters && this.blockedText() !== text;
  });

  constructor() {
    effect(() => {
      const access = this.access();
      untracked(() => this.open(access));
    });
    this.destroy.onDestroy(() => this.stopCooldown());
  }

  protected login(): void {
    if (!this.loginAvailable()) return;
    void this.router.navigate(['/login'], { info: new GuestLoginHandoff({ kind: 'wall', token: this.accessId() }) });
  }

  protected refresh(): void {
    if (this.busy()) return;
    this.notice.set('');
    this.load(this.access(), null);
  }

  protected older(): void {
    const cursor = this.cursor();
    if (!this.busy() && cursor !== null) this.load(this.access(), cursor);
  }

  protected edit(value: string): void {
    this.rawText.set(value);
    const { text } = this.draft();
    if (this.attempt?.text !== text) this.attempt = null;
    if (this.blockedText() !== text) this.blockedText.set(null);
  }

  protected post(): void {
    if (!this.canSubmit()) return;
    const { text } = this.draft();
    if (!this.attempt) {
      // The form stays intact if the browser lacks a secure context for generating UUIDs.
      if (typeof globalThis.crypto?.randomUUID !== 'function') {
        this.issue.set('No se pudo preparar la publicación. Abre GTog desde una conexión segura.');
        return;
      }
      this.attempt = { text, key: globalThis.crypto.randomUUID() };
    }
    const access = this.access();
    this.busy.set('post');
    this.issue.set('');
    this.notice.set('');

    this.api.post(access, text, this.attempt.key).pipe(
      takeUntil(this.contextEnded), takeUntilDestroyed(this.destroy),
    ).subscribe({
      next: (comment) => {
        this.items.update((items) => mergeComments(items, [comment]));
        this.rawText.set('');
        this.attempt = null;
        this.busy.set(null);
        this.notice.set('Comentario publicado.');
      },
      error: (error: unknown) => this.postFailed(error, access, text),
    });
  }

  protected askDelete(comment: EventCommentData, opener: HTMLButtonElement): void {
    if (this.busy() || !comment.canDelete) return;
    this.pendingDelete.set({ comment, opener });
    const dialog = this.confirmation().nativeElement;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  protected dismissDelete(): void {
    const dialog = this.confirmation().nativeElement;
    const opener = this.pendingDelete()?.opener;
    this.pendingDelete.set(null);
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    opener?.focus();
  }

  protected confirmDelete(): void {
    const selected = this.pendingDelete();
    if (this.busy() || !selected?.comment.canDelete) return;
    this.dismissDelete();
    const access = this.access();
    this.busy.set('delete');
    this.notice.set('');
    this.issue.set('');
    this.api.delete(access, selected.comment.id).pipe(
      takeUntil(this.contextEnded), takeUntilDestroyed(this.destroy),
    ).subscribe({
      next: () => {
        if (selected.opener.ownerDocument.activeElement === selected.opener) this.heading().nativeElement.focus();
        this.items.update((items) => items.filter((item) => item.id !== selected.comment.id));
        this.busy.set(null);
        this.notice.set('Comentario eliminado.');
      },
      error: (error: unknown) => {
        const status = apiStatus(error);
        const code = apiProblem(error).code;
        this.busy.set(null);
        if (this.expirePrivateSession(access, status)) return;
        if (status === 404 || status === 401 || status === 403 || code === 'WALL_READ_ONLY') {
          if (status === 401 || status === 403) this.hideContents();
          else {
            if (code === 'WALL_READ_ONLY') this.lockedByServer.set(true);
            this.suspendWrites();
          }
          this.load(access, null, code === 'PARTICIPANT_AUTHENTICATION_REQUIRED' ? 'Inicia sesión con tu cuenta para eliminar el comentario.' :
            status === 404 ? 'El comentario ya no está disponible.' : 'Ya no puedes eliminar este comentario.');
        } else {
          this.issue.set('No se pudo eliminar el comentario. Actualiza el muro antes de volver a intentarlo.');
        }
      },
    });
  }

  private open(access: WallAccess): void {
    this.contextEnded.next();
    this.stopCooldown();
    if (this.pendingDelete()) this.dismissDelete();
    this.attempt = null;
    this.blockedText.set(null);
    this.rawText.set('');
    this.lockedByServer.set(false);
    this.hideContents();
    this.notice.set('');
    this.load(access, null);
  }

  private load(access: WallAccess, cursor: string | null, message = ''): void {
    this.busy.set(cursor === null ? 'refresh' : 'older');
    this.issue.set(message);
    this.api.list(access, cursor).pipe(
      takeUntil(this.contextEnded), takeUntilDestroyed(this.destroy),
    ).subscribe({
      next: (page) => {
        this.items.update((items) => mergeComments(cursor === null ? [] : items, page.items));
        this.cursor.set(page.nextCursor);
        this.canPost.set(page.canPost);
        if (page.canPost) this.lockedByServer.set(false);
        this.hasPage.set(true);
        this.busy.set(null);
      },
      error: (error: unknown) => {
        const status = apiStatus(error);
        this.busy.set(null);
        if (this.expirePrivateSession(access, status)) return;
        if (status === 401 || status === 403 || status === 404) {
          this.hideContents();
          this.issue.set('Ya no tienes acceso al muro del evento.');
        } else {
          this.issue.set(cursor === null ? 'No se pudo cargar el muro. Vuelve a intentarlo.'
            : 'No se pudieron cargar los comentarios anteriores. Vuelve a intentarlo o actualiza el muro.');
        }
      },
    });
  }

  private postFailed(error: unknown, access: WallAccess, text: string): void {
    this.busy.set(null);
    const status = apiStatus(error);
    const code = apiProblem(error).code;
    if (this.expirePrivateSession(access, status)) return;
    if (status === 429 && error instanceof HttpErrorResponse) {
      this.issue.set(rateMessage);
      this.startCooldown(error.headers.get('Retry-After'));
    } else if (status === 409 && (code === 'COMMENT_IDEMPOTENCY_CONFLICT' || code === 'COMMENT_DELETED')) {
      this.blockedText.set(text);
      this.issue.set(code === 'COMMENT_DELETED' ? 'El comentario de este intento ya se eliminó. Cambia el texto para hacer una nueva publicación.'
        : 'No se pudo repetir esta publicación. Actualiza el muro y modifica el texto antes de hacer otra publicación.');
    } else if (code === 'WALL_READ_ONLY' || status === 401 || status === 403 || status === 404) {
      if (code === 'WALL_READ_ONLY') {
        this.lockedByServer.set(true);
        this.suspendWrites();
      }
      else this.hideContents();
      this.load(access, null, code === 'WALL_READ_ONLY' ? '' : code === 'PARTICIPANT_AUTHENTICATION_REQUIRED'
        ? 'Inicia sesión con tu cuenta para publicar en este muro.' : 'Ya no tienes permiso para publicar en este muro.');
    } else {
      this.issue.set(status === 422 ? 'Revisa el texto del comentario. Debe contener entre 1 y 500 caracteres admitidos.'
        : 'No se pudo confirmar la publicación. Puedes reintentar sin volver a escribir el comentario.');
    }
  }

  private expirePrivateSession(access: WallAccess, status: number | undefined): boolean {
    if (access.kind === 'guest' || status !== 401) return false;
    this.hideContents();
    this.session.expire();
    return true;
  }

  private hideContents(): void {
    this.canPost.set(false);
    this.hasPage.set(false);
    this.items.set([]);
    this.cursor.set(null);
  }

  private suspendWrites(): void {
    this.canPost.set(false);
    this.items.update((items) => items.map((item) => item.canDelete ? { ...item, canDelete: false } : item));
  }

  private startCooldown(header: string | null): void {
    const seconds = header !== null && /^\d+$/.test(header) ? Number(header) : 0;
    if (!seconds) return;
    this.stopCooldown();
    this.coolingDown.set(true);
    this.cooldownTimer = setTimeout(() => {
      this.stopCooldown();
      if (this.issue() === rateMessage) this.issue.set('');
    }, Math.min(seconds * 1000, 2_147_483_647));
  }

  private stopCooldown(): void {
    clearTimeout(this.cooldownTimer);
    this.cooldownTimer = undefined;
    this.coolingDown.set(false);
  }
}
