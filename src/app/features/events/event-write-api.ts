import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, throwError, type Observable } from 'rxjs';
import { apiStatus } from '../../core/http/api-errors';
import { AuthSession } from '../auth/auth-session';
import { type DraftPayload, type EventUpdateFields, type GuestInput, createBody } from './creation/draft-model';
import { isGuestList, isPublicInvitation, isSavedGuest, toSavedGuest } from './event-invitations';
import { eventsUrl, isEventDetail } from './events-api';

function guestBody({ name, email, phone }: GuestInput) {
  return { name, email: email || null, phone: phone || null };
}

@Injectable({ providedIn: 'root' })
export class EventWriteApi {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSession);

  create(fields: DraftPayload) {
    return this.write('POST', eventsUrl, createBody(fields), 201, isEventDetail);
  }

  update(id: string, fields: EventUpdateFields) {
    return this.write('PUT', this.url(id), fields, 200, isEventDetail);
  }

  replaceVenue(id: string, venue: NonNullable<EventUpdateFields['venue']>) {
    return this.write('PUT', this.url(id, '/venue'), venue, 200, isEventDetail);
  }

  replaceOnlineAccess(id: string, onlineAccess: NonNullable<EventUpdateFields['onlineAccess']>) {
    return this.write('PUT', this.url(id, '/online-access'), onlineAccess, 200, isEventDetail);
  }

  replaceOptions(id: string, responseOptions: DraftPayload['options']) {
    return this.write('PUT', this.url(id, '/response-options'), { responseOptions }, 200, isEventDetail);
  }

  replaceCandidates(id: string, pollRevision: number, candidateDates: DraftPayload['candidates']) {
    return this.write('PUT', this.url(id, '/candidate-dates'), { pollRevision, candidateDates }, 200, isEventDetail);
  }

  addGuests(id: string, guests: readonly GuestInput[]) {
    return this.write('POST', this.url(id, '/guests/batch'), {
      guests: guests.map(guestBody),
    }, 201, isGuestList).pipe(map((saved) => {
      if (saved.length !== guests.length) throw new Error('Respuesta de lote incompleta');
      return saved.map(toSavedGuest);
    }));
  }

  addGuest(id: string, guest: GuestInput) {
    return this.write('POST', this.url(id, '/guests'), guestBody(guest), 201, isSavedGuest);
  }

  updateGuest(id: string, guestId: string, guest: GuestInput) {
    return this.write('PUT', this.guestUrl(id, guestId), guestBody(guest), 200, isSavedGuest);
  }

  deleteEvent(id: string) {
    return this.write('DELETE', this.url(id), null, 204, (body): body is null => body === null);
  }

  deleteGuest(id: string, guestId: string, confirmResponse: boolean) {
    const suffix = confirmResponse ? '?confirmDeleteResponse=true' : '';
    return this.write('DELETE', this.guestUrl(id, guestId) + suffix, null, 204, (body): body is null => body === null);
  }

  changeDeadline(id: string, responseDeadline: string | null) {
    return this.write('PUT', this.url(id, '/response-deadline'), { responseDeadline }, 200, isEventDetail);
  }

  cancel(id: string, reason: string) {
    return this.write('POST', this.url(id, '/cancel'), { reason: reason || null }, 200, isEventDetail);
  }

  setPublicInvitation(id: string, enabled: boolean) {
    return this.write('PUT', this.url(id, '/public-invitation'), { enabled }, 200, isPublicInvitation);
  }

  publish(id: string) {
    return this.write('POST', this.url(id, '/publish'), null, 200, isEventDetail);
  }

  private url(id: string, suffix = '') {
    return eventsUrl + '/' + encodeURIComponent(id) + suffix;
  }

  private guestUrl(id: string, guestId: string) {
    return this.url(id, '/guests/' + encodeURIComponent(guestId));
  }

  private write<T>(
    method: 'POST' | 'PUT' | 'DELETE', url: string, body: unknown, status: number,
    isExpected: (value: unknown) => value is T,
  ) {
    return this.http.request<unknown>(method, url, { body, observe: 'response' }).pipe(
      map((response) => {
        if (response.status !== status || !isExpected(response.body)) throw new Error('Respuesta de escritura inesperada');
        return response.body;
      }),
      this.handleUnauthorized(),
    );
  }

  private handleUnauthorized() {
    return <T>(request: Observable<T>) => request.pipe(catchError((failure: unknown) => {
      if (apiStatus(failure) === 401) this.session.expire();
      return throwError(() => failure);
    }));
  }
}
