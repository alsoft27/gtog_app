import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, combineLatest, distinctUntilChanged, map, of, shareReplay, startWith, switchMap, type Observable } from 'rxjs';
import { type EventResponse } from './event-model';
import { EventPreview } from './event-preview';
import { EventWall } from './wall/event-wall';
import { eventReadState, type EventReadState } from './event-read-state';
import { EventsApi } from './events-api';
import { type FollowUpData } from './follow-up/follow-up-data';

@Component({
  imports: [RouterLink, EventPreview, EventWall],
  templateUrl: './event-detail.html',
  styleUrls: ['./event-styles.css', './event-detail.css'],
})
export class EventDetail {
  private readonly api = inject(EventsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly reload = new Subject<void>();
  protected readonly saved = inject(Router).currentNavigation()?.extras.info === 'event-saved';

  protected readonly state = toSignal(this.route.paramMap.pipe(
    map((params) => params.get('id') ?? ''),
    distinctUntilChanged(),
    switchMap((id) => this.reload.pipe(
      startWith(undefined),
      switchMap(() => eventReadState(this.api.detail(id), true).pipe(
        switchMap((state) => state.kind === 'loaded' ? this.withInvitationDetails(state.value) : of(state)),
      )),
    )),
  ), { requireSync: true });

  protected retry(): void {
    this.reload.next();
  }

  private withInvitationDetails(event: EventResponse) {
    const showPublicLimit = event.publicInvitationEnabled && (event.status === 'DRAFT' || event.status === 'PUBLISHED');
    const dashboard: Observable<EventReadState<FollowUpData> | null> = this.saved
      ? eventReadState(this.api.followUp(event.id)).pipe(shareReplay({ bufferSize: 1, refCount: true }))
      : of(null);
    return combineLatest({
      guestState: eventReadState(this.api.guests(event.id)),
      dashboard,
      publicLimit: !showPublicLimit ? of(null) : this.saved
        ? dashboard.pipe(map((state) => state?.kind === 'loaded' ? { kind: 'loaded' as const, value: state.value.registration.limit } : state))
        : eventReadState(this.api.publicInvitationLimit(event.id)),
      publicLink: event.status === 'PUBLISHED' && event.publicInvitationEnabled
        ? eventReadState(this.api.publicInvitationUrl(event.id)) : of(null),
    }).pipe(map((details) => ({ kind: 'loaded' as const, value: event, ...details })));
  }
}
