import { Component, computed, input } from '@angular/core';
import { PlatformIdentity } from '../../shared/platform/platform-identity';
import { eventStatuses, eventTypes, modalities } from '../events/event-model';
import { civilLabel, deadlineLabel, guestDate, type PublicEvent } from './guest-model';
import { GuestVenueMap } from './guest-venue-map';

@Component({
  selector: 'gtog-guest-event-header',
  imports: [PlatformIdentity, GuestVenueMap],
  styleUrl: './guest.css',
  template: `
    @let event = details();
    <header class="card guest-hero">
      <p class="eyebrow">{{ heading() }}</p>
      <h1>{{ event.title }}</h1>
      @if (event.description) { <p class="description">{{ event.description }}</p> }
      <div class="badges">
        <span class="pill">{{ modalities[event.modality] }}</span>
        <span class="pill">{{ types[event.eventType] }}</span>
        <span class="pill">{{ statuses[event.status] }}</span>
      </div>
    </header>
    <section class="card facts" aria-label="Información del evento">
      @if (start() || end() || deadline() || event.datePoll?.candidateDates?.length) {
        <div>
          <h2><svg aria-hidden="true"><use href="brand/event-preview.svg#calendar"/></svg>Fecha y horario</h2>
          @if (start(); as value) { <p><strong>Inicio</strong> {{ value }}</p> }
          @if (end(); as value) { <p><strong>Fin</strong> {{ value }}</p> }
          @if (event.datePoll?.candidateDates?.length) {
            @if (showCandidates()) {
              <ul class="date-list">
                @for (date of event.datePoll!.candidateDates; track date.id) {
                  <li>{{ civilLabel(date.date, date.startTime) }}</li>
                }
              </ul>
            } @else { <p>{{ event.datePoll!.candidateDates.length }} fechas propuestas</p> }
          }
          @if (event.timeZone) { <p>Zona del evento: {{ event.timeZone }}</p> }
          @if (deadline(); as until) { <p><strong>Plazo de respuesta</strong> {{ deadlineLabel(until) }} · {{ event.timeZone }}</p> }
        </div>
      }
      @if (event.modality === 'IN_PERSON' && event.venue; as venue) {
        <div>
          <h2><svg aria-hidden="true"><use href="brand/event-preview.svg#pin"/></svg>Lugar</h2>
          <p><strong>{{ venue.placeName }}</strong><br>{{ venue.address }}</p>
          @if (venue.directions) { <p>{{ venue.directions }}</p> }
          <gtog-guest-venue-map [venue]="venue" />
        </div>
      } @else if (event.modality === 'ONLINE' && event.onlineAccessInfo?.platform; as platform) {
        <div>
          <h2>Plataforma online</h2>
          <gtog-platform-identity [name]="platform" />
        </div>
      }
    </section>
  `,
})
export class GuestEventHeader {
  readonly details = input.required<PublicEvent>();
  readonly heading = input.required<string>();
  readonly deadline = input<string | undefined>();
  readonly showCandidates = input(false);
  protected readonly modalities = modalities;
  protected readonly types = eventTypes;
  protected readonly statuses = eventStatuses;
  protected readonly civilLabel = civilLabel;
  protected readonly deadlineLabel = deadlineLabel;
  protected readonly start = computed(() => {
    const event = this.details();
    return event.eventType === 'FIXED_DATE' ? guestDate(event.startDate, event.startTime, event.startsAtInstant, event.startsAt) : null;
  });
  protected readonly end = computed(() => {
    const event = this.details();
    return event.eventType === 'FIXED_DATE' ? guestDate(event.endDate, event.endTime, event.endsAtInstant, event.endsAt) : null;
  });
}
