import { Component, DestroyRef, DOCUMENT, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, forkJoin, map, of, type Observable } from 'rxjs';
import { apiStatus, authErrorMessage, MissingCsrfToken, operationalErrorMessage } from '../../../core/http/api-errors';
import { CopyButton } from '../../../shared/clipboard/copy-button';
import { AuthSession } from '../../auth/auth-session';
import { EventGuestInvitationStatus } from '../event-guest-invitation-status';
import { EventGuestListState, EventGuestListToggle } from '../event-guest-list-controls';
import { EventGuestRow } from '../event-guest-row';
import { EventGuestSearch, guestSearch } from '../event-guest-search';
import { invitationStatuses } from '../event-invitations';
import { eventStatuses, eventTypes, type EventResponse } from '../event-model';
import { EventsApi } from '../events-api';
import {
  canSelect, channelRestriction, dateLabel, hasRecordedInvitation,
  type Channel, type FollowUpData, type FollowUpGuest,
} from './follow-up-data';
import { InvitationApi, type EmailQuota, type PreparedMessage } from './invitation-api';
import { ResultComparison } from './result-comparison';

type Action = 'email' | 'prepare' | 'confirm';
type Outcome = { id: string; name: string; message: string };
type WhatsAppDraft = PreparedMessage & { phone: string | null };
type InvitationFilter = 'all' | Channel | 'pending' | 'sent';

const invitationFilters: readonly { id: InvitationFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'email', label: 'Con correo disponible' },
  { id: 'whatsapp', label: 'Con WhatsApp disponible' },
  { id: 'pending', label: invitationStatuses.NOT_SENT },
  { id: 'sent', label: 'Enviados' },
];

interface Snapshot {
  event: EventResponse;
  data: FollowUpData;
  dates: Map<string, string | null> | null;
}

const batchLimit: Readonly<Record<Channel, number>> = { email: 20, whatsapp: 100 };
const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' });

@Component({
  imports: [RouterLink, EventGuestRow, EventGuestSearch, EventGuestInvitationStatus, EventGuestListState, EventGuestListToggle, ResultComparison, CopyButton],
  templateUrl: './event-follow-up.html',
  styleUrls: ['../event-styles.css', './event-follow-up.css'],
})
export class EventFollowUp {
  private readonly events = inject(EventsApi);
  private readonly invitations = inject(InvitationApi);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  private readonly session = inject(AuthSession);
  private readonly document = inject(DOCUMENT);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly id = toSignal(this.route.paramMap.pipe(map((params) => params.get('id') ?? '')), { requireSync: true });
  private version = 0;

  protected readonly sendingView = this.route.snapshot.data['view'] === 'invitations';
  protected readonly snapshot = signal<Snapshot | null>(null);
  protected readonly loading = signal(false);
  protected readonly stale = signal(false);
  protected readonly notFound = signal(false);
  protected readonly readError = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly query = signal('');
  protected readonly responseFilter = signal('all');
  protected readonly optionFilter = signal('');
  protected readonly sourceFilter = signal('all');
  protected readonly statusFilter = signal('all');
  protected readonly invitationFilters = invitationFilters;
  protected readonly invitationFilter = signal<InvitationFilter>('all');
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly maxDeclarations = batchLimit.whatsapp;
  protected readonly confirmation = signal<{ action: Action; ids: string[]; excluded: number; deferred: number } | null>(null);
  protected readonly quota = signal<EmailQuota | null>(null);
  protected readonly outcomes = signal<Outcome[]>([]);
  protected readonly outcomeTitle = signal('');
  protected readonly prepared = signal<WhatsAppDraft[]>([]);
  protected readonly engaged = signal<ReadonlySet<string>>(new Set());
  protected readonly declarations = signal<ReadonlySet<string>>(new Set());
  private readonly uncertainEmail = signal<ReadonlySet<string>>(new Set());
  protected readonly showAll = signal(false);

  protected readonly statuses = eventStatuses;
  protected readonly invitationStatuses = invitationStatuses;
  protected readonly types = eventTypes;
  protected readonly blocked = computed(() => this.loading() || this.busy() || this.stale());
  protected readonly canSend = computed(() =>
    this.sendingView && this.snapshot()?.event.status === 'PUBLISHED' && !this.blocked());
  protected readonly invitationRows = computed(() => {
    const snapshot = this.snapshot();
    if (!this.sendingView || !snapshot) return [];
    const { event, data, dates } = snapshot;
    return data.guests.map((guest) => ({
      guest,
      emailRestriction: event.status !== 'PUBLISHED' ? 'Evento sin convocatoria activa' :
        this.uncertainEmail().has(guest.id) ? 'Envío por verificar' : channelRestriction('email', guest),
      whatsappRestriction: event.status !== 'PUBLISHED' ? 'Evento sin convocatoria activa' : channelRestriction('whatsapp', guest),
      sent: hasRecordedInvitation(guest, dates),
    }));
  });
  protected readonly invitationTotals = computed(() => {
    const rows = this.invitationRows();
    return {
      email: rows.filter((row) => row.emailRestriction === null).length,
      whatsapp: rows.filter((row) => row.whatsappRestriction === null).length,
      pending: rows.some((row) => row.sent === null) ? null : rows.filter((row) => row.sent === false).length,
    };
  });
  protected readonly filteredInvitations = computed(() => {
    const filter = this.invitationFilter();
    const matches = guestSearch(this.query(), true);
    return this.invitationRows().filter((row) => matches(row.guest) &&
      (filter === 'all' || (filter === 'email' && row.emailRestriction === null) ||
        (filter === 'whatsapp' && row.whatsappRestriction === null) ||
        (filter === 'pending' && row.sent === false) || (filter === 'sent' && row.sent === true)));
  });
  protected readonly visibleInvitations = computed(() => this.showAll() ? this.filteredInvitations() : this.filteredInvitations().slice(0, 20));
  protected readonly selectedOutsideFilter = computed(() =>
    this.selected().size - this.filteredInvitations().filter(({ guest }) => this.selected().has(guest.id)).length);
  protected readonly batches = computed(() => {
    const selected = this.selected();
    const rows = this.invitationRows().filter(({ guest }) => selected.has(guest.id));
    const batch = (channel: Channel) => {
      const eligible = rows.filter((row) => row[channel === 'email' ? 'emailRestriction' : 'whatsappRestriction'] === null);
      return {
        ids: eligible.slice(0, batchLimit[channel]).map(({ guest }) => guest.id),
        excluded: rows.length - eligible.length,
        deferred: Math.max(0, eligible.length - batchLimit[channel]),
      };
    };
    return { email: batch('email'), whatsapp: batch('whatsapp') };
  });
  protected readonly filtered = computed(() => {
    const matches = guestSearch(this.query());
    const option = this.optionFilter();
    return (this.snapshot()?.data.guests ?? []).filter((guest) =>
      (!option || guest.selectedOptions.some(({ optionId }) => optionId === option)) &&
      (this.responseFilter() === 'all' || (this.responseFilter() === 'answered') === guest.answered) &&
      (this.sourceFilter() === 'all' || guest.source === this.sourceFilter()) &&
      (this.statusFilter() === 'all' || guest.status === this.statusFilter()) &&
      matches(guest));
  });
  protected readonly visible = computed(() => this.showAll() ? this.filtered() : this.filtered().slice(0, 20));
  protected readonly availabilityByGuest = computed(() => {
    const labels = new Map<string, string[]>();
    const availability = this.snapshot()?.data.availability;
    for (const candidate of availability?.candidates ?? []) {
      const label = dateLabel(candidate.date, candidate.startTime);
      for (const id of candidate.guests) {
        const previous = labels.get(id) ?? [];
        previous.push(label);
        labels.set(id, previous);
      }
    }
    return labels;
  });
  protected readonly sentCount = computed(() => {
    const snapshot = this.snapshot();
    if (!snapshot) return null;
    const { data, dates } = snapshot;
    if (data.guests.some((guest) => guest.status === 'OPENED' && !dates?.has(guest.id))) return null;
    return data.guests.filter((guest) => guest.status === 'SENT' || !!dates?.get(guest.id)).length;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.snapshot.set(null);
        this.busy.set(false);
        this.error.set('');
        this.outcomes.set([]);
        this.quota.set(null);
        this.prepared.set([]);
        this.engaged.set(new Set());
        this.declarations.set(new Set());
        this.selected.set(new Set());
        this.uncertainEmail.set(new Set());
        this.confirmation.set(null);
        this.query.set('');
        this.invitationFilter.set('all');
        this.responseFilter.set('all');
        this.optionFilter.set('');
        this.sourceFilter.set('all');
        this.statusFilter.set('all');
        this.showAll.set(false);
        void this.load(id);
      });
    });
  }

  canLeave(): boolean {
    return !this.busy() || this.session.user() === null;
  }

  protected retry(): void {
    if (!this.loading() && !this.busy()) void this.load(this.id());
  }

  protected chooseInvitationFilter(filter: InvitationFilter): void {
    this.invitationFilter.set(filter);
    this.showAll.set(false);
  }

  protected toggleGuest(guest: FollowUpGuest, checked: boolean): void {
    if (!this.canSend() || this.confirmation()) return;
    const set = new Set(this.selected());
    if (!checked) set.delete(guest.id);
    else set.add(guest.id);
    this.selected.set(set);
  }

  protected selectFiltered(): void {
    if (!this.canSend() || this.confirmation()) return;
    this.selected.update((ids) => new Set([...ids, ...this.filteredInvitations().map(({ guest }) => guest.id)]));
  }

  protected clearSelection(): void {
    if (this.canSend() && !this.confirmation()) this.selected.set(new Set());
  }

  protected submitSelection(channel: Channel): void {
    if (!this.canSend() || this.confirmation()) return;
    const batch = this.batches()[channel];
    if (batch.ids.length) this.ask(channel === 'email' ? 'email' : 'prepare', batch.ids, batch.excluded, batch.deferred);
  }

  protected engage(id: string): void {
    if (this.canSend()) this.engaged.update((value) => new Set([...value, id]));
  }

  protected toggleDeclaration(id: string, checked: boolean): void {
    if (!this.canSend() || this.confirmation() || !this.engaged().has(id)) return;
    const set = new Set(this.declarations());
    if (!checked) set.delete(id);
    else if (set.size < this.maxDeclarations) set.add(id);
    this.declarations.set(set);
  }

  protected askDeclarations(): void {
    if (this.canSend() && this.declarations().size > 0) {
      this.ask('confirm', [...this.declarations()]);
    }
  }

  protected approve(): void {
    const pending = this.confirmation();
    if (!pending || !this.canSend()) return;
    this.confirmation.set(null);
    void this.perform(pending.action, pending.ids);
  }

  private ask(action: Action, ids: string[], excluded = 0, deferred = 0): void {
    this.confirmation.set({ action, ids, excluded, deferred });
    this.focus('.confirmation');
  }

  private focus(selector: string): void {
    afterNextRender({
      write: () => this.element.nativeElement.querySelector<HTMLElement>(selector)?.focus(),
    }, { injector: this.injector });
  }

  protected invitationUrl(guest: FollowUpGuest): string | null {
    const origin = this.document.defaultView?.location.origin;
    return origin && guest.path ? new URL(guest.path, origin).href : null;
  }

  protected nameFor(id: string): string {
    return this.snapshot()?.data.guests.find((guest) => guest.id === id)?.name ?? 'Invitado';
  }

  protected formatInstant(value: string): string {
    return dateFormat.format(new Date(value));
  }

  private async load(id: string): Promise<void> {
    const version = ++this.version;
    this.loading.set(true);
    this.stale.set(true);
    this.notFound.set(false);
    this.readError.set('');
    try {
      const result = await this.read(forkJoin({
        event: this.events.detail(id),
        data: this.events.followUp(id),
        dates: this.events.invitationDates(id).pipe(catchError(() => of(null))),
      }));
      if (this.id() !== id || version !== this.version) return;
      if ((result.event.eventType === 'DATE_POLL') !== (result.data.availability !== null)) {
        throw new Error('Tipo de seguimiento inesperado');
      }
      if (!result.data.options.some(({ id }) => id === this.optionFilter())) this.optionFilter.set('');
      this.snapshot.set(result);
      this.pruneSelections(result);
      this.stale.set(false);
    } catch (failure: unknown) {
      if (this.id() !== id || version !== this.version || this.destroy.destroyed) return;
      if (apiStatus(failure) === 404) {
        this.snapshot.set(null);
        this.notFound.set(true);
        this.prepared.set([]);
        this.selected.set(new Set());
        this.confirmation.set(null);
      } else {
        this.readError.set('No se pudo actualizar el seguimiento. Vuelve a consultar los datos.');
      }
    } finally {
      if (this.id() === id && version === this.version) this.loading.set(false);
    }
  }

  private pruneSelections({ event, data }: Snapshot): void {
    const guests = new Map(data.guests.map((guest) => [guest.id, guest]));
    this.prepared.update((rows) => rows.filter((row) => {
      const guest = guests.get(row.id);
      return event.status === 'PUBLISHED' && guest && canSelect('whatsapp', guest) && guest.phoneE164 === row.phone;
    }));
    const prepared = new Set(this.prepared().map(({ id }) => id));
    this.engaged.update((ids) => new Set([...ids].filter((id) => prepared.has(id))));
    this.declarations.update((ids) => new Set([...ids].filter((id) => prepared.has(id))));
    this.selected.update((ids) => new Set([...ids].filter((id) => event.status === 'PUBLISHED' && guests.has(id))));
  }

  private async perform(action: Action, ids: string[]): Promise<void> {
    if (!this.canSend() || !ids.length) return;
    const id = this.id();
    const guests = new Map(this.snapshot()?.data.guests.map((guest) => [guest.id, guest]));
    this.busy.set(true);
    this.error.set('');
    this.outcomes.set([]);
    this.outcomeTitle.set(action === 'email' ? 'Resultado del correo'
      : action === 'prepare' ? 'Preparación de WhatsApp' : 'Confirmaciones de WhatsApp');
    let completedIds = ids;

    try {
      if (action === 'email') {
        const { rows, quota } = await this.read(this.invitations.sendEmail(id, ids));
        if (this.id() !== id) return;
        this.quota.set(quota);
        completedIds = rows.filter((row) => row.status !== 'SKIPPED' || !row.suspended).map(({ id }) => id);
        this.markUncertain(rows.filter((row) => row.status === 'SENT' && !row.recorded).map(({ id }) => id));
        this.showOutcomes(rows, guests);
      } else if (action === 'prepare') {
        const rows = await this.read(this.invitations.prepareWhatsApp(id, ids));
        if (this.id() !== id) return;
        const drafts = rows.flatMap(({ prepared }) => prepared
          ? [{ ...prepared, phone: guests.get(prepared.id)?.phoneE164 ?? null }] : []);
        this.prepared.update((existing) => [...existing.filter((row) => !ids.includes(row.id)), ...drafts]);
        this.showOutcomes(rows, guests);
      } else {
        const rows = await this.read(this.invitations.confirmWhatsApp(id, ids));
        if (this.id() !== id) return;
        this.prepared.update((existing) => existing.filter((row) => !ids.includes(row.id)));
        this.showOutcomes(rows, guests);
      }
    } catch (failure: unknown) {
      if (this.id() !== id || this.destroy.destroyed) return;
      const operational = operationalErrorMessage(failure);
      if (operational) {
        completedIds = [];
        return this.error.set(operational);
      }
      const status = apiStatus(failure);
      const uncertain = !(failure instanceof MissingCsrfToken) && ![400, 401, 403, 422].includes(status ?? 0);
      if (uncertain && action === 'email') {
        this.markUncertain(ids);
        this.quota.set(null);
      }
      if (uncertain && action === 'confirm') this.prepared.update((rows) => rows.filter((row) => !ids.includes(row.id)));
      this.error.set(status === 403 || failure instanceof MissingCsrfToken ? authErrorMessage(failure) : uncertain
        ? action === 'prepare' ? 'No se pudieron preparar los mensajes. Se volverán a consultar los invitados.'
          : 'No se pudo confirmar el resultado completo. Puede haber operaciones realizadas. Revisa el seguimiento antes de repetir.'
        : 'La operación no pudo completarse. Revisa la selección y los límites del servidor.');
    } finally {
      if (this.id() === id && !this.destroy.destroyed) {
        if (completedIds.length) {
          const completed = new Set(completedIds);
          if (action === 'confirm') this.declarations.update((rows) => new Set([...rows].filter((row) => !completed.has(row))));
          else this.selected.update((rows) => new Set([...rows].filter((row) => !completed.has(row))));
          await this.load(id);
        }
        if (this.id() === id && !this.destroy.destroyed) this.busy.set(false);
      }
    }
  }

  private markUncertain(ids: readonly string[]): void {
    this.uncertainEmail.update((existing) => new Set([...existing, ...ids]));
  }

  private showOutcomes(rows: readonly { id: string; message: string }[], guests: ReadonlyMap<string, FollowUpGuest>): void {
    this.outcomes.set(rows.map((row) => ({ ...row, name: guests.get(row.id)?.name ?? 'Invitado' })));
  }

  private read<T>(request: Observable<T>): Promise<T> {
    return firstValueFrom(request.pipe(takeUntilDestroyed(this.destroy)));
  }
}
