import { describe, expect, it } from 'vitest';
import { dashboardTotals, formatLocalDateTime, visibleEvents, type EventFilters } from './event-list';
import { type EventSummaryResponse } from './event-model';

const defaults: EventFilters = { search: '', order: 'api', status: 'all', type: 'all' };
const events: readonly EventSummaryResponse[] = [
  {
    id: 'poll', title: 'Ático compartido', eventType: 'DATE_POLL', modality: 'ONLINE',
    status: 'PUBLISHED', totalGuests: 10, answered: 3, pending: 7, attending: 0,
  },
  {
    id: 'later', title: 'Zaragoza', startDate: '2027-06-12', startTime: '09:30:45', eventType: 'FIXED_DATE', modality: 'IN_PERSON',
    status: 'DRAFT', totalGuests: 0, answered: 0, pending: 0, attending: 0,
  },
  {
    id: 'earlier', title: 'Bilbao', startDate: '2027-02-09', startTime: '21:00', eventType: 'FIXED_DATE', modality: 'IN_PERSON',
    status: 'FINISHED', totalGuests: 4, answered: 3, pending: 1, attending: 2,
  },
];

describe('event summaries', () => {
  it('combines status, type and case/accent-insensitive title search', () => {
    const criteria = { ...defaults, status: 'PUBLISHED', type: 'DATE_POLL', search: ' ATICO ' } as const;
    expect(visibleEvents(events, criteria).map((event) => event.id)).toEqual(['poll']);
    expect(visibleEvents(events, { ...criteria, type: 'FIXED_DATE' })).toEqual([]);
  });

  it('keeps API order by default and sorts locally without modifying the input', () => {
    const ids = (order: EventFilters['order']) => visibleEvents(events, { ...defaults, order }).map(({ id }) => id);
    expect(ids('api')).toEqual(['poll', 'later', 'earlier']);
    expect(ids('title')).toEqual(['poll', 'earlier', 'later']);
    expect(ids('start')).toEqual(['earlier', 'later', 'poll']);
    expect(ids('api')).toEqual(['poll', 'later', 'earlier']);
  });

  it('aggregates the server counters without converting availability to attendance', () => {
    expect(dashboardTotals(events)).toEqual({ published: 1, guests: 14, answered: 6 });
    expect(formatLocalDateTime('2027-10-31T02:30')).toBe('2027-10-31 · 02:30');
  });

  it('sorts by local date, known time and then unknown time without assuming midnight', () => {
    const [poll, later, earlier] = events;
    const partial = { ...later, id: 'date-only', startTime: undefined };
    const midnight = { ...later, id: 'midnight', startTime: '00:00' };
    const ordered = visibleEvents([partial, poll, later, midnight, earlier], { ...defaults, order: 'start' });
    expect(ordered.map(({ id }) => id)).toEqual(['earlier', 'midnight', 'later', 'date-only', 'poll']);
  });
});
