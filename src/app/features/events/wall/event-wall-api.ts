import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { participationsPath } from '../../participations/participations-api';
import { type EventCommentData, type EventCommentPage, type WallAccess } from './event-wall-model';

@Injectable({ providedIn: 'root' })
export class EventWallApi {
  private readonly http = inject(HttpClient);

  list(access: WallAccess, cursor: string | null) {
    const params = cursor === null ? new HttpParams() : new HttpParams().set('cursor', cursor);
    return this.http.get<unknown>(this.url(access), { ...this.options(), params }).pipe(
      map(({ body, status }) => {
        if (status !== 200 || !isCommentPage(body)) throw new Error('Unexpected wall page');
        return body;
      }),
    );
  }

  post(access: WallAccess, text: string, key: string) {
    return this.http.post<unknown>(this.url(access), { text }, {
      ...this.options(), headers: { 'Idempotency-Key': key },
    }).pipe(map(({ body, status }) => {
      if ((status !== 200 && status !== 201) || !isComment(body)) throw new Error('Unexpected comment publication');
      return body;
    }));
  }

  delete(access: WallAccess, commentId: string) {
    return this.http.delete<void>(this.url(access) + '/' + encodeURIComponent(commentId), this.options()).pipe(
      map(({ status }) => {
        if (status !== 204) throw new Error('Unexpected comment deletion response');
      }),
    );
  }

  private url(access: WallAccess): string {
    const base = access.kind === 'participant' ? participationsPath
      : access.kind === 'host' ? '/api/events' : '/api/invitations';
    return base + '/' + encodeURIComponent(access.id) + '/comments';
  }

  private options() {
    return {
      cache: 'no-store', referrerPolicy: 'no-referrer', observe: 'response',
      withCredentials: true,
    } as const;
  }
}

function isCommentPage(value: unknown): value is EventCommentPage {
  return isObject(value) && Array.isArray(value['items']) && value['items'].every(isComment)
    && (value['nextCursor'] === null || typeof value['nextCursor'] === 'string') && typeof value['canPost'] === 'boolean';
}

function isComment(value: unknown): value is EventCommentData {
  return isObject(value) && typeof value['id'] === 'string' && (value['authorType'] === 'HOST' || value['authorType'] === 'GUEST')
    && typeof value['authorName'] === 'string' && typeof value['text'] === 'string' && typeof value['canDelete'] === 'boolean'
    && typeof value['createdAt'] === 'string' && Number.isFinite(Date.parse(value['createdAt']));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
