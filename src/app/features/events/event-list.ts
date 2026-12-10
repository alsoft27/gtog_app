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

type FilterableEvent = Pick<EventSummaryResponse, 'title' | 'status' | 'eventType'> & {
  readonly startDate?: string | null;
  readonly startTime?: string | null;
};

export const eventStatusChoices = [
  { key: 'all', label: 'Todos' },
  { key: 'PUBLISHED', label: 'Publicados' },
  { key: 'DRAFT', label: 'Borradores' },
  { key: 'CANCELLED', label: 'Cancelados' },
  { key: 'FINISHED', label: 'Finalizados' },
] as const;

export function visibleEvents<T extends FilterableEvent>(events: readonly T[], filters: EventFilters): T[] {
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
      if (!left.startDate) return right.startDate ? 1 : 0;
      if (!right.startDate) return -1;
      const dateOrder = left.startDate.localeCompare(right.startDate);
      if (dateOrder) return dateOrder;
      if (!left.startTime) return right.startTime ? 1 : 0;
      if (!right.startTime) return -1;
      return left.startTime.localeCompare(right.startTime);
    });
  }
  return filtered;
}

export function formatLocalDateTime(value: string): string {
  return value.replace('T', ' · ');
}

export function formatEventDate(date: string, time?: string): string {
  return time ? date + ' · ' + time : date;
}

export function dashboardTotals(events: readonly EventSummaryResponse[]) {
  return events.reduce((totals, event) => {
    if (event.status === 'PUBLISHED') totals.published++;
    totals.guests += event.totalGuests;
    totals.answered += event.answered;
    return totals;
  }, { published: 0, guests: 0, answered: 0 });
}

const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
const weekdays = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const monthOffsets = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];

export function calendarParts(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  // Día de la semana del calendario gregoriano a partir de la fecha civil.
  const adjustedYear = month < 3 ? year - 1 : year;
  const index = (adjustedYear + Math.floor(adjustedYear / 4) - Math.floor(adjustedYear / 100) +
    Math.floor(adjustedYear / 400) + monthOffsets[month - 1] + day) % 7;
  return { day, month: months[month - 1], weekday: weekdays[index], year };
}
