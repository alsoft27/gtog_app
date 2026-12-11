import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { distinctUntilChanged, map, of, Subject, startWith, switchMap } from 'rxjs';
import { ParticipationList } from '../participations/participation-list';
import { DashboardFilters } from './dashboard-filters';
import { EventDeleteDialog, eventDeletedMessage, type EventDeletion } from './event-delete-dialog';
import { dashboardTotals, formatEventDate, visibleEvents, type EventFilters } from './event-list';
import { eventStatuses, eventTypes, modalities, type EventSummaryResponse } from './event-model';
import { eventReadState, type EventReadState } from './event-read-state';
import { EventsApi } from './events-api';

@Component({
  imports: [RouterLink, ParticipationList, DashboardFilters, EventDeleteDialog],
  templateUrl: './events-dashboard.html',
  styleUrls: ['./event-styles.css', './events-dashboard.css'],
})
export class EventsDashboard {
  private readonly api = inject(EventsApi);
  private readonly reload = new Subject<void>();
  private readonly route = inject(ActivatedRoute);
  private readonly tab = this.route.queryParamMap.pipe(
    map((params) => params.get('tab') === 'participo'),
    distinctUntilChanged(),
  );
  protected readonly participating = toSignal(this.tab, { requireSync: true });
  private readonly listState = toSignal(this.tab.pipe(
    switchMap((participating) => participating ? of<EventReadState<readonly EventSummaryResponse[]>>({ kind: 'loading' })
      : this.reload.pipe(startWith(undefined), switchMap(() => eventReadState(this.api.list())))),
  ), { requireSync: true });

  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLHeadingElement>>('heading');
  private readonly removed = signal<ReadonlySet<string>>(new Set());
  protected readonly feedback = signal<EventDeletion['kind'] | null>(
    inject(Router).currentNavigation()?.extras.info === 'event-deleted' ? 'deleted' : null,
  );
  protected readonly deletedMessage = eventDeletedMessage;
  protected readonly state = computed(() => {
    const state = this.listState();
    return state.kind === 'loaded' ? { ...state, value: state.value.filter(({ id }) => !this.removed().has(id)) } : state;
  });

  protected applyDeletion({ id, kind }: EventDeletion): void {
    this.removed.update((removed) => new Set([...removed, id]));
    this.feedback.set(kind);
    afterNextRender({ write: () => this.heading().nativeElement.focus() }, { injector: this.injector });
  }

  protected readonly filter = signal<EventFilters>({
    status: 'all', type: 'all', search: '', order: 'api',
  });
  protected readonly statusLabels = eventStatuses;
  protected readonly typeLabels = eventTypes;
  protected readonly modalityLabels = modalities;
  protected readonly totals = computed(() => dashboardTotals(this.events()));
  protected readonly filteredEvents = computed(() => visibleEvents(this.events(), this.filter()));
  protected readonly formatEventDate = formatEventDate;

  private readonly events = computed(() => {
    const state = this.state();
    return state.kind === 'loaded' ? state.value : [];
  });

  protected retry(): void {
    this.reload.next();
  }

  protected responsePercent(answered: number, total: number): number {
    return total === 0 ? 0 : Math.min(100, answered * 100 / total);
  }
}
