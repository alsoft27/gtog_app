import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { operationalErrorMessage, retryAfterSeconds } from './api-errors';

describe('Operational API errors', () => {
  function failure(status: number, code: string, header?: string) {
    return new HttpErrorResponse({ status, error: { code }, headers: new HttpHeaders(header === undefined ? {} : { 'Retry-After': header }) });
  }

  it.each([undefined, '', '0', '-1', '1.5', 'Infinity', '9007199254740992'])('ignores a missing or invalid delay (%s)', (header) => {
    const error = failure(503, 'OPERATION_DISABLED', header);
    expect(retryAfterSeconds(error)).toBeUndefined();
    expect(operationalErrorMessage(error)).toContain('Vuelve a intentarlo más tarde.');
  });

  it('uses a positive delay for suspension and preserves the other error contracts', () => {
    expect(operationalErrorMessage(failure(503, 'OPERATION_DISABLED', ' 30 '))).toContain('en 30 segundos.');
    expect(operationalErrorMessage(failure(429, 'COMMENT_RATE_LIMIT', '30'))).toBeUndefined();
    expect(operationalErrorMessage(failure(503, 'OTHER_FAILURE', '30'))).toBeUndefined();
    expect(operationalErrorMessage(failure(401, 'OPERATION_RATE_LIMITED', '30'))).toBeUndefined();
  });
});
