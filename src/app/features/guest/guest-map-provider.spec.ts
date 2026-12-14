import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runtimeConfiguration } from '../../core/config/runtime-configuration';
import { GuestMapProvider, coordinates } from './guest-map-provider';
import { guestDate } from './guest-model';

const venue = { placeName: 'Biblioteca', address: 'Calle Mayor 10, 28013 Madrid', directions: 'Puerta lateral' };
const point = { latitude: 40.41, longitude: -3.70 };
const poi = {
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [-0.48, 38.34] },
  properties: { feature_type: 'poi', name: 'Puerto de Alicante' },
};

describe('Mapbox guest map', () => {
  const request = vi.fn<typeof fetch>();
  const signal = new AbortController().signal;
  const config = () => Response.json({ publicToken: 'pk.example-for-tests' });
  const image = () => new Response(new Uint8Array([1, 2]), { headers: { 'Content-Type': 'image/png' } });

  beforeEach(() => {
    request.mockReset().mockRejectedValue(new Error('Unexpected request'));
    vi.stubGlobal('fetch', request);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads deployment config locally and uses stored server coordinates without geocoding', async () => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(image());
    const result = await TestBed.inject(GuestMapProvider).load({ ...venue, ...point }, signal);
    expect(result.kind).toBe('found');
    if (result.kind !== 'found') throw new Error('Expected map');
    expect(result.precision).toBe('reliable');
    expect(result.image?.type).toBe('image/png');
    expect(new URL(result.directions!).searchParams.get('destination')).toBe('40.41,-3.7');
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenNthCalledWith(1, '/config/mapbox.json', {
      signal, referrerPolicy: 'no-referrer', cache: 'no-store', credentials: 'omit', redirect: 'error',
    });
    const [url, options] = request.mock.calls[1];
    const mapUrl = new URL(String(url));
    expect(mapUrl.pathname).toContain('/static/pin-l+6554e8(-3.7,40.41)/-3.7,40.41,16/640x340');
    expect(mapUrl.searchParams.get('attribution')).toBe('true');
    expect(String(url)).not.toContain('Biblioteca');
    expect(options).toEqual({ signal, referrerPolicy: 'strict-origin', cache: 'no-store', credentials: 'omit' });
    expect(coordinates(0, 0)).toEqual({ latitude: 0, longitude: 0 });
    expect(coordinates(40, null)).toBeNull();
    expect(coordinates(85.0511, 180)).toEqual({ latitude: 85.0511, longitude: 180 });
    expect(coordinates(86, 20)).toBeNull();
  });

  function searchUrls() {
    return request.mock.calls.flatMap(([value]) => value instanceof URL && value.pathname === '/search/searchbox/v1/forward' ? [value] : []);
  }

  it('searches with name and address and uses the first valid POI in provider order', async () => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(Response.json({
      type: 'FeatureCollection',
      features: [null, { geometry: { coordinates: [181, 38] } }, { geometry: { coordinates: [0, 86] } },
        { geometry: { coordinates: ['-0.4', 38] } },
        poi, { geometry: { coordinates: [-0.44, 38.35] } }],
    })).mockResolvedValueOnce(image());
    const location = { placeName: 'Puerto de Alicante', address: 'Alicante, España' };
    const result = await TestBed.inject(GuestMapProvider).load(location, signal);
    expect(result).toMatchObject({ kind: 'found', precision: 'approximate', directions: null, image: expect.any(Blob) });
    expect(searchUrls().map((url) => url.searchParams.get('q'))).toEqual(['Puerto de Alicante, Alicante, España']);
    expect(searchUrls()[0].searchParams.has('types')).toBe(false);
    expect(request.mock.calls[1][1]).toMatchObject({ referrerPolicy: 'strict-origin', cache: 'no-store', credentials: 'omit', signal });
    const mapUrl = new URL(String(request.mock.calls[2][0]));
    expect(mapUrl.pathname).toContain('/static/pin-l+6554e8(-0.48,38.34)/-0.48,38.34,15/640x340');
    expect(mapUrl.searchParams.get('attribution')).toBe('true');
  });

  it('uses the address fallback and accepts valid coordinates with low confidence', async () => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(Response.json({ features: [] }))
      .mockResolvedValueOnce(Response.json({ features: [{
        geometry: { coordinates: [-0.48, 38.34] },
        properties: { feature_type: 'address', match_code: { confidence: 'low' }, coordinates: { accuracy: 'rooftop' } },
      }] })).mockResolvedValueOnce(image());
    const address = 'Plaza del Ayuntamiento, 1, Alicante, España';
    await expect(TestBed.inject(GuestMapProvider).load({ ...venue, address }, signal))
      .resolves.toMatchObject({ kind: 'found', directions: null });
    expect(searchUrls().map((url) => url.searchParams.get('q'))).toEqual(['Biblioteca, ' + address, address]);
  });

  it.each([false, true])('uses all three queries in order and handles a name-only result (%s)', async (found) => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(Response.json({ features: [] }))
      .mockResolvedValueOnce(Response.json({ features: [{ geometry: { coordinates: [0, -91] } }] }))
      .mockResolvedValueOnce(Response.json({ features: found ? [poi] : [] }));
    if (found) request.mockResolvedValueOnce(image());
    await expect(TestBed.inject(GuestMapProvider).load(venue, signal))
      .resolves.toMatchObject({ kind: found ? 'found' : 'not-found' });
    expect(searchUrls().map((url) => url.searchParams.get('q'))).toEqual([
      venue.placeName + ', ' + venue.address, venue.address, venue.placeName,
    ]);
    expect(request).toHaveBeenCalledTimes(found ? 5 : 4);
  });

  it.each([
    [{ placeName: '  Puerto   de Alicante ', address: 'puerto de Alicante' }, ['puerto de Alicante']],
    [{ placeName: 'Puerto de Alicante', address: '  ' }, ['Puerto de Alicante']],
    [{ placeName: '', address: 'Alicante' }, ['Alicante']],
    [{ placeName: '', address: '  ' }, []],
  ] as const)('avoids repeated and blank queries for %o', async (location, queries) => {
    request.mockResolvedValueOnce(config());
    for (const _query of queries) request.mockResolvedValueOnce(Response.json({ features: [] }));
    await expect(TestBed.inject(GuestMapProvider).load(location, signal)).resolves.toEqual({ kind: 'not-found' });
    expect(searchUrls().map((url) => url.searchParams.get('q'))).toEqual(queries);
    expect(request).toHaveBeenCalledTimes(1 + queries.length);
  });

  it('limits long queries to the Search Box character limit', async () => {
    request.mockResolvedValueOnce(config());
    request.mockResolvedValueOnce(Response.json({ features: [] }));
    const address = 'á'.repeat(270);
    await expect(TestBed.inject(GuestMapProvider).load({ placeName: '', address }, signal)).resolves.toEqual({ kind: 'not-found' });
    expect(searchUrls().map((url) => url.searchParams.get('q'))).toEqual(['á'.repeat(256)]);
  });

  it.each([
    () => new Response(null, { status: 404 }),
    () => new Response('<html>SPA fallback</html>'),
    () => Response.json({ publicToken: '' }),
    () => Response.json({ publicToken: 'sk.example-for-tests' }),
  ])('handles missing or invalid runtime config without calling the provider', async (response) => {
    request.mockResolvedValueOnce(response());
    await expect(TestBed.inject(GuestMapProvider).load(venue, signal)).resolves.toEqual({ kind: 'unconfigured' });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it.each([401, 403, 429, 503])('stops at a Search Box HTTP %s, including during fallback', async (status) => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(Response.json({ features: [] }))
      .mockResolvedValueOnce(new Response(null, { status }));
    await expect(TestBed.inject(GuestMapProvider).load(venue, signal)).resolves.toEqual({ kind: 'error' });
    expect(searchUrls()).toHaveLength(2);
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('does not continue on a connection or response structure error', async () => {
    const provider = TestBed.inject(GuestMapProvider);
    request.mockResolvedValueOnce(config()).mockRejectedValueOnce(new TypeError('Connection failed'));
    await expect(provider.load(venue, signal)).resolves.toEqual({ kind: 'error' });
    request.mockClear().mockResolvedValueOnce(config()).mockResolvedValueOnce(Response.json({ features: null }));
    await expect(provider.load(venue, signal)).resolves.toEqual({ kind: 'error' });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('reports an unavailable image without trying another search', async () => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(Response.json({ features: [poi] }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(TestBed.inject(GuestMapProvider).load(venue, signal)).resolves.toMatchObject({
      kind: 'found', precision: 'approximate', directions: null, image: null,
    });
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('uses the deployment token in memory and requests the image only on demand', async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: runtimeConfiguration, useValue: { mapboxPublicToken: 'pk.example-for-tests' } }],
    });
    const provider = TestBed.inject(GuestMapProvider);
    expect(request).not.toHaveBeenCalled();
    request.mockResolvedValueOnce(image());

    await expect(provider.load({ ...venue, ...point }, signal)).resolves.toMatchObject({ kind: 'found' });
    expect(request).toHaveBeenCalledTimes(1);
    const [url, options] = request.mock.calls[0];
    expect(new URL(String(url)).searchParams.get('access_token')).toBe('pk.example-for-tests');
    expect(options?.referrerPolicy).toBe('strict-origin');
  });

  it('keeps the deployment map disabled when the optional token is absent', async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: runtimeConfiguration, useValue: { mapboxPublicToken: null } }],
    });

    await expect(TestBed.inject(GuestMapProvider).load(venue, signal)).resolves.toEqual({ kind: 'unconfigured' });
    expect(request).not.toHaveBeenCalled();
  });
});

describe('guest temporal precision', () => {
  it('uses UTC only for a complete date and time and keeps missing end and explicit midnight distinct', () => {
    const instant = '2028-05-22T02:00:00Z';
    expect(guestDate('2028-05-21', undefined, instant)).toBe('domingo, 21 de mayo de 2028');
    expect(guestDate('2028-05-21', '00:00:00', 'invalid')).toBe('domingo, 21 de mayo de 2028 · 00:00:00');
    expect(guestDate()).toBeNull();
    const converted = new Intl.DateTimeFormat('es', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(instant));
    expect(guestDate('2028-05-21', '19:00:00', instant)).toBe(converted + ' (hora local)');
    expect(guestDate('2028-05-22', '05:00:00', '2028-05-22T05:00:00')).toBe('lunes, 22 de mayo de 2028 · 05:00:00');
  });
});
