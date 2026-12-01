import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, of, type Observable } from 'rxjs';
import { apiStatus } from '../../core/http/api-errors';
import { safeInvitationPath } from '../events/event-invitations';
import { type PublicInvitation, type PublicJoinPreview } from './guest-model';

const root = '/api/invitations/';
const read = { cache: 'no-store', referrerPolicy: 'no-referrer' } as const;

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
    return this.http.get<PublicJoinPreview>(root + 'join/' + encodeURIComponent(token), { ...read, withCredentials: true });
  }

  join(token: string, body: { name: string; email: string | null; phone: string | null }) {
    return this.http.post<{ invitationPath: string }>(root + 'join/' + encodeURIComponent(token), body, {
      ...read, withCredentials: true, observe: 'response',
    }).pipe(map(({ status, body }) => status === 201 ? safeInvitationPath(body?.invitationPath) : null));
  }

  respond(token: string, body: { responseOptionIds: string[]; scheduleVersion: number; comment?: string; email?: string }) {
    return this.http.put<PublicInvitation>(root + encodeURIComponent(token) + '/response', body, read);
  }

  availability(token: string, body: { pollRevision: number; candidateDateIds: readonly string[] }) {
    return this.http.put<PublicInvitation>(root + encodeURIComponent(token) + '/availability', body, read);
  }

  calendar(token: string) {
    return this.http.get(root + encodeURIComponent(token) + '/calendar', {
      ...read, responseType: 'blob', headers: { Accept: 'text/calendar, application/problem+json' },
    });
  }
}
