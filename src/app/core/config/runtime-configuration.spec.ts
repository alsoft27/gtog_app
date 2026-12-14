import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startWithRuntimeConfiguration } from './runtime-configuration';

describe('runtime configuration before Angular bootstrap', () => {
  const request = vi.fn<typeof fetch>();
  const start = vi.fn(async () => undefined);
  const showError = vi.fn();

  beforeEach(() => {
    request.mockReset();
    start.mockClear();
    showError.mockClear();
    vi.stubGlobal('fetch', request);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('waits for the local JSON response before bootstrapping with the public token', async () => {
    let respond!: (response: Response) => void;
    request.mockReturnValueOnce(new Promise((resolve) => { respond = resolve; }));
    const startup = startWithRuntimeConfiguration(true, start, showError);

    expect(start).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledExactlyOnceWith('/config/mapbox.json', {
      signal: expect.any(AbortSignal), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    });

    respond(Response.json({ schemaVersion: 1, publicToken: '  pk.example-for-tests  ' }));
    await startup;
    expect(start).toHaveBeenCalledExactlyOnceWith({ mapboxPublicToken: 'pk.example-for-tests' });
    expect(showError).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, null, '', true, 'sk.example-for-tests'])('accepts version 1 without a usable Mapbox token (%s)', async (publicToken) => {
    request.mockResolvedValueOnce(Response.json({ schemaVersion: 1, publicToken }));
    await startWithRuntimeConfiguration(true, start, showError);
    expect(start).toHaveBeenCalledExactlyOnceWith({ mapboxPublicToken: null });
    expect(showError).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['missing file', () => new Response(null, { status: 404 })],
    ['unavailable server', () => new Response(null, { status: 503 })],
    ['SPA fallback', () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } })],
    ['invalid JSON', () => new Response('{', { headers: { 'Content-Type': 'application/json' } })],
    ['missing version', () => Response.json({ publicToken: 'pk.example-for-tests' })],
    ['unsupported version', () => Response.json({ schemaVersion: 2 })],
    ['string version', () => Response.json({ schemaVersion: '1' })],
    ['JSON array', () => Response.json([{ schemaVersion: 1 }])],
    ['partial response', () => new Response('{"schemaVersion":1}', {
      status: 206, headers: { 'Content-Type': 'application/json' },
    })],
  ] as const)('shows a controlled error without invoking Angular for %s', async (_label, response) => {
    request.mockResolvedValueOnce(response());
    await startWithRuntimeConfiguration(true, start, showError);
    expect(start).not.toHaveBeenCalled();
    expect(showError).toHaveBeenCalledExactlyOnceWith();
  });

  it('bounds the same-origin request and handles a timeout without bootstrapping', async () => {
    const signal = AbortSignal.abort(new DOMException('Timed out', 'TimeoutError'));
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(signal);
    request.mockRejectedValueOnce(signal.reason);
    await startWithRuntimeConfiguration(true, start, showError);
    expect(timeout).toHaveBeenCalledExactlyOnceWith(5_000);
    expect(start).not.toHaveBeenCalled();
    expect(showError).toHaveBeenCalledExactlyOnceWith();
  });

  it('keeps local bootstrap independent of the optional map file', async () => {
    await startWithRuntimeConfiguration(false, start, showError);
    expect(request).not.toHaveBeenCalled();
    expect(start).toHaveBeenCalledExactlyOnceWith(null);
    expect(showError).not.toHaveBeenCalled();
  });
});
