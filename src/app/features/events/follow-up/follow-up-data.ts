import { count, managementData, record } from '../event-dashboard-data';
import { deliveryChannels, invitationStatuses, safeInvitationPath, type DeliveryChannel, type InvitationStatus } from '../event-invitations';
import { calendarParts } from '../event-list';

function unexpected(): never {
  throw new Error('Respuesta de seguimiento inesperada');
}

export function instant(value: unknown): string | null {
  return typeof value === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value))
    ? value : null;
}

export function invitationDates(value: unknown): Map<string, string | null> {
  if (!Array.isArray(value)) unexpected();
  return new Map(value.map((row: unknown) => {
    const { id, sentAt } = record(row);
    const sent = instant(sentAt);
    if (typeof id !== 'string' || (sentAt != null && sent === null)) unexpected();
    return [id, sent];
  }));
}

function guestIds(value: unknown): Set<string> {
  if (!Array.isArray(value)) unexpected();
  return new Set(value.map((row: unknown) => {
    const { id } = record(row);
    if (typeof id !== 'string') unexpected();
    return id;
  }));
}

function parseAvailability(value: unknown) {
  const { pollRevision, byCandidate, pendingGuests, unavailableGuests } = record(value);
  if (!count(pollRevision) || !Array.isArray(byCandidate)) unexpected();
  return {
    pollRevision, pending: guestIds(pendingGuests), unavailable: guestIds(unavailableGuests),
    candidates: byCandidate.map((row: unknown) => {
      const { candidateDateId, date, startTime, count: total, guests } = record(row);
      if (typeof candidateDateId !== 'string' || typeof date !== 'string' ||
          !/^\d{4}-(?:0[1-9]|1[0-2])-\d{2}$/.test(date) || !count(total) ||
          (startTime != null && typeof startTime !== 'string')) unexpected();
      return { id: candidateDateId, date, startTime: startTime ?? null, count: total, guests: guestIds(guests) };
    }),
  };
}

function parseSelections(value: unknown) {
  if (!Array.isArray(value) || !value.length) unexpected();
  const ids = new Set<string>();
  return value.map((row: unknown) => {
    const { optionId, label, known } = record(row);
    if (typeof optionId !== 'string' || ids.has(optionId) ||
      (typeof label !== 'string' && label !== null) || typeof known !== 'boolean') unexpected();
    ids.add(optionId);
    return { optionId, label, known };
  });
}

export function followUpData(value: unknown) {
  const management = managementData(value);
  const { guests, byOption, totals: rawTotals, availability } = record(value);
  const { guests: total, answered, pending, attending, totalSelections } = record(rawTotals);
  if (!count(total) || !count(answered) || !count(pending) || answered + pending !== total) unexpected();
  const totals = { guests: total, answered, pending };
  const poll = availability == null ? null : parseAvailability(availability);
  let fixed: { attending: number; totalSelections: number } | null = null;
  if (!poll) {
    if (!count(attending) || !count(totalSelections)) unexpected();
    fixed = { attending, totalSelections };
  }
  const rows = (guests as unknown[]).map((raw, index) => {
    const row = record(raw);
    const status = row['invitationStatus'];
    const channel = row['deliveryChannel'];
    if (typeof status !== 'string' || !Object.hasOwn(invitationStatuses, status) ||
        (channel != null && (typeof channel !== 'string' || !Object.hasOwn(deliveryChannels, channel)))) unexpected();
    const answer = record(row['response']);
    return {
      ...management.guests[index],
      status: status as InvitationStatus,
      channel: (channel ?? null) as DeliveryChannel | null,
      path: safeInvitationPath(row['invitationPath']),
      selectedOptions: !poll && management.guests[index].answered ? parseSelections(answer['selectedOptions']) : [],
      answeredAt: instant(answer['answeredAt']),
    };
  });
  const options = (byOption as unknown[]).map((row) => {
    const { optionId, label, count: total, countsAsAttendance, percentage } = record(row);
    if (typeof optionId !== 'string' || typeof label !== 'string' || !count(total) ||
        typeof countsAsAttendance !== 'boolean' || typeof percentage !== 'number' ||
        !Number.isFinite(percentage) || percentage < 0 || percentage > 100) unexpected();
    return { id: optionId, label, count: total, countsAsAttendance, percentage };
  });
  return {
    ...management, options, totals, guests: rows, availability: poll, fixed,
  };
}

export type FollowUpData = ReturnType<typeof followUpData>;
export type FollowUpGuest = FollowUpData['guests'][number];
export type Channel = 'email' | 'whatsapp';

export function canSelect(channel: Channel, guest: FollowUpGuest): boolean {
  return channelRestriction(channel, guest) === null;
}

export function channelRestriction(channel: Channel, guest: FollowUpGuest): string | null {
  if (channel === 'email' && guest.source === 'PUBLIC_LINK') return 'Inscripción pública';
  if (guest.answered) return 'Ya ha respondido';
  if (channel === 'email') return guest.email ? null : 'Sin correo';
  if (!guest.phoneE164) return 'Sin teléfono';
  return /^\+[1-9]\d{1,14}$/.test(guest.phoneE164) ? null : 'Teléfono no válido';
}

export function hasRecordedInvitation(guest: FollowUpGuest, dates: ReadonlyMap<string, string | null> | null): boolean | null {
  if (guest.status === 'SENT' || dates?.get(guest.id)) return true;
  if (guest.status === 'OPENED' && !dates?.has(guest.id)) return null;
  return false;
}

export function dateLabel(date: string, time?: string | null): string {
  const { weekday, day, month, year } = calendarParts(date);
  const label = weekday + ', ' + day + ' de ' + month + ' de ' + year;
  return time ? label + ' · ' + time : label;
}

export function comparison(data: FollowUpData) {
  const { availability, totals, options } = data;
  const base = totals.guests;
  const candidates = availability?.candidates ?? [];
  const highest = Math.max(0, ...candidates.map(({ count }) => count));
  const tie = highest > 0 && candidates.filter(({ count }) => count === highest).length > 1;
  const percent = (value: number) => totals.answered > 0 && base > 0 && value <= base ? Math.round(value * 100 / base) : null;

  return availability
    ? candidates.map((row) => ({
      id: row.id, label: dateLabel(row.date, row.startTime), count: row.count, percent: percent(row.count),
      highlight: highest > 0 && row.count === highest ? (tie ? 'Mayor disponibilidad · empate' : 'Mayor disponibilidad') : '',
    }))
    : options.map((row) => ({
      id: row.id, label: row.label, count: row.count, percent: totals.answered > 0 ? row.percentage : null,
      highlight: row.countsAsAttendance ? 'Cuenta como asistencia' : '',
    }));
}
