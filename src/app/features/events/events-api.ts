import { HttpClient } from '@angular/common/http';
import { DOCUMENT, Injectable, inject } from '@angular/core';
import { catchError, map, throwError } from 'rxjs';
import { apiStatus } from '../../core/http/api-errors';
import { AuthSession } from '../auth/auth-session';
import { isGuestList, isPublicInvitation, toSavedGuest } from './event-invitations';
import { eventStatuses, eventTypes, modalities, type EventHeader, type EventResponse, type EventSummaryResponse } from './event-model';
import { managementData, recordedEmailInvitations } from './event-dashboard-data';
import { followUpData, invitationDates } from './follow-up/follow-up-data';

export const eventsUrl = '/api/events';

@Injectable({ providedIn: 'root' })
export class EventsApi {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSession);
  private readonly document = inject(DOCUMENT);

  list() {
    return this.read(eventsUrl).pipe(map((body) => {
      if (!Array.isArray(body) || !body.every(isEventSummary)) throw unexpectedResponse();
      return body;
    }));
  }

  detail(id: string) {
    return this.read(eventsUrl + '/' + encodeURIComponent(id)).pipe(map((body) => {
      if (!isEventDetail(body) || body.id !== id) throw unexpectedResponse();
      return body;
    }));
  }

  publicInvitationLimit(id: string) {
    return this.read(eventsUrl + '/' + encodeURIComponent(id) + '/dashboard').pipe(map((body) => {
      const invitation = isRecord(body) ? body['publicInvitation'] : null;
      const limit = isRecord(invitation) ? invitation['limit'] : null;
      if (typeof limit !== 'number' || !Number.isSafeInteger(limit) || limit < 0) throw unexpectedResponse();
      return limit;
    }));
  }

  management(id: string) {
    return this.read(eventsUrl + '/' + encodeURIComponent(id) + '/dashboard').pipe(map(managementData));
  }

  followUp(id: string) {
    return this.read(eventsUrl + '/' + encodeURIComponent(id) + '/dashboard').pipe(map(followUpData));
  }

  recordedEmailInvitations(id: string) {
    return this.read(eventsUrl + '/' + encodeURIComponent(id) + '/dashboard').pipe(map(recordedEmailInvitations));
  }

  invitationDates(id: string) {
    return this.read(eventsUrl + '/' + encodeURIComponent(id) + '/guests').pipe(map(invitationDates));
  }

  guests(id: string) {
    return this.read(eventsUrl + '/' + encodeURIComponent(id) + '/guests').pipe(map((body) => {
      if (!isGuestList(body)) throw unexpectedResponse();
      return body.map(toSavedGuest);
    }));
  }

  publicInvitationUrl(id: string) {
    return this.read(eventsUrl + '/' + encodeURIComponent(id) + '/public-invitation').pipe(map((body) => {
      if (!isPublicInvitation(body)) throw unexpectedResponse();
      const origin = this.document.defaultView?.location.origin;
      return body.enabled && body.path && origin ? new URL(body.path, origin).href : null;
    }));
  }

  private read(url: string) {
    return this.http.get<unknown>(url, { observe: 'response', cache: 'no-store' }).pipe(
      map(({ status, body }) => {
        if (status !== 200) throw unexpectedResponse();
        return body;
      }),
      catchError((error: unknown) => {
        if (apiStatus(error) === 401) this.session.expire();
        return throwError(() => error);
      }),
    );
  }
}

function unexpectedResponse() {
  return new Error('Respuesta de eventos inesperada');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function member(values: object, key: unknown): boolean {
  return typeof key === 'string' && Object.hasOwn(values, key);
}

function hasEventHeader(value: unknown): value is EventHeader & Record<string, unknown> {
  if (!isRecord(value)) return false;
  return typeof value['id'] === 'string' && typeof value['title'] === 'string' &&
    member(eventStatuses, value['status']) && member(eventTypes, value['eventType']) &&
    member(modalities, value['modality']) && hasEventDates(value);
}

function hasEventDates({ eventType, startDate, startTime, endDate, endTime }: Record<string, unknown>): boolean {
  if (eventType === 'DATE_POLL') {
    return [startDate, startTime, endDate, endTime].every((field) => field === undefined);
  }
  const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const isTime = (v: unknown) => typeof v === 'string' && /^\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?$/.test(v);
  return isDate(startDate) && (startTime === undefined || isTime(startTime)) &&
    (endDate === undefined || isDate(endDate)) && (endTime === undefined || (isDate(endDate) && isTime(endTime)));
}

function optionalText(value: unknown): boolean {
  return value == null || typeof value === 'string';
}

function optionalNumber(value: unknown): boolean {
  return value == null || (typeof value === 'number' && Number.isFinite(value));
}

function optionalBoolean(value: unknown): boolean {
  return value === undefined || typeof value === 'boolean';
}

function isEventSummary(value: unknown): value is EventSummaryResponse {
  return hasEventHeader(value) && ['totalGuests', 'answered', 'pending', 'attending'].every((key) => {
    const count = value[key];
    return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0;
  });
}

export function isEventDetail(value: unknown): value is EventResponse {
  if (!hasEventHeader(value) || typeof value['timeZone'] !== 'string') return false;
  if (!['description', 'responseDeadline', 'cancellationReason'].every((key) => optionalText(value[key]))) {
    return false;
  }
  if (!['allowResponseChange', 'publicInvitationEnabled'].every((key) => optionalBoolean(value[key]))) {
    return false;
  }
  const options = value['responseOptions'];
  if (!Array.isArray(options) || !options.every((option: unknown) =>
    isRecord(option) && typeof option['id'] === 'string' && typeof option['label'] === 'string' &&
    optionalBoolean(option['countsAsAttendance']),
  )) return false;

  const venue = value['venue'];
  if (venue != null && !(isRecord(venue) && typeof venue['placeName'] === 'string' &&
      typeof venue['address'] === 'string' && ['directions', 'placeId'].every((key) => optionalText(venue[key])) &&
      optionalNumber(venue['latitude']) && optionalNumber(venue['longitude']))) return false;

  const online = value['onlineAccess'];
  if (online != null && !(isRecord(online) && typeof online['platform'] === 'string' &&
      ['url', 'roomId', 'password', 'instructions'].every((key) => optionalText(online[key])) &&
      optionalNumber(online['hoursBefore']) && (online['linkVisibility'] === undefined ||
        ['ALWAYS', 'ON_CONFIRMATION', 'HOURS_BEFORE'].some((mode) => mode === online['linkVisibility'])))) return false;

  const poll = value['datePoll'];
  if (poll == null) return value.eventType === 'FIXED_DATE';
  return value.eventType === 'DATE_POLL' && isRecord(poll) && Array.isArray(poll['candidateDates']) &&
    poll['candidateDates'].every((candidate: unknown) => isRecord(candidate) &&
      typeof candidate['id'] === 'string' && typeof candidate['date'] === 'string' &&
      (candidate['startTime'] === null || typeof candidate['startTime'] === 'string'));
}
