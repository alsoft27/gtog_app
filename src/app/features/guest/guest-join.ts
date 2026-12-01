import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal, rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { apiProblem, apiStatus, authErrorMessage } from '../../core/http/api-errors';
import { PageLayout } from '../../layouts/page-layout';
import { InternationalPhoneField } from '../../shared/phone/international-phone-field';
import { safeInvitationPath } from '../events/event-invitations';
import { GuestApi, readGuest } from './guest-api';
import { GuestEventHeader } from './guest-event-header';

const validationMessages = new Map([
  ['BLANK_NAME', 'Indica tu nombre.'],
  ['NAME_TOO_LONG', 'El nombre debe tener como máximo 100 caracteres.'],
  ['INVALID_NAME', 'Revisa los caracteres del nombre.'],
  ['INVALID_EMAIL', 'Revisa el correo electrónico.'],
  ['INVALID_PHONE', 'Revisa el teléfono y su prefijo internacional.'],
]);

function validationMessage(errors: unknown): string {
  if (!Array.isArray(errors)) return 'Revisa el nombre, el correo o el teléfono introducidos.';
  const messages = errors.flatMap((entry: unknown) => {
    if (entry === null || typeof entry !== 'object' || !('code' in entry) || typeof entry.code !== 'string') return [];
    return validationMessages.get(entry.code) ?? [];
  });
  return [...new Set(messages)].join(' ') || 'Revisa el nombre, el correo o el teléfono introducidos.';
}

@Component({
  imports: [PageLayout, GuestEventHeader, RouterLink, ReactiveFormsModule, InternationalPhoneField],
  templateUrl: './guest-join.html',
  styleUrl: './guest.css',
})
export class GuestJoin {
  private readonly api = inject(GuestApi);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly token = computed(() => this.params().get('joinToken') || '');
  protected readonly preview = rxResource({
    params: this.token,
    stream: ({ params }) => readGuest(params, () => this.api.preview(params)),
  });
  protected readonly busy = signal(false);
  protected readonly uncertain = signal(false);
  protected readonly error = signal('');
  protected readonly joinedPath = signal<string | null>(null);
  protected readonly safePath = safeInvitationPath;
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', Validators.email],
    phone: [''],
  });

  constructor() {
    effect(() => {
      this.token();
      untracked(() => {
        this.form.reset();
        this.error.set('');
        this.busy.set(false);
        this.uncertain.set(false);
        this.joinedPath.set(null);
      });
    });
  }

  protected submit(): void {
    const current = this.preview.value();
    if (this.preview.isLoading() || current?.kind !== 'ready' || !current.value.canJoin ||
      current.value.alreadyJoined || this.busy() || this.uncertain() || this.joinedPath()) return;
    this.form.markAllAsTouched();
    const token = this.token();
    const { name: raw, email, phone } = this.form.getRawValue();
    const name = raw.trim();
    if (!name || /\p{Cc}/u.test(name) || this.form.invalid) {
      this.error.set('Revisa el nombre y los datos de contacto.');
      return;
    }

    this.error.set('');
    this.busy.set(true);
    this.api.join(token, { name, email: email.trim() || null, phone: phone || null }).pipe(
      takeUntilDestroyed(this.destroy),
    ).subscribe({
      next: (path) => {
        if (token !== this.token()) return;
        this.busy.set(false);
        if (!path) {
          this.checkUncertain();
          return;
        }
        this.joinedPath.set(path);
        void this.router.navigateByUrl(path, { replaceUrl: true, info: 'guest-joined' });
      },
      error: (error: unknown) => {
        if (token !== this.token()) return;
        this.busy.set(false);
        const status = apiStatus(error);
        const { code, errors } = apiProblem(error);
        if (!status || status >= 500) {
          this.checkUncertain();
          return;
        }
        if (code === 'ALREADY_JOINED') this.uncertain.set(true);
        if (status === 404 || status === 409) this.preview.reload();
        this.error.set(
          code === 'PUBLIC_LINK_FULL' || code === 'CAPACITY_EXCEEDED' ? 'Ya no quedan plazas disponibles.' :
          code === 'ALREADY_JOINED' ? 'Ya hay una inscripción asociada a este navegador.' :
          code === 'JOIN_CLOSED' || status === 409 ? 'La inscripción no está disponible en este momento.' :
          status === 422 ? validationMessage(errors) : authErrorMessage(error),
        );
      },
    });
  }

  private checkUncertain(): void {
    this.uncertain.set(true);
    this.error.set('No se pudo confirmar la inscripción. Consulta su estado antes de continuar.');
    this.preview.reload();
  }
}
