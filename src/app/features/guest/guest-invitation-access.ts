import { Injectable, inject } from '@angular/core';
import { catchError, map, throwError, type Observable } from 'rxjs';
import { apiStatus } from '../../core/http/api-errors';
import { AuthSession } from '../auth/auth-session';
import { ParticipationsApi, type ParticipationDetail } from '../participations/participations-api';
import { GuestApi, readGuest } from './guest-api';
import { type ParticipationReceipt, type PublicInvitation, type ResponseSelection } from './guest-model';

export interface InvitationAccess {
  readonly kind: 'guest' | 'participant';
  readonly id: string;
}

export interface InvitationView {
  readonly invitation: PublicInvitation;
  readonly canDownloadCalendar: boolean;
  readonly hostName?: string | null;
}

@Injectable({ providedIn: 'root' })
export class GuestInvitationAccess {
  private readonly guest = inject(GuestApi);
  private readonly participant = inject(ParticipationsApi);
  private readonly session = inject(AuthSession);

  read(access: InvitationAccess) {
    return readGuest(access.id, () => access.kind === 'guest'
      ? this.guest.invitation(access.id).pipe(map((invitation): InvitationView => ({
        invitation,
        canDownloadCalendar: invitation.eventType === 'FIXED_DATE' &&
          (invitation.status === 'PUBLISHED' || invitation.status === 'FINISHED'),
      })))
      : this.withSession(this.participant.detail(access.id)));
  }

  respond(access: InvitationAccess, selection: ResponseSelection, email?: string): Observable<InvitationView | ParticipationReceipt> {
    if (access.kind === 'participant') return this.withSession<ParticipationDetail>(this.participant.respond(access.id, selection));
    const identity = email ? { email } : {};
    const request = 'pollRevision' in selection
      ? this.guest.availability(access.id, { ...selection, ...identity })
      : this.guest.respond(access.id, { ...selection, ...identity });
    return request.pipe(map((result) => {
      if (!result || typeof result !== 'object') throw new Error('Unexpected invitation response');
      return 'response' in result ? result : {
        invitation: result,
        canDownloadCalendar: result.eventType === 'FIXED_DATE' && (result.status === 'PUBLISHED' || result.status === 'FINISHED'),
      };
    }));
  }

  calendar(access: InvitationAccess) {
    return access.kind === 'guest' ? this.guest.calendar(access.id) : this.withSession(this.participant.calendar(access.id));
  }

  private withSession<T>(request: Observable<T>): Observable<T> {
    return request.pipe(catchError((error: unknown) => {
      if (apiStatus(error) === 401) this.session.expire();
      return throwError(() => error);
    }));
  }
}
