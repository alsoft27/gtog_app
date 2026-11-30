import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, throwError, type Observable } from 'rxjs';
import { apiStatus } from '../../../core/http/api-errors';
import { AuthSession } from '../../auth/auth-session';
import { isGuestList, isPublicInvitation, toSavedGuest } from '../event-invitations';
import { eventsUrl, isEventDetail } from '../events-api';
import { type DraftPayload, type GuestInput, createBody } from './draft-model';

@Injectable({ providedIn: 'root' })
export class DraftApi {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSession);

  create(fields: DraftPayload) {
    return this.write('POST', eventsUrl, createBody(fields), 201, isEventDetail);
  }

  update(id: string, fields: DraftPayload['fields']) {
    return this.write('PUT', this.url(id), fields, 200, isEventDetail);
  }

  replaceOptions(id: string, responseOptions: DraftPayload['options']) {
    return this.write('PUT', this.url(id, '/response-options'), { responseOptions }, 200, isEventDetail);
  }

  replaceCandidates(id: string, pollRevision: number, candidateDates: DraftPayload['candidates']) {
    return this.write('PUT', this.url(id, '/candidate-dates'), { pollRevision, candidateDates }, 200, isEventDetail);
  }

  addGuests(id: string, guests: readonly GuestInput[]) {
    return this.write('POST', this.url(id, '/guests/batch'), {
      guests: guests.map(({ name, email, phone }) => ({ name, email: email || null, phone: phone || null })),
    }, 201, isGuestList).pipe(map((saved) => {
      if (saved.length !== guests.length) throw new Error('Respuesta de lote incompleta');
      return saved.map(toSavedGuest);
    }));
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

  private write<T>(
    method: 'POST' | 'PUT', url: string, body: unknown, status: number, isExpected: (value: unknown) => value is T,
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
