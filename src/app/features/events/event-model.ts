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
  readonly startDate?: string;
  readonly startTime?: string;
  readonly endDate?: string;
  readonly endTime?: string;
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
  readonly timeZone: string;
  readonly responseDeadline?: string | null;
  readonly datePoll?: { readonly candidateDates: readonly CandidateDate[]; readonly pollRevision?: number } | null;
  readonly allowComment?: boolean;
  readonly allowResponseChange?: boolean;
  readonly publicInvitationEnabled?: boolean;
  readonly responseOptions: readonly { readonly id: string; readonly label: string; readonly countsAsAttendance?: boolean }[];
  readonly venue?: {
    readonly placeName: string;
    readonly address: string;
    readonly latitude?: number | null;
    readonly longitude?: number | null;
    readonly placeId?: string | null;
    readonly directions?: string | null;
  } | null;
  readonly onlineAccess?: {
    readonly platform: string;
    readonly url?: string;
    readonly roomId?: string | null;
    readonly password?: string | null;
    readonly instructions?: string | null;
    readonly linkVisibility?: 'ALWAYS' | 'ON_CONFIRMATION' | 'HOURS_BEFORE';
    readonly hoursBefore?: number | null;
  } | null;
  readonly cancellationReason?: string | null;
}
