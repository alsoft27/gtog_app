import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthLink } from './auth-link';

describe('AuthLink', () => {
  const initialUrl = location.href;
  const initialState = history.state;

  afterEach(() => history.replaceState(initialState, '', initialUrl));

  it.each(['/verify-email', '/reset-password'] as const)(
    'cleans the fragment and hands the token to its own page once (%s)',
    (path) => {
      history.replaceState({ previous: true }, '', path + '#token=prueba%2Bcodificada');
      const link = TestBed.inject(AuthLink);
      expect(location.pathname).toBe(path);
      expect(location.hash).toBe('');
      expect(history.state).toEqual({ previous: true });
      expect(link.take(path)).toBe('prueba+codificada');
      expect(link.take(path)).toBeNull();
    },
  );

  it('discards duplicate fragment tokens and ignores a query-string token', () => {
    history.replaceState(null, '', '/verify-email?token=consulta#token=uno&token=dos');
    const link = TestBed.inject(AuthLink);
    expect(location.hash).toBe('');
    expect(link.take('/verify-email')).toBeNull();
  });
});
