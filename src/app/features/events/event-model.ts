export const eventStatuses = {
  DRAFT: 'Borrador',
  PUBLISHED: 'Publicado',
  CANCELLED: 'Cancelado',
  FINISHED: 'Finalizado',
} as const;

export const eventTypes = {
  FIXED_DATE: 'Fecha definida',
  DATE_POLL: 'Fecha por definir',
} as const;

export const modalities = {
  IN_PERSON: 'Presencial',
  ONLINE: 'En línea',
} as const;

export type EventStatus = keyof typeof eventStatuses;
export type EventType = keyof typeof eventTypes;
export type Modality = keyof typeof modalities;

export interface EventHeader {
  readonly id: string;
  readonly title: string;
  readonly status: EventStatus;
  readonly eventType: EventType;
  readonly startsAt?: string | null;
  readonly modality: Modality;
}

export interface EventSummaryResponse extends EventHeader {
  readonly totalGuests: number;
  readonly answered: number;
  readonly pending: number;
  readonly attending: number;
}

interface CandidateDate {
  readonly id: string;
  readonly date: string;
  readonly startTime: string | null;
}

export interface EventResponse extends EventHeader {
  readonly description?: string | null;
  readonly endsAt?: string | null;
  readonly timeZone: string;
  readonly responseDeadline?: string | null;
  readonly datePoll?: { readonly candidateDates: readonly CandidateDate[] } | null;
  readonly responseOptions: readonly { readonly id: string; readonly label: string }[];
  readonly venue?: { readonly placeName: string; readonly address: string; readonly directions?: string | null } | null;
  readonly onlineAccess?: { readonly platform: string } | null;
  readonly cancellationReason?: string | null;
}
