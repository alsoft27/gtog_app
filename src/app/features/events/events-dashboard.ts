import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, startWith, switchMap } from 'rxjs';
import { AuthSession } from '../auth/auth-session';
import { dashboardTotals, formatLocalDateTime, visibleEvents, type EventFilters } from './event-list';
import { eventStatuses, eventTypes, modalities } from './event-model';
import { eventReadState } from './event-read-state';
import { EventsApi } from './events-api';

@Component({
  imports: [RouterLink],
  templateUrl: './events-dashboard.html',
  styleUrls: ['./event-styles.css', './events-dashboard.css'],
})
export class EventsDashboard {
  private readonly api = inject(EventsApi);
  private readonly reload = new Subject<void>();
  protected readonly user = inject(AuthSession).user;
  protected readonly state = toSignal(this.reload.pipe(
    startWith(undefined),
    switchMap(() => eventReadState(this.api.list())),
  ), { requireSync: true });

  protected readonly filter = signal<EventFilters>({
    status: 'all', type: 'all', search: '', order: 'api',
  });
  protected readonly statusLabels = eventStatuses;
  protected readonly typeLabels = eventTypes;
  protected readonly modalityLabels = modalities;
  protected readonly statusChoices = [
    { key: 'all', label: 'Todos' },
    { key: 'PUBLISHED', label: 'Publicados' },
    { key: 'DRAFT', label: 'Borradores' },
    { key: 'CANCELLED', label: 'Cancelados' },
    { key: 'FINISHED', label: 'Finalizados' },
  ] as const;
  protected readonly totals = computed(() => dashboardTotals(this.events()));
  protected readonly filteredEvents = computed(() => visibleEvents(this.events(), this.filter()));
  protected readonly formatDate = formatLocalDateTime;

  private readonly events = computed(() => {
    const state = this.state();
    return state.kind === 'loaded' ? state.value : [];
  });

  protected setStatus(status: EventFilters['status']): void {
    this.filter.update((filter) => ({ ...filter, status }));
  }

  protected setType(type: string): void {
    if (type === 'all' || type === 'FIXED_DATE' || type === 'DATE_POLL') {
      this.filter.update((filter) => ({ ...filter, type }));
    }
  }

  protected setSearch(search: string): void {
    this.filter.update((filter) => ({ ...filter, search }));
  }

  protected setOrder(order: string): void {
    if (order === 'api' || order === 'title' || order === 'start') {
      this.filter.update((filter) => ({ ...filter, order }));
    }
  }

  protected retry(): void {
    this.reload.next();
  }

  protected responsePercent(answered: number, total: number): number {
    return total === 0 ? 0 : Math.min(100, answered * 100 / total);
  }
}
