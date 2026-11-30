import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, combineLatest, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { type EventResponse } from './event-model';
import { EventPreview } from './event-preview';
import { eventReadState } from './event-read-state';
import { EventsApi } from './events-api';

@Component({
  imports: [RouterLink, EventPreview],
  templateUrl: './event-detail.html',
  styleUrls: ['./event-styles.css', './event-detail.css'],
})
export class EventDetail {
  private readonly api = inject(EventsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly reload = new Subject<void>();
  private readonly deferredRoute: unknown = this.route.snapshot.data['deferred'];
  protected readonly deferred = this.deferredRoute === 'management';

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
    return combineLatest({
      guestState: eventReadState(this.api.guests(event.id)),
      publicLimit: showPublicLimit ? eventReadState(this.api.publicInvitationLimit(event.id)) : of(null),
      publicLink: event.status === 'PUBLISHED' && event.publicInvitationEnabled
        ? eventReadState(this.api.publicInvitationUrl(event.id)) : of(null),
    }).pipe(map((details) => ({ kind: 'loaded' as const, value: event, ...details })));
  }
}
