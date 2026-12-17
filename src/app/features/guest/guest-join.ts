import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { distinctUntilChanged, map, skip, takeUntil } from 'rxjs';
import { apiProblem, apiStatus, authErrorMessage, operationalErrorMessage } from '../../core/http/api-errors';
import { PageLayout } from '../../layouts/page-layout';
import { CopyButton } from '../../shared/clipboard/copy-button';
import { AuthSession } from '../auth/auth-session';
import { safeInvitationPath } from '../events/event-invitations';
import { GuestApi, readGuest } from './guest-api';
import { GuestEventHeader } from './guest-event-header';
import { type ResponseSelection } from './guest-model';
import { GuestLoginHandoff, type GuestResponseDraft, sameGuestEmail, takeGuestResponse } from './guest-response-continuation';
import { GuestResponseStatus } from './guest-response-status';
import { GuestResponseSelection, selectionIsCurrent } from './guest-response-selection';

@Component({
  imports: [PageLayout, NgTemplateOutlet, GuestResponseStatus, GuestEventHeader, GuestResponseSelection, RouterLink, ReactiveFormsModule, CopyButton],
  templateUrl: './guest-join.html',
  styleUrl: './guest.css',
})
export class GuestJoin {
  private readonly api = inject(GuestApi);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly session = inject(AuthSession);
  private readonly tokenChanges = inject(ActivatedRoute).paramMap.pipe(
    map((params) => params.get('joinToken') || ''), distinctUntilChanged(),
  );
  private readonly token = toSignal(this.tokenChanges, { requireSync: true });
  private incoming = takeGuestResponse(this.router);
  protected readonly identity = rxResource({ stream: () => this.session.refresh() });
  protected readonly user = this.session.user;
  protected readonly preview = rxResource({
    params: this.token,
    stream: ({ params }) => readGuest(params, () => this.api.preview(params)),
  });
  protected readonly busy = signal(false);
  protected readonly uncertain = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<{ path: string | null; email: boolean; authenticated: boolean } | null>(null);
  protected readonly login = signal<GuestResponseDraft | null>(null);
  protected readonly blocked = signal(false);
  protected readonly nameRequired = signal(false);
  protected readonly continuation = signal<GuestResponseDraft | null>(null);
  protected readonly selection = signal<ResponseSelection | null>(null);
  protected readonly safePath = safeInvitationPath;
  protected readonly origin = globalThis.location.origin;
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.maxLength(100), Validators.pattern(/^[^\p{Cc}]*$/u)]],
    email: ['', Validators.email],
  });

  constructor() {
    effect(() => {
      const token = this.token();
      untracked(() => {
        this.form.reset();
        this.error.set('');
        this.busy.set(false);
        this.uncertain.set(false);
        this.result.set(null);
        this.login.set(null);
        this.blocked.set(false);
        this.nameRequired.set(false);
        const draft = this.incoming?.kind === 'join' && this.incoming.token === token ? this.incoming : null;
        this.incoming = null;
        this.continuation.set(draft);
        this.selection.set(draft?.selection ?? null);
      });
    });
    effect(() => {
      if (this.preview.isLoading()) return;
      const event = this.preview.value();
      if (event?.kind !== 'ready') return;
      untracked(() => {
        const selection = this.selection();
        if (selection && !selectionIsCurrent(event.value, selection)) this.reviewPlanning();
      });
    });
  }

  protected startLogin(): void {
    const draft = this.login();
    if (draft) void this.router.navigate(['/login'], { info: new GuestLoginHandoff(draft) });
  }

  protected submit(): void {
    const current = this.preview.value();
    const selection = this.selection();
    if (this.preview.isLoading() || this.identity.isLoading() || this.identity.error() ||
      current?.kind !== 'ready' || !current.value.acceptsResponses || !selection ||
      this.busy() || this.uncertain() || this.result() || this.login() || this.blocked()) return;
    if (!selectionIsCurrent(current.value, selection)) {
      this.reviewPlanning();
      return;
    }
    const token = this.token();
    const user = this.user();
    const expected = this.continuation()?.email;
    if (expected && (!user || !sameGuestEmail(user.email, expected))) {
      this.login.set({ kind: 'join', token, selection, email: expected });
      this.error.set('Inicia sesión con la cuenta del correo que indicaste para continuar.');
      return;
    }
    const { name: raw, email: rawEmail } = this.form.getRawValue();
    const name = raw.trim();
    const email = rawEmail.trim();
    if (!user && (this.form.invalid || (!name && (this.nameRequired() || (!email && current.value.canJoin && !current.value.alreadyJoined))))) {
      this.form.markAllAsTouched();
      this.error.set('Revisa el nombre y el correo si lo has indicado.');
      return;
    }

    this.error.set('');
    this.busy.set(true);
    this.api.join(token, { response: selection, ...(!user && name ? { name } : {}), ...(!user && email ? { email } : {}) }).pipe(
      takeUntil(this.tokenChanges.pipe(skip(1))), takeUntilDestroyed(this.destroy),
    ).subscribe({
      next: ({ receipt }) => {
        if (token !== this.token()) return;
        this.busy.set(false);
        this.result.set({ path: safeInvitationPath(receipt.invitationPath), email: !!email, authenticated: !!user });
        this.selection.set(null);
        this.continuation.set(null);
        this.form.reset();
      },
      error: (failure: unknown) => {
        if (token !== this.token()) return;
        this.busy.set(false);
        const operational = operationalErrorMessage(failure);
        if (operational) return this.error.set(operational);
        const status = apiStatus(failure);
        const { code, errors } = apiProblem(failure);
        if (status === 401 && code === 'PARTICIPANT_AUTHENTICATION_REQUIRED') {
          if (email || expected) {
            this.login.set({ kind: 'join', token, selection, email: expected || email });
          } else {
            this.recoverInvitation(token, selection);
          }
          return;
        }
        if (!status || status === 408 || status >= 500 || (status >= 200 && status < 300)) this.uncertain.set(true);
        if (status === 401) this.identity.reload();
        if (status === 404 || status === 409 || this.uncertain()) this.preview.reload();
        if (code === 'STALE_SCHEDULE' || code === 'STALE_POLL_REVISION') this.reviewPlanning();
        else if (code === 'PUBLIC_LINK_FULL' || code === 'CAPACITY_EXCEEDED') this.error.set('Ya no quedan plazas disponibles.');
        else if (code === 'JOIN_CLOSED') this.error.set('Ya no se admiten respuestas.');
        else if (status === 409) this.error.set('No se pudo registrar la respuesta. Revisa el estado del evento y la cuenta con la que participas.');
        else if (status === 401) this.error.set('No se pudo validar tu sesión. Comprueba con qué cuenta vas a responder.');
        else if (status === 422 && Array.isArray(errors) && errors.some((item) => item?.field === 'name' && item?.code === 'BLANK_NAME')) {
          this.nameRequired.set(true);
          this.error.set('Indica tu nombre para inscribirte.');
        } else if (status === 400 || status === 422) this.error.set('Revisa tus datos y las opciones de respuesta.');
        else this.error.set(authErrorMessage(failure));
      },
    });
  }

  private recoverInvitation(token: string, selection: ResponseSelection): void {
    this.busy.set(true);
    readGuest(token, () => this.api.preview(token)).pipe(
      takeUntil(this.tokenChanges.pipe(skip(1))), takeUntilDestroyed(this.destroy),
    ).subscribe((result) => {
      this.busy.set(false);
      const path = result.kind === 'ready' && result.value.alreadyJoined && safeInvitationPath(result.value.invitationPath);
      if (path) this.login.set({ kind: 'invitation', token: path.slice(3), selection });
      else this.blocked.set(true);
    });
  }

  private reviewPlanning(): void {
    this.selection.set(null);
    this.continuation.set(null);
    this.error.set('La planificación ha cambiado. Revisa los datos y vuelve a seleccionar tu respuesta.');
  }
}
