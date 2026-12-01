import { Component, computed, input, signal } from '@angular/core';
import { PlatformIdentity } from '../../shared/platform/platform-identity';
import { EventGuestListState, EventGuestListToggle } from './event-guest-list-controls';
import { EventGuestRow } from './event-guest-row';
import { type SavedGuest } from './event-invitations';
import { calendarParts, formatEventDate, formatLocalDateTime } from './event-list';
import { eventStatuses, eventTypes, modalities, type EventResponse } from './event-model';
import { type EventReadState } from './event-read-state';

@Component({
  selector: 'gtog-event-preview',
  imports: [PlatformIdentity, EventGuestRow, EventGuestListState, EventGuestListToggle],
  templateUrl: './event-preview.html',
  styleUrl: './event-preview.css',
})
export class EventPreview {
  readonly event = input.required<EventResponse>();
  readonly guestState = input.required<EventReadState<readonly SavedGuest[]>>();
  readonly publicLimit = input<EventReadState<number> | null>(null);
  readonly publicLink = input<EventReadState<string | null> | null>(null);
  readonly showStatus = input(false);
  protected readonly statusLabels = eventStatuses;
  protected readonly modalities = modalities;
  protected readonly eventTypes = eventTypes;
  protected readonly formatEventDate = formatEventDate;
  protected readonly formatDeadline = formatLocalDateTime;
  protected readonly showAllGuests = signal(false);
  protected readonly guestPreviewSize = 5;
  protected readonly visibleGuests = computed(() => {
    const state = this.guestState();
    if (state.kind !== 'loaded') return [];
    return this.showAllGuests() ? state.value : state.value.slice(0, this.guestPreviewSize);
  });
  protected readonly candidates = computed(() => (this.event().datePoll?.candidateDates ?? []).map(
    (candidate) => ({ ...candidate, ...calendarParts(candidate.date) })));
}
