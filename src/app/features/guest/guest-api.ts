import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, of, type Observable } from 'rxjs';
import { apiStatus } from '../../core/http/api-errors';
import { isParticipationAnswer, type PublicInvitation, type PublicJoinPreview, type PublicJoinRequest, type ParticipationReceipt, type FixedSelection, type PollSelection } from './guest-model';

const root = '/api/invitations/';
export const guestReadOptions = { cache: 'no-store', referrerPolicy: 'no-referrer', withCredentials: true } as const;
const read = guestReadOptions;

export type GuestRead<T> = { readonly kind: 'ready'; readonly value: T } | { readonly kind: 'unavailable' | 'error' };

export function readGuest<T>(token: string, request: () => Observable<T>): Observable<GuestRead<T>> {
  if (!token || /[^\w-]/.test(token)) return of({ kind: 'unavailable' });
  return request().pipe(
    map((value) => value == null ? { kind: 'error' } as const : { kind: 'ready', value } as const),
    catchError((error: unknown) => of({ kind: apiStatus(error) === 404 ? 'unavailable' : 'error' } as const)),
  );
}

@Injectable({ providedIn: 'root' })
export class GuestApi {
  private readonly http = inject(HttpClient);

  invitation(token: string) {
    return this.http.get<PublicInvitation>(root + encodeURIComponent(token), read);
  }

  preview(token: string) {
    return this.http.get<PublicJoinPreview>(root + 'join/' + encodeURIComponent(token), read);
  }

  join(token: string, body: PublicJoinRequest) {
    return this.http.post<ParticipationReceipt>(root + 'join/' + encodeURIComponent(token), body, {
      ...read, observe: 'response',
    }).pipe(map(({ status, body }) => {
      if ((status !== 200 && status !== 201) || !body || !isParticipationAnswer(body.response)) throw new Error('Unexpected public response');
      return { status, receipt: body };
    }));
  }

  respond(token: string, body: FixedSelection & { readonly email?: string }) {
    return this.http.put<PublicInvitation | ParticipationReceipt>(root + encodeURIComponent(token) + '/response', body, read);
  }

  availability(token: string, body: PollSelection & { readonly email?: string }) {
    return this.http.put<PublicInvitation | ParticipationReceipt>(root + encodeURIComponent(token) + '/availability', body, read);
  }

  calendar(token: string) {
    return this.http.get(root + encodeURIComponent(token) + '/calendar', {
      ...read, responseType: 'blob', headers: { Accept: 'text/calendar, application/problem+json' },
    });
  }
}
