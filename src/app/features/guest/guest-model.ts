import { calendarParts, formatLocalDateTime } from '../events/event-list';
import { type EventStatus, type EventType, type Modality } from '../events/event-model';

export interface Candidate {
  readonly id: string;
  readonly date: string;
  readonly startTime: string | null;
}

export interface GuestVenue {
  readonly placeName: string;
  readonly address: string;
  readonly directions?: string | null;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
}

export interface PublicEvent {
  readonly title: string;
  readonly description?: string;
  readonly status: EventStatus;
  readonly eventType: EventType;
  readonly modality: Modality;
  readonly timeZone: string;
  readonly startDate?: string;
  readonly startTime?: string;
  readonly endDate?: string;
  readonly endTime?: string;
  readonly startsAt?: string;
  readonly endsAt?: string;
  readonly startsAtInstant?: string;
  readonly endsAtInstant?: string;
  readonly venue?: GuestVenue;
  readonly onlineAccessInfo?: { readonly platform: string };
  readonly datePoll?: { readonly pollRevision: number; readonly candidateDates: readonly Candidate[] };
}

export interface PublicJoinPreview extends PublicEvent {
  readonly canJoin: boolean;
  readonly alreadyJoined: boolean;
  readonly invitationPath?: string;
}

export interface PublicInvitation extends PublicEvent {
  readonly guest: { readonly name: string };
  readonly canRespond: boolean;
  readonly canChangeResponse: boolean;
  readonly responseOptions: readonly { readonly id: string; readonly label: string }[];
  readonly allowComment: boolean;
  readonly responseDeadline?: string;
  readonly cancellationReason?: string;
  readonly onlineAccessInfo?: { readonly platform: string; readonly linkVisibility: 'ALWAYS' | 'HOURS_BEFORE' | 'ON_CONFIRMATION'; readonly hoursBefore?: number };
  readonly onlineAccess?: { readonly url?: string; readonly roomId?: string; readonly password?: string; readonly instructions?: string };
  readonly myResponse?: { readonly responseOptionIds: string[]; readonly comment?: string; readonly answeredAt: string };
  readonly scheduleVersion?: number;
  readonly myAvailability?: { readonly pollRevision: number; readonly candidateDateIds: readonly string[]; readonly answeredAt: string };
  readonly pollResults?: { readonly pollRevision: number; readonly votes: readonly PollVote[] };
}

export interface PollVote {
  readonly name: string;
  readonly answered: boolean;
  readonly candidateDateIds: readonly string[];
}

export function civilLabel(date: string, time?: string | null): string {
  const { weekday, day, month, year } = calendarParts(date);
  const label = `${weekday}, ${day} de ${month} de ${year}`;
  return time ? `${label} · ${time}` : label;
}

export function guestDate(date?: string, time?: string, instant?: string, legacy?: string): string | null {
  const civil = date || legacy?.split('T')[0];
  const clock = date ? time : time || legacy?.split('T')[1];
  if (!civil) return null;
  if (clock && instant && /^\d{4}-\d{2}-\d{2}T.*Z$/.test(instant) && Number.isFinite(Date.parse(instant))) {
    const local = new Intl.DateTimeFormat('es', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(instant));
    return local + ' (hora local)';
  }
  return civilLabel(civil, clock);
}

export const deadlineLabel = formatLocalDateTime;

export function safeMeetingUrl(value?: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
