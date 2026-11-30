import { Component, computed, input, signal } from '@angular/core';
import { PlatformIdentity } from '../../shared/platform/platform-identity';
import { type SavedGuest } from './event-invitations';
import { formatEventDate, formatLocalDateTime } from './event-list';
import { eventStatuses, eventTypes, modalities, type EventResponse } from './event-model';
import { type EventReadState } from './event-read-state';

const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
const weekdays = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const monthOffsets = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];

function calendarParts(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  // Día de la semana del calendario gregoriano a partir de la fecha civil.
  const adjustedYear = month < 3 ? year - 1 : year;
  const index = (adjustedYear + Math.floor(adjustedYear / 4) - Math.floor(adjustedYear / 100) +
    Math.floor(adjustedYear / 400) + monthOffsets[month - 1] + day) % 7;
  return { day, month: months[month - 1], weekday: weekdays[index], year };
}

@Component({
  selector: 'gtog-event-preview',
  imports: [PlatformIdentity],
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
  protected initials(name: string): string {
    return name.trim().split(/\s+/).slice(0, 2).map((part) => [...part][0] ?? '').join('').toLocaleUpperCase('es');
  }
}
