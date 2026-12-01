import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { type Observable } from 'rxjs';
import { apiProblem, apiStatus, authErrorMessage } from '../../core/http/api-errors';
import { PageLayout } from '../../layouts/page-layout';
import { calendarParts } from '../events/event-list';
import { GuestApi, readGuest } from './guest-api';
import { GuestEventHeader } from './guest-event-header';
import { civilLabel, safeMeetingUrl, type PublicInvitation } from './guest-model';
import { GuestPollResults } from './guest-poll-results';

@Component({
  imports: [PageLayout, GuestEventHeader, GuestPollResults, ReactiveFormsModule],
  templateUrl: './guest-invitation.html',
  styleUrl: './guest.css',
})
export class GuestInvitation {
  private readonly api = inject(GuestApi);
  private readonly destroy = inject(DestroyRef);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly token = computed(() => this.params().get('token') || '');
  protected readonly invitation = rxResource({
    params: this.token,
    stream: ({ params }) => readGuest(params, () => this.api.invitation(params)),
  });
  private readonly confirmed = signal<{ source: PublicInvitation; response: PublicInvitation } | null>(null);
  protected readonly event = computed(() => {
    const current = this.invitation.value();
    if (current?.kind !== 'ready') return null;
    const confirmed = this.confirmed();
    return confirmed?.source === current.value ? confirmed.response : current.value;
  });
  // GET owns the projection of other guests' votes.
  protected readonly results = computed(() => {
    const current = this.invitation.value();
    if (current?.kind !== 'ready' || current.value.eventType !== 'DATE_POLL' ||
      this.confirmed()?.source === current.value) return null;
    const { datePoll, pollResults } = current.value;
    return datePoll && pollResults?.pollRevision === datePoll.pollRevision ? pollResults : null;
  });
  protected readonly form = inject(NonNullableFormBuilder).group({
    comment: ['', Validators.maxLength(500)],
    email: ['', Validators.email],
  });
  protected readonly selection = signal<readonly string[]>([]);
  private readonly optionSelection = signal<ReadonlySet<string>>(new Set());
  private readonly optionVersion = signal<number | undefined>(undefined);
  protected readonly none = signal(false);
  protected readonly editing = signal(false);
  protected readonly sending = signal(false);
  protected readonly downloading = signal(false);
  protected readonly issue = signal('');
  protected readonly calendarIssue = signal('');
  protected readonly feedback = signal('');
  protected readonly joined = signal(inject(Router).currentNavigation()?.extras.info === 'guest-joined');
  protected readonly dates = computed(() => (this.event()?.datePoll?.candidateDates ?? []).map(
    (date) => ({ ...date, ...calendarParts(date.date) }),
  ));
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
    const catalogue = new Map(event?.responseOptions.map((option) => [option.id, option]));
    const known = savedIds.flatMap((id) => {
      const option = catalogue.get(id);
      return option ? [option] : [];
    });
    return { known, hasUnavailable: known.length < savedIds.length };
  });
  protected readonly selectedOptionIds = computed(() => {
    const event = this.event();
    if (event?.scheduleVersion === undefined || event.scheduleVersion !== this.optionVersion()) return [];
    const validIds = new Set(event.responseOptions.map(({ id }) => id));
    return [...this.optionSelection()].filter((id) => validIds.has(id));
  });
  protected readonly meeting = computed(() => {
    const event = this.event();
    return !this.invitation.isLoading() && event?.status === 'PUBLISHED' && event.modality === 'ONLINE' ? event.onlineAccess ?? null : null;
  });
  protected readonly meetingUrl = computed(() => safeMeetingUrl(this.meeting()?.url));
  protected readonly civilLabel = civilLabel;
  private reviewedRevision: number | undefined;
  private downloadUrl: string | null = null;
  private downloadTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      this.token();
      untracked(() => {
        this.confirmed.set(null);
        this.editing.set(false);
        this.sending.set(false);
        this.downloading.set(false);
        this.issue.set('');
        this.calendarIssue.set('');
        this.feedback.set('');
        this.form.reset();
        this.optionSelection.set(new Set());
        this.optionVersion.set(undefined);
        this.selection.set([]);
        this.none.set(false);
        this.reviewedRevision = undefined;
        this.releaseDownload();
      });
    });
    effect(() => {
      const current = this.event();
      if (!current) return;
      untracked(() => {
        const revision = current.datePoll?.pollRevision;
        if (this.reviewedRevision !== undefined && revision !== this.reviewedRevision) {
          this.selection.set([]);
          this.none.set(false);
          this.issue.set('Las fechas propuestas han cambiado. Revisa las nuevas opciones.');
        }
        this.reviewedRevision = revision;
      });
    });
    this.destroy.onDestroy(() => this.releaseDownload());
  }

  protected edit(): void {
    const event = this.event();
    if (!event || !this.canEdit()) return;
    this.issue.set('');
    this.feedback.set('');
    this.form.reset({ comment: event.myResponse?.comment || '' });
    this.optionSelection.set(new Set(this.priorOptions().known.map(({ id }) => id)));
    this.optionVersion.set(event.scheduleVersion);
    const dates = this.priorDates();
    this.selection.set(dates ?? []);
    this.none.set(dates?.length === 0);
    this.editing.set(true);
    this.joined.set(false);
  }

  protected cancelEdit(): void {
    this.editing.set(false);
    this.issue.set('');
  }

  protected selectOption(id: string, selected: boolean, version: number | undefined): void {
    this.optionSelection.update((current) => {
      const options = new Set(version === this.optionVersion() ? current : []);
      if (selected) options.add(id);
      else options.delete(id);
      return options;
    });
    this.optionVersion.set(version);
  }

  protected selectDate(id: string, selected: boolean): void {
    this.selection.update((current) => selected ? [...new Set([...current, id])] : current.filter((value) => value !== id));
    if (selected) this.none.set(false);
  }

  protected chooseNone(selected: boolean): void {
    this.none.set(selected);
    if (selected) this.selection.set([]);
  }

  protected submit(): void {
    const current = this.invitation.value();
    const event = this.event();
    if (!event || current?.kind !== 'ready' || !this.editForm() ||
      this.sending() || this.downloading() || this.invitation.isLoading()) return;
    const token = this.token();
    let request: Observable<PublicInvitation>;

    if (event.eventType === 'DATE_POLL') {
      const poll = event.datePoll;
      if (!poll) return;
      if (poll.pollRevision !== this.reviewedRevision) {
        this.issue.set('Las fechas propuestas han cambiado. Revisa las nuevas opciones.');
        return;
      }
      const selected = this.selection();
      const candidateDateIds = poll.candidateDates.filter(({ id }) => selected.includes(id)).map(({ id }) => id);
      if (!candidateDateIds.length && !this.none()) {
        this.issue.set('Selecciona alguna fecha o marca que ninguna te viene bien.');
        return;
      }
      request = this.api.availability(token, { pollRevision: poll.pollRevision, candidateDateIds });
    } else {
      const scheduleVersion = event.scheduleVersion;
      if (typeof scheduleVersion !== 'number' || !Number.isSafeInteger(scheduleVersion) || scheduleVersion < 0) {
        this.issue.set('No se pudo comprobar el horario. Actualiza la invitación antes de responder.');
        return;
      }
      this.form.markAllAsTouched();
      const { comment, email } = this.form.getRawValue();
      const responseOptionIds = this.selectedOptionIds();
      if (this.form.invalid || !responseOptionIds.length) {
        this.issue.set('Selecciona al menos una opción y revisa el comentario y el correo si los has indicado.');
        return;
      }
      request = this.api.respond(token, {
        responseOptionIds, scheduleVersion, ...(event.allowComment && comment.trim() ? { comment: comment.trim() } : {}),
        ...(email.trim() ? { email: email.trim() } : {}),
      });
    }

    this.issue.set('');
    this.feedback.set('');
    this.sending.set(true);
    request.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (response) => {
        if (token !== this.token()) return;
        this.sending.set(false);
        const saved = response?.eventType === 'DATE_POLL'
          ? response.myAvailability && response.myAvailability.pollRevision === response.datePoll?.pollRevision
          : response?.myResponse?.responseOptionIds?.length;
        if (!saved) {
          this.issue.set('No se pudo confirmar la respuesta. Consulta su estado.');
          this.invitation.reload();
          return;
        }
        this.confirmed.set({ source: current.value, response });
        this.editing.set(false);
        this.joined.set(false);
        this.form.reset();
        this.optionSelection.set(new Set());
        this.optionVersion.set(undefined);
        this.selection.set([]);
        this.none.set(false);
        this.feedback.set(response.eventType === 'DATE_POLL' ? 'Disponibilidad guardada.' : 'Respuesta guardada.');
      },
      error: (error: unknown) => {
        if (token !== this.token()) return;
        this.sending.set(false);
        const status = apiStatus(error);
        if (status === 409 && event.eventType === 'FIXED_DATE' && apiProblem(error).code === 'STALE_SCHEDULE') {
          this.issue.set('El anfitrión ha cambiado la fecha o el horario del evento. Revisa los nuevos datos antes de enviar tu respuesta.');
          this.optionSelection.set(new Set());
          this.optionVersion.set(undefined);
          this.editing.set(false);
          this.invitation.reload();
          return;
        }
        this.issue.set(status === 409 ? 'El evento ha cambiado o ya no admite esta respuesta. Hemos vuelto a consultar la invitación.' :
          status === 400 && event.eventType === 'FIXED_DATE' ? 'No se pudo guardar la selección. Revisa las opciones y vuelve a intentarlo.' :
          status === 422 ? 'La respuesta no es válida. Revisa las opciones disponibles.' : authErrorMessage(error));
        if (status === 404 || status === 409 || status === 422 || !status || status >= 500) this.invitation.reload();
      },
    });
  }

  protected downloadCalendar(): void {
    const event = this.event();
    if (!event || event.eventType !== 'FIXED_DATE' ||
      (event.status !== 'PUBLISHED' && event.status !== 'FINISHED') ||
      this.downloading() || this.sending() || this.invitation.isLoading()) return;
    const token = this.token();
    this.downloading.set(true);
    this.calendarIssue.set('');
    this.api.calendar(token).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (file) => {
        if (token !== this.token()) return;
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
        if (token !== this.token()) return;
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
