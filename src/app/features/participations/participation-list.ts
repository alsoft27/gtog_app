import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, startWith, switchMap, tap } from 'rxjs';
import { apiStatus } from '../../core/http/api-errors';
import { AuthSession } from '../auth/auth-session';
import { DashboardFilters } from '../events/dashboard-filters';
import { visibleEvents, type EventFilters } from '../events/event-list';
import { eventStatuses, eventTypes, modalities } from '../events/event-model';
import { eventReadState } from '../events/event-read-state';
import { civilLabel, guestDate } from '../guest/guest-model';
import { ParticipationsApi, type ParticipationSummary } from './participations-api';

@Component({
  selector: 'gtog-participation-list',
  imports: [RouterLink, DashboardFilters],
  templateUrl: './participation-list.html',
  styleUrls: ['../events/event-styles.css', '../events/events-dashboard.css'],
})
export class ParticipationList {
  private readonly api = inject(ParticipationsApi);
  private readonly session = inject(AuthSession);
  protected readonly reload = new Subject<void>();
  protected readonly state = toSignal(this.reload.pipe(
    startWith(undefined),
    switchMap(() => eventReadState(this.api.list().pipe(tap({
      error: (error: unknown) => { if (apiStatus(error) === 401) this.session.expire(); },
    })))),
  ), { requireSync: true });

  protected readonly filter = signal<EventFilters>({ status: 'all', type: 'all', search: '', order: 'api' });
  protected readonly events = computed(() => {
    const state = this.state();
    return state.kind === 'loaded' ? visibleEvents(state.value, this.filter()) : [];
  });
  protected readonly statuses = eventStatuses;
  protected readonly types = eventTypes;
  protected readonly modalities = modalities;
  protected readonly date = guestDate;

  protected answers(event: ParticipationSummary): readonly string[] {
    if (event.eventType === 'DATE_POLL') {
      const selected = event.myAvailability?.candidateDateIds;
      if (selected?.length === 0) return ['Ninguna de las fechas'];
      return (event.datePoll?.candidateDates ?? []).filter(({ id }) => selected?.includes(id))
        .map(({ date, startTime }) => civilLabel(date, startTime));
    }
    return (event.responseOptions ?? []).filter(({ id }) => event.myResponse?.responseOptionIds.includes(id))
      .map(({ label }) => label);
  }
}
