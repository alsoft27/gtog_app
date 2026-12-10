import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { guestReadOptions } from '../guest/guest-api';
import { type PublicInvitation, type ResponsePlanning, type ResponseSelection } from '../guest/guest-model';

export const participationsPath = '/api/participations';

export interface ParticipationSummary extends Pick<ResponsePlanning, 'title' | 'status' | 'eventType' |
  'modality' | 'timeZone' | 'startDate' | 'startTime' | 'endDate' | 'endTime' | 'startsAtInstant' |
  'endsAtInstant' | 'datePoll' | 'responseOptions' | 'scheduleVersion'>,
  Pick<PublicInvitation, 'responseDeadline' | 'myResponse' | 'myAvailability' | 'canRespond' | 'canChangeResponse'> {
  readonly eventId: string;
  readonly hostName: string | null;
  readonly responseStatus: 'PENDING' | 'ANSWERED';
}

export interface ParticipationDetail {
  readonly eventId: string;
  readonly hostName: string | null;
  readonly invitation: PublicInvitation;
  readonly canDownloadCalendar: boolean;
}

@Injectable({ providedIn: 'root' })
export class ParticipationsApi {
  private readonly http = inject(HttpClient);

  list() {
    return this.http.get<readonly ParticipationSummary[]>(participationsPath, guestReadOptions);
  }

  detail(eventId: string) {
    return this.http.get<ParticipationDetail>(this.url(eventId), guestReadOptions);
  }

  respond(eventId: string, selection: ResponseSelection) {
    return this.http.put<ParticipationDetail>(this.url(eventId) + '/response', selection, guestReadOptions);
  }

  calendar(eventId: string) {
    return this.http.get(this.url(eventId) + '/calendar', {
      ...guestReadOptions, responseType: 'blob', headers: { Accept: 'text/calendar, application/problem+json' },
    });
  }

  private url(eventId: string): string {
    return participationsPath + '/' + encodeURIComponent(eventId);
  }
}
