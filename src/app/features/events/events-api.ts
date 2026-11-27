import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, throwError } from 'rxjs';
import { apiStatus } from '../../core/http/api-errors';
import { AuthSession } from '../auth/auth-session';
import { eventStatuses, eventTypes, modalities, type EventHeader, type EventResponse, type EventSummaryResponse } from './event-model';

const eventsUrl = '/api/events';

@Injectable({ providedIn: 'root' })
export class EventsApi {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSession);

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
    member(modalities, value['modality']) && optionalText(value['startsAt']);
}

function optionalText(value: unknown): boolean {
  return value == null || typeof value === 'string';
}

function isEventSummary(value: unknown): value is EventSummaryResponse {
  return hasEventHeader(value) && ['totalGuests', 'answered', 'pending', 'attending'].every((key) => {
    const count = value[key];
    return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0;
  });
}

function isEventDetail(value: unknown): value is EventResponse {
  if (!hasEventHeader(value) || typeof value['timeZone'] !== 'string') return false;
  if (!['description', 'endsAt', 'responseDeadline', 'cancellationReason'].every((key) => optionalText(value[key]))) {
    return false;
  }
  const options = value['responseOptions'];
  if (!Array.isArray(options) || !options.every((option: unknown) =>
    isRecord(option) && typeof option['id'] === 'string' && typeof option['label'] === 'string',
  )) return false;

  const venue = value['venue'];
  if (venue != null && !(isRecord(venue) && typeof venue['placeName'] === 'string' &&
      typeof venue['address'] === 'string' && optionalText(venue['directions']))) return false;

  const online = value['onlineAccess'];
  if (online != null && !(isRecord(online) && typeof online['platform'] === 'string')) return false;

  const poll = value['datePoll'];
  if (poll == null) return value.eventType === 'FIXED_DATE';
  return value.eventType === 'DATE_POLL' && isRecord(poll) && Array.isArray(poll['candidateDates']) &&
    poll['candidateDates'].every((candidate: unknown) => isRecord(candidate) &&
      typeof candidate['id'] === 'string' && typeof candidate['date'] === 'string' &&
      (candidate['startTime'] === null || typeof candidate['startTime'] === 'string'));
}
