import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin, map, type Observable } from 'rxjs';
import { apiProblem, apiStatus, authErrorMessage, MissingCsrfToken } from '../../../core/http/api-errors';
import { InternationalPhoneField } from '../../../shared/phone/international-phone-field';
import { AuthSession } from '../../auth/auth-session';
import {
  candidatePayload, changesPollRound, guestPayload, maxBatch, optionPayload, unconfirmedGuests, validateDeadline,
  type DraftPayload, type GuestInput,
} from '../creation/draft-model';
import { EventGuestIdentity } from '../event-guest-identity';
import { eventStatuses, type EventResponse } from '../event-model';
import { EventPreview } from '../event-preview';
import { EventWriteApi } from '../event-write-api';
import { EventsApi } from '../events-api';
import { ScheduleFields, candidateRow, optionRow } from '../schedule-fields';
import { type ManagedGuest, type managementData } from './management-data';

type Section = 'general' | 'schedule' | 'deadline' | 'guests' | 'registration';
type Confirmation =
  | { kind: 'cancel' }
  | { kind: 'revoke' }
  | { kind: 'remove'; guest: ManagedGuest }
  | { kind: 'round'; candidates: DraftPayload['candidates']; revision: number };

const emptyGuest: GuestInput = { name: '', email: '', phone: '' };
const guestFields: Readonly<Record<string, string>> = {
  BLANK_NAME: 'Falta el nombre.',
  NO_CONTACT: 'Falta un medio de contacto.',
  INVALID_EMAIL: 'Revisa el correo.',
  INVALID_PHONE: 'Revisa el teléfono.',
  DUPLICATE_IN_BATCH: 'El contacto está repetido en el lote.',
  DUPLICATE_IN_EVENT: 'El contacto ya pertenece a este evento.',
};

@Component({
  imports: [RouterLink, ReactiveFormsModule, EventPreview, ScheduleFields, InternationalPhoneField, EventGuestIdentity],
  templateUrl: './event-management.html',
  styleUrls: ['../event-styles.css', './event-management.css'],
})
export class EventManagement {
  private readonly api = inject(EventsApi);
  private readonly writes = inject(EventWriteApi);
  private readonly destroy = inject(DestroyRef);
  private readonly session = inject(AuthSession);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id') ?? '')), {
    requireSync: true,
  });

  protected readonly event = signal<EventResponse | null>(null);
  protected readonly data = signal<ReturnType<typeof managementData> | null>(null);
  protected readonly section = signal<Section>('general');
  protected readonly loading = signal(false);
  protected readonly notFound = signal(false);
  protected readonly busy = signal(false);
  protected readonly needsReload = signal(false);
  protected readonly error = signal('');
  protected readonly feedback = signal('');
  protected readonly confirmation = signal<Confirmation | null>(null);
  protected readonly publicLink = signal<string | null>(null);
  protected readonly linkUnavailable = signal(false);
  protected readonly statusLabels = eventStatuses;
  protected readonly maxBatch = maxBatch;

  protected readonly options = this.fb.array<ReturnType<typeof optionRow>>([]);
  protected readonly candidates = this.fb.array<ReturnType<typeof candidateRow>>([]);
  protected readonly deadline = this.fb.control('');
  protected readonly cancelReason = this.fb.control('');
  protected readonly guestForm = this.fb.group(emptyGuest);
  protected readonly editingGuest = signal<ManagedGuest | null>(null);
  protected readonly queuedGuests = signal<GuestInput[]>([]);
  protected readonly batchErrors = signal<ReadonlyMap<number, string>>(new Map());
  protected readonly search = signal('');
  protected readonly guestFilter = signal('all');

  protected readonly editable = computed(() => {
    const status = this.event()?.status;
    return status === 'DRAFT' || status === 'PUBLISHED';
  });
  protected readonly locked = computed(() => this.busy() || this.loading() || this.needsReload());
  protected readonly visibleGuests = computed(() => {
    const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    const search = normalize(this.search().trim());
    const source = this.guestFilter();
    return (this.data()?.guests ?? []).filter((guest) =>
      (source === 'all' || guest.source === source) &&
      [guest.name, guest.email ?? '', guest.phoneE164 ?? ''].some((value) => normalize(value).includes(search)));
  });
  private loadVersion = 0;
  private unconfirmed: { rows: GuestInput[]; baseline: Set<string>; batch: boolean } | null = null;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.event.set(null);
        this.data.set(null);
        this.busy.set(false);
        this.section.set('general');
        this.publicLink.set(null);
        this.cancelConfirmation();
        this.clearGuest();
        this.queuedGuests.set([]);
        this.batchErrors.set(new Map());
        this.unconfirmed = null;
        this.search.set('');
        this.guestFilter.set('all');
        this.feedback.set('');
        void this.load(id);
      });
    });
  }

  canLeave(): boolean {
    return !this.busy() || this.session.user() === null;
  }

  protected async reload(): Promise<void> {
    if (this.busy() || this.loading()) return;
    this.cancelConfirmation();
    await this.load(this.id());
  }

  protected selectSection(section: Section): void {
    if (this.busy()) return;
    this.cancelConfirmation();
    this.section.set(section);
    if (!this.needsReload()) this.error.set('');
    this.feedback.set('');
  }

  protected saveSchedule(): void {
    const event = this.event();
    if (!event || !this.editable() || this.locked() || this.confirmation()) return;
    this.error.set('');
    if (event.eventType === 'FIXED_DATE') {
      const options = optionPayload(this.options.getRawValue());
      if (typeof options === 'string') return this.error.set(options);
      void this.write(this.writes.replaceOptions(event.id, options), 'Opciones guardadas.');
      return;
    }
    const candidates = candidatePayload(this.candidates.getRawValue());
    if (typeof candidates === 'string') return this.error.set(candidates);
    const revision = event.datePoll?.pollRevision;
    if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0) {
      this.needsReload.set(true);
      return this.error.set('No se pudo confirmar la revisión de las fechas. Recarga el evento.');
    }
    if (event.status === 'PUBLISHED' && changesPollRound(candidates, event)) {
      this.ask({ kind: 'round', candidates, revision });
      return;
    }
    void this.write(this.writes.replaceCandidates(event.id, revision, candidates), 'Fechas guardadas.');
  }

  protected saveDeadline(): void {
    const event = this.event();
    if (!event || !this.editable() || this.locked()) return;
    const deadline = this.deadline.value;
    const issue = validateDeadline(event.eventType, deadline, event.startDate, event.startTime);
    if (issue) return this.error.set(issue);
    void this.write(this.writes.changeDeadline(event.id, deadline || null), 'Plazo guardado.');
  }

  protected editGuest(guest: ManagedGuest): void {
    if (!this.editable() || this.locked()) return;
    this.editingGuest.set(guest);
    this.guestForm.reset({ name: guest.name, email: guest.email ?? '', phone: guest.phoneE164 ?? '' });
    this.error.set('');
    this.focus('#management-guest-name');
  }

  protected clearGuest(): void {
    this.editingGuest.set(null);
    this.guestForm.reset(emptyGuest);
  }

  protected saveGuest(queue = false): void {
    const event = this.event();
    if (!event || !this.editable() || this.locked()) return;
    const existing = this.editingGuest();
    if (this.guestForm.controls.phone.invalid) return this.error.set('Revisa el teléfono y el prefijo.');
    const guest = guestPayload(this.guestForm.getRawValue(), existing?.source !== 'PUBLIC_LINK');
    if (typeof guest === 'string') return this.error.set(guest);
    if (queue) {
      if (existing || this.queuedGuests().length >= maxBatch) return;
      this.queuedGuests.update((rows) => [...rows, guest]);
      this.batchErrors.set(new Map());
      this.clearGuest();
      this.error.set('');
      return;
    }
    if (!existing) this.recordNewGuests([guest], false);
    const request = existing
      ? this.writes.updateGuest(event.id, existing.id, guest)
      : this.writes.addGuest(event.id, guest);
    void this.write(request, existing ? 'Invitado actualizado.' : 'Invitado incorporado.', () => this.clearGuest());
  }

  protected removeQueued(index: number): void {
    this.queuedGuests.update((rows) => rows.filter((_, i) => i !== index));
    this.batchErrors.set(new Map());
  }

  protected saveBatch(): void {
    const event = this.event();
    const rows = this.queuedGuests();
    if (!event || !rows.length || !this.editable() || this.locked()) return;
    this.batchErrors.set(new Map());
    this.recordNewGuests(rows, true);
    void this.write(this.writes.addGuests(event.id, rows), 'Invitados incorporados.', () => this.queuedGuests.set([]));
  }

  protected switchRegistration(): void {
    const event = this.event();
    const registration = this.data()?.registration;
    if (!event || !registration || !this.editable() || this.locked()) return;
    if (event.status === 'PUBLISHED' && registration.enabled) {
      this.ask({ kind: 'revoke' });
      return;
    }
    const enabled = !registration.enabled;
    void this.write(this.writes.setPublicInvitation(event.id, enabled),
      enabled ? 'Inscripción habilitada.' : 'Inscripción desactivada.');
  }

  protected async copyPublicLink(): Promise<void> {
    const url = this.publicLink();
    if (!url || this.locked()) return;
    this.error.set('');
    this.feedback.set('');
    try {
      await navigator.clipboard.writeText(url);
      if (this.publicLink() === url) this.feedback.set('Enlace copiado.');
    } catch {
      if (this.publicLink() === url) this.error.set('No se pudo copiar automáticamente. Selecciona y copia el enlace.');
    }
  }

  protected askCancel(): void {
    if (this.event()?.status !== 'PUBLISHED' || this.locked()) return;
    this.cancelReason.reset('');
    this.ask({ kind: 'cancel' });
  }

  protected askRemove(guest: ManagedGuest): void {
    if (this.editable() && !this.locked()) this.ask({ kind: 'remove', guest });
  }

  protected cancelConfirmation(): void {
    this.confirmation.set(null);
  }

  private ask(action: Confirmation): void {
    this.error.set('');
    this.feedback.set('');
    this.confirmation.set(action);
    this.focus('.confirmation');
  }

  private focus(selector: string): void {
    afterNextRender({
      write: () => this.element.nativeElement.querySelector<HTMLElement>(selector)?.focus(),
    }, { injector: this.injector });
  }

  protected confirm(): void {
    const action = this.confirmation();
    const event = this.event();
    if (!action || !event || !this.editable() || this.locked()) return;
    this.cancelConfirmation();
    switch (action.kind) {
      case 'cancel':
        if (event.status === 'PUBLISHED') {
          void this.write(this.writes.cancel(event.id, this.cancelReason.value.trim()), 'Evento cancelado.');
        }
        break;
      case 'revoke':
        void this.write(this.writes.setPublicInvitation(event.id, false), 'Enlace revocado.');
        break;
      case 'remove':
        void this.write(this.writes.deleteGuest(event.id, action.guest.id, action.guest.answered), 'Invitado eliminado.', () => {
          if (this.editingGuest()?.id === action.guest.id) this.clearGuest();
        });
        break;
      case 'round':
        void this.write(this.writes.replaceCandidates(event.id, action.revision, action.candidates), 'Fechas guardadas.');
        break;
    }
  }

  private async load(id: string): Promise<void> {
    const version = ++this.loadVersion;
    this.loading.set(true);
    this.needsReload.set(true);
    this.notFound.set(false);
    this.error.set('');
    this.publicLink.set(null);
    this.linkUnavailable.set(false);
    try {
      const { event, data } = await this.read(forkJoin({ event: this.api.detail(id), data: this.api.management(id) }));
      if (version !== this.loadVersion || this.id() !== id) return;
      this.event.set(event);
      this.data.set(data);
      this.applySchedule(event, data.usedOptions);
      this.reconcileGuests(data.guests);
      if (event.status === 'PUBLISHED' && data.registration.enabled) {
        try {
          const link = await this.read(this.api.publicInvitationUrl(id));
          if (version === this.loadVersion && this.id() === id) this.publicLink.set(link);
        } catch {
          if (version === this.loadVersion && this.id() === id) this.linkUnavailable.set(true);
        }
      }
      if (version === this.loadVersion && this.id() === id) this.needsReload.set(false);
    } catch (error: unknown) {
      if (version !== this.loadVersion || this.id() !== id || this.destroy.destroyed) return;
      if (apiStatus(error) === 404) {
        this.event.set(null);
        this.data.set(null);
        this.notFound.set(true);
      } else {
        this.error.set('No se pudieron cargar los datos de gestión. Vuelve a intentarlo.');
      }
    } finally {
      if (version === this.loadVersion && this.id() === id) this.loading.set(false);
    }
  }

  private applySchedule(event: EventResponse, used: ReadonlySet<string>): void {
    this.options.clear();
    for (const option of event.responseOptions) {
      const row = optionRow(option);
      if (event.status === 'PUBLISHED' && used.has(option.id)) row.controls.countsAsAttendance.disable();
      this.options.push(row);
    }
    this.candidates.clear();
    for (const row of event.datePoll?.candidateDates ?? []) {
      this.candidates.push(candidateRow({ ...row, startTime: row.startTime ?? '' }));
    }
    this.deadline.reset(event.responseDeadline ?? '');
  }

  private recordNewGuests(rows: GuestInput[], batch: boolean): void {
    this.unconfirmed = { rows, batch, baseline: new Set(this.data()?.guests.map(({ id }) => id)) };
  }

  private reconcileGuests(guests: readonly ManagedGuest[]): void {
    const pending = this.unconfirmed;
    if (!pending) return;
    const remaining = unconfirmedGuests(pending.rows, pending.baseline, guests);
    if (pending.batch) this.queuedGuests.set(remaining);
    else if (remaining.length === 0) this.clearGuest();
    this.unconfirmed = null;
  }

  private async write(request: Observable<unknown>, success: string, applied?: () => void): Promise<void> {
    if (this.locked()) return;
    const id = this.id();
    this.busy.set(true);
    this.feedback.set('');
    this.error.set('');
    try {
      await this.read(request);
      if (this.id() !== id || this.destroy.destroyed) return;
      this.unconfirmed = null;
      applied?.();
      this.feedback.set(success);
      await this.load(id);
    } catch (error: unknown) {
      if (this.id() !== id || this.destroy.destroyed) return;
      this.handleWriteError(error);
    } finally {
      if (!this.destroy.destroyed && this.id() === id) this.busy.set(false);
    }
  }

  private handleWriteError(error: unknown): void {
    const { code, errors } = apiProblem(error);
    const status = apiStatus(error);
    if (Array.isArray(errors) && this.unconfirmed?.batch) {
      const messages = new Map<number, string>();
      for (const row of errors as unknown[]) {
        if (typeof row !== 'object' || !row) continue;
        const { index, code } = row as { index?: unknown; code?: unknown };
        if (typeof index === 'number' && Number.isSafeInteger(index) && index >= 0 && index < this.queuedGuests().length &&
            typeof code === 'string') {
          messages.set(index, Object.hasOwn(guestFields, code) ? guestFields[code] : 'Revisa este invitado.');
        }
      }
      if (messages.size) {
        this.batchErrors.set(messages);
        this.unconfirmed = null;
        return this.error.set('Revisa los invitados señalados antes de guardar el lote.');
      }
    }
    if (code === 'CAPACITY_EXCEEDED') {
      this.unconfirmed = null;
      return this.error.set('El evento ha alcanzado el límite de invitados.');
    }
    if (error instanceof MissingCsrfToken || status === 403 || status === 422 || status === 400 || status === 401) {
      this.unconfirmed = null;
      return this.error.set(error instanceof MissingCsrfToken || status === 403
        ? authErrorMessage(error) : 'No se pudieron guardar los cambios. Revisa los datos.');
    }
    this.needsReload.set(true);
    this.error.set(status === 409
      ? 'La operación entra en conflicto con el estado o los datos actuales. Recarga el evento y revisa el cambio antes de intentarlo de nuevo.'
      : 'No se pudo confirmar el resultado. Recarga el evento antes de repetir la operación.');
  }

  private read<T>(request: Observable<T>): Promise<T> {
    return firstValueFrom(request.pipe(takeUntilDestroyed(this.destroy)));
  }
}
