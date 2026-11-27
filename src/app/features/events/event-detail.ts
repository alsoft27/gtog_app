import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, distinctUntilChanged, map, startWith, switchMap } from 'rxjs';
import { formatLocalDateTime } from './event-list';
import { eventStatuses, eventTypes, modalities } from './event-model';
import { eventReadState } from './event-read-state';
import { EventsApi } from './events-api';

@Component({
  imports: [RouterLink],
  templateUrl: './event-detail.html',
  styleUrls: ['./event-styles.css', './event-detail.css'],
})
export class EventDetail {
  private readonly api = inject(EventsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly reload = new Subject<void>();
  private readonly deferredRoute: unknown = this.route.snapshot.data['deferred'];
  protected readonly deferred = this.deferredRoute === 'draft' || this.deferredRoute === 'management'
    ? this.deferredRoute
    : undefined;
  protected readonly statusLabels = eventStatuses;
  protected readonly typeLabels = eventTypes;
  protected readonly modalityLabels = modalities;
  protected readonly formatDate = formatLocalDateTime;

  protected readonly state = toSignal(this.route.paramMap.pipe(
    map((params) => params.get('id') ?? ''),
    distinctUntilChanged(),
    switchMap((id) => this.reload.pipe(
      startWith(undefined),
      switchMap(() => eventReadState(this.api.detail(id), true)),
    )),
  ), { requireSync: true });

  protected retry(): void {
    this.reload.next();
  }
}
