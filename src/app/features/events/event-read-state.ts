import { catchError, map, of, startWith, type Observable } from 'rxjs';
import { apiStatus } from '../../core/http/api-errors';

export type EventReadState<T> =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly value: T }
  | { readonly kind: 'not-found' }
  | { readonly kind: 'error' };

export function eventReadState<T>(request: Observable<T>, handleNotFound = false): Observable<EventReadState<T>> {
  return request.pipe(
    map((value): EventReadState<T> => ({ kind: 'loaded', value })),
    catchError((error: unknown) => of<EventReadState<T>>({
      kind: handleNotFound && apiStatus(error) === 404 ? 'not-found' : 'error',
    })),
    startWith<EventReadState<T>>({ kind: 'loading' }),
  );
}
