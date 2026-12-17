import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { apiProblem, apiStatus, authErrorMessage, operationalErrorMessage } from '../../core/http/api-errors';
import { hostLinks } from '../../layouts/host-navigation';
import { PageLayout } from '../../layouts/page-layout';
import { CopyButton } from '../../shared/clipboard/copy-button';
import { AuthSession } from '../auth/auth-session';
import { safeInvitationPath } from '../events/event-invitations';
import { EventWall } from '../events/wall/event-wall';
import { GuestEventHeader } from './guest-event-header';
import { GuestInvitationAccess, type InvitationAccess, type InvitationView } from './guest-invitation-access';
import { civilLabel, isParticipationAnswer, safeMeetingUrl, type ResponseSelection } from './guest-model';
import { GuestPollResults } from './guest-poll-results';
import { GuestLoginHandoff, type GuestResponseDraft, sameGuestEmail, takeGuestResponse } from './guest-response-continuation';
import { GuestResponseStatus } from './guest-response-status';
import { GuestResponseSelection, selectionIsCurrent } from './guest-response-selection';

@Component({
  imports: [PageLayout, GuestResponseStatus, GuestEventHeader, GuestPollResults, EventWall, ReactiveFormsModule, GuestResponseSelection, RouterLink, CopyButton],
  templateUrl: './guest-invitation.html',
  styleUrl: './guest.css',
})
export class GuestInvitation {
  private readonly api = inject(GuestInvitationAccess);
  private readonly destroy = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly session = inject(AuthSession);
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  private incoming = takeGuestResponse(this.router);
  protected readonly participant = this.route.snapshot.data['participation'] === true;
  protected readonly navigation = this.participant ? hostLinks : [];
  protected readonly access = computed((): InvitationAccess => this.participant
    ? { kind: 'participant', id: this.params().get('eventId') || '' }
    : { kind: 'guest', id: this.params().get('token') || '' });
  protected readonly identity = rxResource({ stream: () => this.participant ? of(this.session.user()) : this.session.refresh() });
  protected readonly user = this.session.user;
  protected readonly invitation = rxResource({
    params: this.access,
    stream: ({ params }) => this.api.read(params),
  });
  private readonly confirmed = signal<{ source: InvitationView; response: InvitationView } | null>(null);
  protected readonly view = computed(() => {
    const current = this.invitation.value();
    if (current?.kind !== 'ready') return null;
    const confirmed = this.confirmed();
    return confirmed?.source === current.value ? confirmed.response : current.value;
  });
  protected readonly event = computed(() => this.view()?.invitation ?? null);
  // Only a detail GET supplies the projection of other guests' votes.
  protected readonly results = computed(() => {
    const current = this.invitation.value();
    if (current?.kind !== 'ready' || this.confirmed()?.source === current.value) return null;
    const { datePoll, pollResults } = current.value.invitation;
    return datePoll && pollResults?.pollRevision === datePoll.pollRevision ? pollResults : null;
  });
  protected readonly email = inject(NonNullableFormBuilder).control('', Validators.email);
  protected readonly selection = signal<ResponseSelection | null>(null);
  protected readonly continuation = signal<GuestResponseDraft | null>(null);
  protected readonly login = signal<GuestResponseDraft | null>(null);
  protected readonly editing = signal(false);
  protected readonly sending = signal(false);
  protected readonly downloading = signal(false);
  protected readonly issue = signal('');
  protected readonly calendarIssue = signal('');
  protected readonly feedback = signal('');
  protected readonly activationPrompt = signal(false);
  protected readonly receipt = signal<{ path: string | null; email: boolean } | null>(null);
  protected readonly origin = globalThis.location.origin;
  protected readonly priorDates = computed(() => {
    const event = this.event();
    if (!event?.datePoll || event.myAvailability?.pollRevision !== event.datePoll.pollRevision) return null;
    return event.myAvailability.candidateDateIds;
  });
  protected readonly hasAnswer = computed(() =>
    this.event()?.eventType === 'DATE_POLL' ? this.priorDates() !== null : !!this.event()?.myResponse);
  protected readonly canEdit = computed(() => {
    const event = this.event();
    return !!event?.canRespond && (!this.hasAnswer() || event.canChangeResponse);
  });
  protected readonly editForm = computed(() => this.canEdit() && (this.editing() || !this.hasAnswer()));
  protected readonly priorOptions = computed(() => {
    const event = this.event();
    const savedIds = event?.myResponse?.responseOptionIds ?? [];
    const catalogue = new Map((event?.responseOptions ?? []).map((option) => [option.id, option]));
    const known = savedIds.flatMap((id) => {
      const option = catalogue.get(id);
      return option ? [option] : [];
    });
    return { known, hasUnavailable: known.length < savedIds.length };
  });
  protected readonly meeting = computed(() => {
    const event = this.event();
    return !this.invitation.isLoading() && event?.status === 'PUBLISHED' && event.modality === 'ONLINE' ? event.onlineAccess ?? null : null;
  });
  protected readonly meetingUrl = computed(() => safeMeetingUrl(this.meeting()?.url));
  protected readonly civilLabel = civilLabel;
  private downloadUrl: string | null = null;
  private downloadTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const access = this.access();
      untracked(() => {
        const draft = access.kind === 'guest' && this.incoming?.kind === 'invitation' &&
          this.incoming.token === access.id ? this.incoming : null;
        this.incoming = null;
        this.confirmed.set(null);
        this.selection.set(draft?.selection ?? null);
        this.continuation.set(draft);
        this.login.set(null);
        this.editing.set(!!draft);
        this.sending.set(false);
        this.downloading.set(false);
        this.issue.set('');
        this.calendarIssue.set('');
        this.feedback.set('');
        this.receipt.set(null);
        this.activationPrompt.set(false);
        this.email.reset();
        this.releaseDownload();
      });
    });
    effect(() => {
      const event = this.event();
      if (!event || this.invitation.isLoading()) return;
      untracked(() => {
        const selection = this.selection();
        if (selection && !selectionIsCurrent(event, selection)) this.reviewPlanning();
      });
    });
    this.destroy.onDestroy(() => this.releaseDownload());
  }

  protected edit(): void {
    const event = this.event();
    if (!event || !this.canEdit()) return;
    this.issue.set('');
    this.feedback.set('');
    this.email.reset();
    const dates = this.priorDates();
    const options = this.priorOptions().known;
    this.selection.set(dates !== null && event.datePoll
      ? { pollRevision: event.datePoll.pollRevision, candidateDateIds: dates }
      : options.length && event.scheduleVersion !== undefined
        ? { scheduleVersion: event.scheduleVersion, responseOptionIds: options.map(({ id }) => id) }
        : null);
    this.editing.set(true);
  }

  protected cancelEdit(): void {
    this.editing.set(false);
    this.issue.set('');
    this.login.set(null);
    this.continuation.set(null);
    this.selection.set(null);
  }

  protected startLogin(): void {
    const draft = this.login();
    if (draft) void this.router.navigate(['/login'], { info: new GuestLoginHandoff(draft) });
  }

  protected submit(): void {
    const loaded = this.invitation.value();
    const event = this.event();
    const selection = this.selection();
    if (!event || loaded?.kind !== 'ready' || !this.editForm() || this.login() ||
      this.sending() || this.downloading() || this.invitation.isLoading() || this.identity.isLoading() || this.identity.error()) return;
    if (!selection) {
      this.issue.set('Selecciona alguna fecha o marca que ninguna te viene bien.');
      return;
    }
    if (!selectionIsCurrent(event, selection)) {
      this.reviewPlanning();
      return;
    }
    const access = this.access();
    const account = this.user();
    const draft = this.continuation();
    const email = !account && !this.participant ? this.email.value.trim() : '';
    if (draft && (!account || (draft.email && !sameGuestEmail(account.email, draft.email)))) {
      this.login.set({ ...draft, selection });
      this.issue.set('Inicia sesión con la cuenta correspondiente para continuar.');
      return;
    }
    if (email && this.email.invalid) {
      this.email.markAsTouched();
      this.issue.set('Introduce un correo válido.');
      return;
    }

    this.issue.set('');
    this.feedback.set('');
    this.sending.set(true);
    this.api.respond(access, selection, email || undefined).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (result) => {
        if (access !== this.access()) return;
        this.sending.set(false);
        this.editing.set(false);
        this.selection.set(null);
        this.continuation.set(null);
        this.email.reset();
        if (result && 'response' in result && isParticipationAnswer(result.response)) {
          this.receipt.set({ path: safeInvitationPath(result.invitationPath), email: !!email });
          return;
        }
        const saved = result && 'invitation' in result && result.invitation?.guest &&
          (result.invitation.eventType === 'DATE_POLL'
            ? result.invitation.myAvailability?.pollRevision === result.invitation.datePoll?.pollRevision &&
              Array.isArray(result.invitation.myAvailability?.candidateDateIds)
            : !!result.invitation.myResponse?.responseOptionIds?.length);
        if (!saved || !('invitation' in result)) {
          this.issue.set('No se pudo confirmar la respuesta. Consulta su estado.');
          this.invitation.reload();
          return;
        }
        this.confirmed.set({ source: loaded.value, response: result });
        this.feedback.set(event.eventType === 'DATE_POLL' ? 'Disponibilidad guardada.' : 'Respuesta guardada.');
        this.activationPrompt.set(!!email);
      },
      error: (error: unknown) => {
        if (access !== this.access()) return;
        this.sending.set(false);
        const operational = operationalErrorMessage(error);
        if (operational) return this.issue.set(operational);
        const status = apiStatus(error);
        const { code } = apiProblem(error);
        if (!this.participant && status === 401 && code === 'PARTICIPANT_AUTHENTICATION_REQUIRED') {
          this.login.set({ kind: 'invitation', token: access.id, selection, email: draft?.email || email || undefined });
          return;
        }
        if (!this.participant && status === 409 && code === 'PARTICIPANT_IDENTITY_CONFLICT') {
          this.issue.set('Esta cuenta no puede responder con esta invitación.');
          if (account) this.login.set({ kind: 'invitation', token: access.id, selection, email: draft?.email });
          return;
        }
        if (code === 'STALE_SCHEDULE' || code === 'STALE_POLL_REVISION') this.reviewPlanning();
        else if (status === 409) this.issue.set('El evento ha cambiado o ya no admite esta respuesta.');
        else if (status === 401 && !this.participant) this.issue.set('No se pudo validar tu sesión. Comprueba con qué cuenta vas a responder.');
        else if (status === 400 || status === 422) this.issue.set('Revisa la selección y el correo si lo has indicado.');
        else this.issue.set(authErrorMessage(error));
        if (status === 401 && !this.participant) this.identity.reload();
        if (status === 404 || status === 409 || !status || status === 408 || status >= 500) this.invitation.reload();
      },
    });
  }

  private reviewPlanning(): void {
    this.selection.set(null);
    this.continuation.set(null);
    this.issue.set(this.event()?.eventType === 'DATE_POLL'
      ? 'Las fechas propuestas han cambiado. Revisa las nuevas opciones.'
      : 'El anfitrión ha cambiado la fecha o el horario del evento. Revisa los nuevos datos antes de enviar tu respuesta.');
  }

  protected downloadCalendar(): void {
    if (!this.view()?.canDownloadCalendar || this.downloading() || this.sending() || this.invitation.isLoading()) return;
    const access = this.access();
    this.downloading.set(true);
    this.calendarIssue.set('');
    this.api.calendar(access).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (file) => {
        if (access !== this.access()) return;
        this.downloading.set(false);
        if (!file?.size || file.type.split(';')[0] !== 'text/calendar') {
          this.calendarIssue.set('No se pudo descargar el calendario del evento.');
          return;
        }
        this.releaseDownload();
        this.downloadUrl = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = this.downloadUrl;
        link.download = 'event.ics';
        link.click();
        this.downloadTimer = setTimeout(() => this.releaseDownload(), 1000);
      },
      error: (error: unknown) => {
        if (access !== this.access()) return;
        this.downloading.set(false);
        const status = apiStatus(error);
        this.calendarIssue.set('No se pudo descargar el calendario del evento.');
        if (status === 404 || status === 409) this.invitation.reload();
      },
    });
  }

  private releaseDownload(): void {
    clearTimeout(this.downloadTimer);
    if (this.downloadUrl !== null) {
      URL.revokeObjectURL(this.downloadUrl);
      this.downloadUrl = null;
    }
  }
}
