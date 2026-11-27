import { type EventStatus, type EventSummaryResponse, type EventType } from './event-model';

export type EventOrder = 'api' | 'title' | 'start';
export interface EventFilters {
  readonly status: EventStatus | 'all';
  readonly type: EventType | 'all';
  readonly search: string;
  readonly order: EventOrder;
}

const sortByTitle = new Intl.Collator('es', { sensitivity: 'base' });
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es');

export function visibleEvents(events: readonly EventSummaryResponse[], filters: EventFilters): EventSummaryResponse[] {
  const query = normalize(filters.search.trim());
  const filtered = events.filter(({ title, status, eventType }) =>
    (filters.status === 'all' || status === filters.status) &&
    (filters.type === 'all' || eventType === filters.type) &&
    (!query || normalize(title).includes(query)),
  );

  if (filters.order === 'title') {
    filtered.sort((left, right) => sortByTitle.compare(left.title, right.title));
  } else if (filters.order === 'start') {
    filtered.sort((left, right) => {
      const leftStart = left.eventType === 'FIXED_DATE' ? left.startsAt : null;
      const rightStart = right.eventType === 'FIXED_DATE' ? right.startsAt : null;
      if (!leftStart) return rightStart ? 1 : 0;
      if (!rightStart) return -1;
      return leftStart.localeCompare(rightStart);
    });
  }
  return filtered;
}

export function formatLocalDateTime(value: string): string {
  // Es hora civil del evento. La proyección del listado no incluye zona ni instante.
  return value.replace('T', ' · ');
}

export function dashboardTotals(events: readonly EventSummaryResponse[]) {
  return events.reduce((totals, event) => {
    if (event.status === 'PUBLISHED') totals.published++;
    totals.guests += event.totalGuests;
    totals.answered += event.answered;
    return totals;
  }, { published: 0, guests: 0, answered: 0 });
}
