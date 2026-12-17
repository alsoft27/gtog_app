import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin, map, of, switchMap, type Observable } from 'rxjs';
import { apiProblem, apiStatus, authErrorMessage, MissingCsrfToken, operationalErrorMessage } from '../../../core/http/api-errors';
import { InternationalPhoneField } from '../../../shared/phone/international-phone-field';
import { PlatformField } from '../../../shared/platform/platform-field';
import { AuthSession } from '../../auth/auth-session';
import { EventGuestListState } from '../event-guest-list-controls';
import { EventGuestRow } from '../event-guest-row';
import { EventInvitationCheckStatus } from '../event-invitation-check-status';
import { EventInvitationCheck } from '../event-invitation-check';
import { EventInvitationNotice } from '../event-invitation-notice';
import { type SavedGuest } from '../event-invitations';
import { formatEventDate } from '../event-list';
import { type EventResponse } from '../event-model';
import { EventPreview } from '../event-preview';
import { eventReadState } from '../event-read-state';
import { EventsApi } from '../events-api';
import { EventWriteApi } from '../event-write-api';
import { ScheduleFields, candidateRow, optionRow } from '../schedule-fields';
import {
  type EventUpdateFields, type GuestInput, type GuestProblem, type PublishedChange, type SetupValue,
  guestPayload, maxBatch, publishedChange, sameOptions, scheduleChanged, setupPayload, unconfirmedGuests, visibilityRequiresStartTime,
} from './draft-model';

function defaultSetup(timeZone: string): SetupValue {
  return {
    title: '', description: '', timeZone, modality: 'IN_PERSON', eventType: 'FIXED_DATE',
    placeName: '', address: '', directions: '',
    platform: '', url: '', roomId: '', password: '', instructions: '', visibility: 'ALWAYS', hoursBefore: null,
    startDate: '', startTime: '', endDate: '', endTime: '', deadline: '', allowResponseChange: true,
  };
}

const emptyGuest: GuestInput = { name: '', email: '', phone: '' };
const guestErrors: Readonly<Record<string, string>> = {
  BLANK_NAME: 'Falta el nombre.',
  NO_CONTACT: 'Falta un correo o teléfono.',
  INVALID_EMAIL: 'Correo no válido.',
  INVALID_PHONE: 'Teléfono no válido.',
  DUPLICATE_IN_BATCH: 'Contacto repetido en la lista.',
  DUPLICATE_IN_EVENT: 'Ya hay un invitado con ese contacto.',
};

@Component({
  imports: [ReactiveFormsModule, RouterLink, InternationalPhoneField, PlatformField, EventPreview, ScheduleFields, EventGuestRow, EventGuestListState, EventInvitationNotice, EventInvitationCheckStatus],
  providers: [EventInvitationCheck],
  templateUrl: './event-creation.html',
  styleUrls: ['../event-styles.css', './event-creation.css'],
  host: { '(window:beforeunload)': 'warnOnUnload($event)' },
})
export class EventCreation {
  private readonly api = inject(EventWriteApi);
  private readonly events = inject(EventsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(FormBuilder);
  private readonly session = inject(AuthSession);
  private readonly timeZone = this.session.user()?.timeZone ?? 'UTC';
  private readonly routeId = this.route.snapshot.paramMap.get('id');
  private batchBaseline: ReadonlySet<string> | null = null;

  protected readonly setup = this.fb.nonNullable.group({
    ...defaultSetup(this.timeZone),
    endTime: this.fb.nonNullable.control({ value: '', disabled: true }),
    hoursBefore: this.fb.control<number | null>(null),
    options: this.fb.array([optionRow({ label: 'Asisto', countsAsAttendance: true }),
      optionRow({ label: 'No asisto' })]),
    candidates: this.fb.array([candidateRow(), candidateRow()]),
  });
  private savedSetup = this.setup.getRawValue();
  protected readonly value = toSignal(this.setup.valueChanges.pipe(map(() => this.setup.getRawValue())), {
    initialValue: this.setup.getRawValue(),
  });
  protected readonly invitee = this.fb.nonNullable.group(emptyGuest);
  protected readonly invitationCheck = inject(EventInvitationCheck);
  protected readonly draft = signal<EventResponse | null>(null);
  protected readonly queued = signal<GuestInput[]>([]);
  protected readonly guests = signal<SavedGuest[]>([]);
  protected readonly hasGuestsWithEmail = computed(() => this.guests().some((guest) => !!guest.email?.trim()));
  protected readonly step = signal<1 | 2 | 3 | 4>(1);
  private readonly publicReviewId = computed(() => {
    const event = this.draft();
    return this.step() === 3 && event?.publicInvitationEnabled ? event.id : null;
  });
  protected readonly publicLimit = toSignal(toObservable(this.publicReviewId).pipe(
    switchMap((id) => id ? eventReadState(this.events.publicInvitationLimit(id)) : of(null)),
  ), { initialValue: null });
  protected readonly publicEnabled = signal(false);
  protected readonly publicUrl = signal<string | null>(null);
  protected readonly publicLinkUnavailable = signal(false);
  protected readonly editing = signal<number | null>(null);
  protected readonly error = signal('');
  protected readonly reviewingChanges = signal(false);
  protected readonly guestError = signal('');
  protected readonly rowErrors = signal<GuestProblem[]>([]);
  protected readonly busy = signal(false);
  protected readonly needsReload = signal(false);
  protected readonly batchNeedsCheck = signal(false);
  protected readonly uncertainCreation = signal(false);
  protected readonly verificationNeeded = signal(false);
  protected readonly resumed = this.routeId !== null;
  protected readonly editPublished = this.route.snapshot.data['editPublished'] === true;
  protected readonly resetConfirmation = signal<{ fields: EventUpdateFields; affected: number } | null>(null);
  protected readonly formatEventDate = formatEventDate;
  protected readonly visibilityRequiresStartTime = visibilityRequiresStartTime;
  protected readonly stages = ['Configurar', 'Invitados', 'Publicar'];
  protected readonly maxBatch = maxBatch;

  constructor() {
    const { endDate, endTime } = this.setup.controls;
    endDate.valueChanges.pipe(takeUntilDestroyed(this.destroy)).subscribe((date) => {
      if (date && endTime.disabled) {
        endTime.enable({ emitEvent: false });
      } else if (!date) {
        endTime.reset({ value: '', disabled: true }, { emitEvent: false });
      }
    });
    if (this.routeId) void this.reloadDraft();
  }

  canLeave(): boolean {
    if (this.session.user() === null || this.step() === 4) return true;
    return !this.busy() && (!this.hasPendingChanges() ||
      this.element.nativeElement.ownerDocument.defaultView?.confirm('Tienes cambios sin guardar. ¿Quieres salir y descartarlos?') === true);
  }

  protected warnOnUnload(event: BeforeUnloadEvent): void {
    if (this.step() !== 4 && (this.busy() || this.hasPendingChanges())) {
      event.preventDefault();
      event.returnValue = true;
    }
  }

  private hasPendingChanges(): boolean {
    return JSON.stringify(this.setup.getRawValue()) !== JSON.stringify(this.savedSetup) ||
      this.queued().length > 0 || this.guestFormChanged() ||
      this.publicEnabled() !== (this.draft()?.publicInvitationEnabled ?? false);
  }

  private guestFormChanged(): boolean {
    const row = this.queued()[this.editing() ?? -1] ?? emptyGuest;
    return JSON.stringify(this.invitee.getRawValue()) !== JSON.stringify(row);
  }

  protected async saveSetup(): Promise<void> {
    if (this.busy() || this.uncertainCreation() || this.needsReload() || this.resetConfirmation()) return;
    this.error.set('');
    this.verificationNeeded.set(false);
    const value = this.setup.getRawValue();
    const original = this.draft();
    if (this.editPublished) {
      if (original?.status !== 'PUBLISHED') return;
      const change = publishedChange(value, this.savedSetup, original);
      if (typeof change === 'string') this.fail(change);
      else await this.savePublished(original.id, change);
      return;
    }
    const payload = setupPayload(value, value.options, value.candidates, original?.venue);
    if (typeof payload === 'string') {
      this.fail(payload);
      return;
    }

    let createdId: string | undefined;
    await this.run(async () => {
      if (!original) {
        const created = await this.read(this.api.create(payload));
        if (created.status !== 'DRAFT') throw new Error('Estado inesperado');
        this.applyDraft(created);
        createdId = created.id;
        this.advance(2);
        return;
      }

      if (original.status !== 'DRAFT') return;
      const changesSchedule = scheduleChanged(payload, original);
      const saved = await this.read(this.api.update(original.id, payload.fields));
      this.acceptWrite(original.id, saved);
      if (changesSchedule && scheduleChanged(payload, saved)) {
        if (saved.eventType === 'DATE_POLL') {
          const revision = saved.datePoll?.pollRevision;
          if (revision === undefined || !Number.isSafeInteger(revision) || original.datePoll?.pollRevision !== revision) {
            this.needsReload.set(true);
            this.fail('Las fechas del borrador han cambiado. Recarga el borrador antes de volver a editarlo.');
            return;
          }
          this.acceptWrite(original.id, await this.read(this.api.replaceCandidates(original.id, revision, payload.candidates)));
        } else {
          if (!sameOptions(original, saved)) {
            this.needsReload.set(true);
            this.fail('Las opciones del borrador han cambiado. Recarga el borrador antes de volver a editarlas.');
            return;
          }
          this.acceptWrite(original.id, await this.read(this.api.replaceOptions(original.id, payload.options)));
        }
      }
      const intended = this.publicEnabled();
      this.applyDraft(this.draft()!);
      this.publicEnabled.set(intended);
      this.advance(2);
    }, (failure) => {
      if (!original && apiProblem(failure).code === 'EMAIL_NOT_VERIFIED') {
        this.verificationNeeded.set(true);
        this.fail('Verifica tu correo antes de crear eventos.');
      } else if (!original && this.uncertain(failure)) {
        this.uncertainCreation.set(true);
        this.fail('No se pudo confirmar la creación. Busca el borrador en Mis eventos antes de iniciar otro.');
      } else if (original && (apiStatus(failure) === 409 || this.uncertain(failure))) {
        this.needsReload.set(true);
        this.fail('No se pudo confirmar el guardado. Recarga el borrador antes de repetir la operación.');
      } else {
        this.fail(this.writeError(failure, 'No se pudo guardar el evento.'));
      }
    });
    if (createdId && !this.destroy.destroyed) {
      void this.router.navigate(['/events', createdId, 'edit-draft'], { replaceUrl: true });
    }
  }

  protected async reloadDraft(): Promise<void> {
    const id = this.routeId ?? this.draft()?.id;
    if (!id) return;
    if (this.busy()) return;
    const { options, candidates, ...fields } = this.setup.getRawValue();
    const saved = this.savedSetup;
    const editedFields = Object.fromEntries(
      Object.entries(fields).filter(([key, value]) => value !== saved[key as keyof SetupValue]),
    );
    const keepOptions = JSON.stringify(options) !== JSON.stringify(saved.options);
    const keepCandidates = JSON.stringify(candidates) !== JSON.stringify(saved.candidates);
    const pendingPublic = this.publicEnabled() !== (this.draft()?.publicInvitationEnabled ?? false) ? this.publicEnabled() : null;
    const keepSetup = Object.keys(editedFields).length > 0 || keepOptions || keepCandidates;
    await this.run(async () => {
      const { event, guests } = this.editPublished
        ? { event: await this.read(this.events.detail(id)), guests: null }
        : await this.read(forkJoin({ event: this.events.detail(id), guests: this.events.guests(id) }));
      this.applyDraft(event);
      if (guests) this.guests.set(guests);
      this.setup.patchValue(editedFields);
      if (keepOptions) this.setup.setControl('options', this.fb.array(options.map(optionRow)));
      if (keepCandidates) this.setup.setControl('candidates', this.fb.array(candidates.map(candidateRow)));
      if (pendingPublic !== null) this.publicEnabled.set(pendingPublic);
      this.needsReload.set(false);
      if (this.editPublished) this.advance(1);
      else if (event.status === 'PUBLISHED') {
        this.advance(4);
        await this.readPublicLinkAfterPublish(event);
      }
      else if (event.status === 'DRAFT') {
        this.advance(keepSetup || this.route.snapshot.queryParamMap.get('paso') === 'configurar' ? 1 : 2);
      }
      if (keepSetup || pendingPublic !== null) {
        this.reviewingChanges.set(true);
      }
    }, (failure) => this.fail(this.writeError(failure, this.editPublished ? 'No se pudo cargar el evento.' : 'No se pudo cargar el borrador.')));
    if (this.editPublished && this.draft()?.status === 'DRAFT' && !this.destroy.destroyed) {
      void this.router.navigate(['/events', id, 'edit-draft'], { replaceUrl: true, queryParams: { paso: 'configurar' } });
    }
  }

  protected dismissReset(event?: Event): void {
    event?.preventDefault();
    this.resetConfirmation.set(null);
    this.focus('#save-event');
  }

  protected async confirmReset(): Promise<void> {
    const pending = this.resetConfirmation();
    const event = this.draft();
    if (!pending || event?.status !== 'PUBLISHED' || this.busy()) return;
    this.resetConfirmation.set(null);
    await this.savePublished(event.id, { kind: 'general', fields: { ...pending.fields, confirmResponseReset: true } });
  }

  private async savePublished(id: string, change: PublishedChange): Promise<void> {
    let saved = false;
    await this.run(async () => {
      const result = await this.read(change.kind === 'venue' ? this.api.replaceVenue(id, change.venue) :
        change.kind === 'online' ? this.api.replaceOnlineAccess(id, change.onlineAccess) : this.api.update(id, change.fields));
      if (result.id !== id || result.status !== 'PUBLISHED') throw new Error('Edición no confirmada');
      saved = true;
    }, (failure) => {
      const { code, affectedResponses } = apiProblem(failure);
      const status = apiStatus(failure);
      if (status === 409 && code === 'RESPONSE_RESET_CONFIRMATION_REQUIRED' && change.kind === 'general' &&
        !change.fields.confirmResponseReset && typeof affectedResponses === 'number' &&
        Number.isSafeInteger(affectedResponses) && affectedResponses > 0) {
        this.resetConfirmation.set({ fields: change.fields, affected: affectedResponses });
        afterNextRender({ write: () => {
          const dialog = this.element.nativeElement.querySelector<HTMLDialogElement>('#reset-response-dialog');
          if (!dialog) return;
          if (typeof dialog.showModal === 'function') dialog.showModal();
          else dialog.setAttribute('open', '');
          dialog.querySelector<HTMLElement>('button')?.focus();
        } }, { injector: this.injector });
      } else if (status === 409 || this.uncertain(failure)) {
        this.needsReload.set(true);
        this.fail('No se pudo confirmar el guardado. Recarga el evento y revisa sus datos antes de volver a guardar.');
      } else {
        this.fail(this.writeError(failure, 'No se pudieron guardar los cambios.'));
      }
    });
    if (saved && !this.destroy.destroyed) {
      this.savedSetup = this.setup.getRawValue();
      this.reviewingChanges.set(false);
      void this.router.navigate(['/events', id], { info: 'event-saved' });
    }
  }

  protected putGuest(): void {
    if (this.busy() || this.batchNeedsCheck()) return;
    if (this.invitee.controls.phone.invalid) {
      this.guestError.set('Revisa el número y el prefijo del país.');
      return;
    }
    const row = guestPayload(this.invitee.getRawValue());
    if (typeof row === 'string') {
      this.guestError.set(row);
      return;
    }
    const at = this.editing();
    if (at === null && this.queued().length >= maxBatch) return;
    this.queued.update((rows) => at === null ? [...rows, row] : rows.map((current, i) => i === at ? row : current));
    this.clearGuestForm();
    this.rowErrors.set([]);
  }

  protected editGuest(index: number): void {
    if (index === this.editing() || (this.guestFormChanged() &&
      !this.element.nativeElement.ownerDocument.defaultView?.confirm('¿Descartar los cambios de la fila de invitado?'))) return;
    this.invitee.reset(this.queued()[index]);
    this.editing.set(index);
    this.guestError.set('');
  }

  protected removeGuest(index: number): void {
    const editing = this.editing();
    if (editing === index) {
      if (this.guestFormChanged() &&
        !this.element.nativeElement.ownerDocument.defaultView?.confirm('¿Eliminar esta fila y descartar sus cambios?')) return;
      this.clearGuestForm();
    } else if (editing !== null && index < editing) {
      this.editing.set(editing - 1);
    }
    this.queued.update((rows) => rows.filter((_, i) => i !== index));
    this.rowErrors.set([]);
  }

  protected clearGuestForm(): void {
    this.invitee.reset(emptyGuest);
    this.editing.set(null);
    this.guestError.set('');
  }

  protected guestMessages(index: number): string[] {
    return this.rowErrors().filter((item) => item.index === index)
      .map(({ code }) => Object.hasOwn(guestErrors, code) ? guestErrors[code] : 'Revisa esta fila.');
  }

  protected async saveGuests(): Promise<void> {
    const draft = this.draft();
    if (!draft || draft.status !== 'DRAFT' || this.batchNeedsCheck() || this.needsReload() || this.busy()) return;
    if (Object.values(this.invitee.getRawValue()).some((field) => field.trim())) {
      this.guestError.set('Añade o cancela la fila que estás editando antes de continuar.');
      return;
    }
    this.rowErrors.set([]);
    await this.run(async () => {
      if (this.publicEnabled() !== (draft.publicInvitationEnabled ?? false)) {
        const enabled = this.publicEnabled();
        const result = await this.read(this.api.setPublicInvitation(draft.id, enabled));
        if (result.enabled !== enabled || result.path !== null) {
          this.needsReload.set(true);
          this.fail('No se pudo confirmar la inscripción pública en el borrador. Recarga para comprobar su estado.');
          return;
        }
        this.draft.update((value) => value && ({ ...value, publicInvitationEnabled: result.enabled }));
        this.publicEnabled.set(result.enabled);
      }
      const rows = this.queued();
      if (rows.length) {
        this.batchBaseline = new Set(this.guests().map(({ id }) => id));
        try {
          const added = await this.read(this.api.addGuests(draft.id, rows));
          this.guests.update((guests) => [...guests, ...added]);
          this.queued.set([]);
          this.batchBaseline = null;
        } catch (failure) {
          if (!this.uncertain(failure)) {
            this.batchBaseline = null;
            throw failure;
          }
          this.batchNeedsCheck.set(true);
          await this.reconcile(draft.id);
          if (this.queued().length) {
            this.fail('Se revisaron los invitados guardados. Comprueba las filas pendientes antes de continuar.');
            return;
          }
        }
      }
      this.advance(3);
    }, (failure) => {
      this.readRowErrors(failure);
      if (apiStatus(failure) === 409 && !this.rowErrors().length &&
          apiProblem(failure).code !== 'CAPACITY_EXCEEDED') this.needsReload.set(true);
      this.fail(this.batchNeedsCheck()
        ? 'No se pudo comprobar el lote. Revisa los invitados guardados antes de reenviar.'
        : this.writeError(failure, 'No se pudieron guardar los invitados o la inscripción pública.'));
    });
  }

  protected async checkGuests(): Promise<void> {
    const id = this.draft()?.id;
    if (!id) return;
    await this.run(async () => {
      await this.reconcile(id);
      if (!this.queued().length) this.advance(3);
      else this.fail('Comprueba las filas pendientes antes de continuar.');
    }, () => this.fail('No se pudo comprobar la lista guardada. Vuelve a comprobarla antes de reenviar.'));
  }

  protected async publish(): Promise<void> {
    const draft = this.draft();
    if (!draft || draft.status !== 'DRAFT' || this.needsReload() || this.busy() || this.step() !== 3) return;
    if (draft.eventType === 'FIXED_DATE' && draft.onlineAccess?.linkVisibility === 'HOURS_BEFORE' && !draft.startTime) {
      this.advance(1);
      this.fail(visibilityRequiresStartTime);
      return;
    }
    await this.run(async () => {
      let event: EventResponse;
      try {
        event = await this.read(this.api.publish(draft.id));
        if (event.id !== draft.id || event.status !== 'PUBLISHED') throw new Error('Publicación no confirmada');
      } catch (failure) {
        if (apiStatus(failure) !== 409 && !this.uncertain(failure)) throw failure;
        this.needsReload.set(true);
        event = await this.read(this.events.detail(draft.id));
        if (event.status !== 'PUBLISHED') {
          this.fail('La publicación no se ha confirmado. Recarga y revisa el evento antes de volver a publicar.');
          return;
        }
        this.needsReload.set(false);
      }
      await this.showPublished(event);
    }, (failure) => this.fail(this.writeError(failure, 'No se pudo confirmar la publicación.')));
  }

  protected async readPublicLink(): Promise<void> {
    const event = this.draft();
    if (event?.status !== 'PUBLISHED' || !event.publicInvitationEnabled) return;
    await this.run(() => this.loadPublicLink(event.id), () => this.publicLinkUnavailable.set(true));
  }

  protected advance(step: 1 | 2 | 3 | 4): void {
    this.error.set('');
    this.reviewingChanges.set(false);
    this.step.set(step);
    this.focus('#stage-heading');
  }

  private acceptWrite(id: string, event: EventResponse): void {
    if (event.id !== id || event.status !== 'DRAFT') throw new Error('Borrador no confirmado');
    this.draft.set(event);
  }

  private applyDraft(event: EventResponse): void {
    this.draft.set(event);
    this.publicEnabled.set(event.publicInvitationEnabled ?? false);
    this.setup.patchValue({
      ...defaultSetup(this.timeZone),
      title: event.title, description: event.description ?? '', timeZone: event.timeZone,
      modality: event.modality, eventType: event.eventType,
      startDate: event.startDate ?? '', startTime: event.startTime ?? '', endDate: event.endDate ?? '', endTime: event.endTime ?? '',
      deadline: event.responseDeadline ?? '',
      allowResponseChange: event.allowResponseChange ?? true,
      placeName: event.venue?.placeName ?? '', address: event.venue?.address ?? '',
      directions: event.venue?.directions ?? '',
      platform: event.onlineAccess?.platform ?? '', url: event.onlineAccess?.url ?? '', roomId: event.onlineAccess?.roomId ?? '',
      password: event.onlineAccess?.password ?? '', instructions: event.onlineAccess?.instructions ?? '',
      visibility: event.onlineAccess?.linkVisibility ?? 'ALWAYS', hoursBefore: event.onlineAccess?.hoursBefore ?? null,
    });
    if (event.eventType === 'FIXED_DATE') {
      this.setup.setControl('options', this.fb.array(event.responseOptions.map((row) => optionRow(row))));
    } else {
      const rows = event.datePoll?.candidateDates ?? [];
      this.setup.setControl('candidates', this.fb.array(rows.map((row) => candidateRow({
        ...row, startTime: row.startTime ?? '',
      }))));
    }
    this.setup.controls.eventType.disable();
    if (this.editPublished && event.status === 'PUBLISHED') {
      this.setup.controls.modality.disable();
      if (event.eventType === 'DATE_POLL') this.setup.controls.timeZone.disable();
    }
    this.savedSetup = this.setup.getRawValue();
  }

  private async reconcile(id: string): Promise<void> {
    const current = await this.read(this.events.guests(id));
    if (this.batchBaseline) this.queued.update((rows) => unconfirmedGuests(rows, this.batchBaseline!, current));
    this.guests.set(current);
    this.batchBaseline = null;
    this.batchNeedsCheck.set(false);
  }

  private async showPublished(event: EventResponse): Promise<void> {
    this.applyDraft(event);
    this.advance(4);
    this.invitationCheck.start(event.id, this.guests());
    await this.readPublicLinkAfterPublish(event);
  }

  private async readPublicLinkAfterPublish(event: EventResponse): Promise<void> {
    if (event.publicInvitationEnabled) {
      try {
        await this.loadPublicLink(event.id);
      } catch {
        if (!this.destroy.destroyed) this.publicLinkUnavailable.set(true);
      }
    }
  }

  private async loadPublicLink(id: string): Promise<void> {
    this.publicUrl.set(await this.read(this.events.publicInvitationUrl(id)));
    this.publicLinkUnavailable.set(!this.publicUrl());
  }

  private read<T>(request: Observable<T>): Promise<T> {
    return firstValueFrom(request.pipe(takeUntilDestroyed(this.destroy)));
  }

  private async run(action: () => Promise<void>, onError: (failure: unknown) => void): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (failure: unknown) {
      if (!this.destroy.destroyed) onError(failure);
    } finally {
      if (!this.destroy.destroyed) this.busy.set(false);
    }
  }

  private uncertain(failure: unknown): boolean {
    const status = apiStatus(failure);
    return !(failure instanceof MissingCsrfToken) && !operationalErrorMessage(failure) &&
      (status === undefined || status === 0 || status === 408 || status >= 500 || (status >= 200 && status < 300));
  }

  private writeError(failure: unknown, fallback: string): string {
    const operational = operationalErrorMessage(failure);
    if (operational) return operational;
    if (apiProblem(failure).code === 'CAPACITY_EXCEEDED') return 'El evento ha alcanzado el límite de invitados.';
    switch (apiStatus(failure)) {
      case 0:
      case 403: return authErrorMessage(failure);
      case 404: return 'El evento no está disponible.';
      case 409: return 'La operación entra en conflicto con el estado actual del evento. Revisa los datos.';
      case 422: return fallback + ' Revisa los datos introducidos.';
      default: return failure instanceof MissingCsrfToken ? authErrorMessage(failure) : fallback;
    }
  }

  private readRowErrors(failure: unknown): void {
    const errors = apiProblem(failure).errors;
    if (Array.isArray(errors)) {
      this.rowErrors.set(errors.filter((value: unknown): value is GuestProblem => {
        if (!value || typeof value !== 'object') return false;
        const row = value as Partial<GuestProblem>;
        return typeof row.index === 'number' && Number.isInteger(row.index) && row.index >= 0 &&
          row.index < this.queued().length && typeof row.code === 'string';
      }));
    }
  }

  private fail(message: string): void {
    this.error.set(message);
    this.focus('#wizard-error');
  }

  private focus(selector: string): void {
    afterNextRender({ write: () => this.element.nativeElement.querySelector<HTMLElement>(selector)?.focus() }, {
      injector: this.injector,
    });
  }
}
