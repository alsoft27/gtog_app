import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GuestMapProvider, coordinates, postalMatch } from './guest-map-provider';
import { guestDate } from './guest-model';

const venue = { placeName: 'Biblioteca', address: 'Calle Mayor 10, 28013 Madrid', directions: 'Puerta lateral' };
const point = { latitude: 40.41, longitude: -3.70 };
const match = {
  confidence: 'exact', address_number: 'matched', street: 'matched', postcode: 'matched', place: 'matched', country: 'inferred',
};
const low = { ...match, confidence: 'low', address_number: 'plausible', postcode: 'unmatched', region: 'unmatched' };

function feature(location = point, matchCode = match, accuracy = 'rooftop') {
  return {
    geometry: { coordinates: [location.longitude, location.latitude] },
    properties: { feature_type: 'address', match_code: matchCode, coordinates: { accuracy } },
  };
}

describe('postal match precision', () => {
  it.each([
    ['exact', 'rooftop', 'reliable'],
    ['high', 'parcel', 'reliable'],
    ['high', 'point', 'reliable'],
    ['high', 'interpolated', 'approximate'],
    ['medium', 'point', 'approximate'],
  ])('classifies confidence %s with precision %s as %s', (confidence, accuracy, precision) => {
    expect(postalMatch([feature(point, { ...match, confidence }, accuracy)])).toEqual({ point, precision });
  });

  it('accepts a low-confidence interpolated number only when the street, city and country support it', () => {
    expect(postalMatch([feature(point, low, 'interpolated')])).toEqual({ point, precision: 'approximate' });
    expect(postalMatch([feature(point, { ...low, country: 'matched' }, 'interpolated')])).toEqual({ point, precision: 'approximate' });
    for (const conflict of [{ street: 'unmatched' }, { address_number: 'unmatched' },
      { place: 'unmatched' }, { country: 'unmatched' }, { country: 'not_applicable' }]) {
      expect(postalMatch([feature(point, { ...low, ...conflict }, 'interpolated')])).toBe('ambiguous');
    }
    expect(postalMatch([feature(point, low, 'rooftop')])).toBe('ambiguous');
  });

  it('uses a matching postal code for a strong match supplied without a city', () => {
    const postal = { ...match, confidence: 'high', address_number: 'plausible', place: 'not_applicable' };
    expect(postalMatch([feature(point, postal, 'interpolated')])).toEqual({ point, precision: 'approximate' });
    expect(postalMatch([feature(point, { ...postal, confidence: 'medium' }, 'interpolated')])).toBe('ambiguous');
  });

  it('rejects postal centroids, missing precision and distinct eligible points', () => {
    expect(postalMatch([feature(point, match, 'approximate')])).toBe('ambiguous');
    expect(postalMatch([feature(point, match, '')])).toBe('ambiguous');
    expect(postalMatch([feature(), feature({ ...point, longitude: -4 }, low, 'interpolated')])).toBe('ambiguous');
    expect(postalMatch([feature(point, low, 'interpolated'), feature()])).toEqual({ point, precision: 'reliable' });
  });
});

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
    expect(options).toEqual({ signal, referrerPolicy: 'origin', cache: 'no-store', credentials: 'omit' });
    expect(coordinates(0, 0)).toEqual({ latitude: 0, longitude: 0 });
    expect(coordinates(40, null)).toBeNull();
    expect(coordinates(91, 20)).toBeNull();
  });

  it('geocodes only the full postal address and requests a static map when there is a reliable match', async () => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(Response.json({ features: [feature()] })).mockResolvedValueOnce(image());
    const result = await TestBed.inject(GuestMapProvider).load(venue, signal);
    expect(result).toMatchObject({ kind: 'found', precision: 'reliable' });
    const url = new URL(String(request.mock.calls[1][0]));
    expect(url.searchParams.get('q')).toBe(venue.address);
    expect(url.searchParams.get('types')).toBe('address');
    expect(url.searchParams.get('autocomplete')).toBe('false');
    expect(url.searchParams.get('permanent')).toBe('false');
    expect(request.mock.calls[1][1]).toMatchObject({ referrerPolicy: 'origin', cache: 'no-store', credentials: 'omit' });
    expect(request).toHaveBeenCalledTimes(3);
    expect(String(request.mock.calls[2][0])).toContain('/static/pin-l+6554e8(-3.7,40.41)/-3.7,40.41,16/');
  });

  it('does not retry the geocoding with the place name when the postal search returns no candidates', async () => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(Response.json({ features: [] }));
    await expect(TestBed.inject(GuestMapProvider).load(venue, signal)).resolves.toEqual({ kind: 'not-found' });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('centers a zoom-15 map on the interpolated pin without enabling directions', async () => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(Response.json({ features: [feature(point, low, 'interpolated')] }))
      .mockResolvedValueOnce(image());
    const result = await TestBed.inject(GuestMapProvider).load(venue, signal);
    expect(result).toMatchObject({ kind: 'found', precision: 'approximate', directions: null });
    const mapUrl = new URL(String(request.mock.calls[2][0]));
    expect(mapUrl.pathname).toContain('/static/pin-l+6554e8(-3.7,40.41)/-3.7,40.41,15/640x340');
    expect(mapUrl.searchParams.get('attribution')).toBe('true');
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('does not request an image for conflicting points', async () => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(Response.json({
      features: [feature(), feature({ ...point, longitude: -4 })],
    }));
    await expect(TestBed.inject(GuestMapProvider).load(venue, signal)).resolves.toEqual({ kind: 'ambiguous' });
    expect(request).toHaveBeenCalledTimes(2);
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

  it('handles a provider failure without persisting a match', async () => {
    request.mockResolvedValueOnce(config()).mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(TestBed.inject(GuestMapProvider).load(venue, signal)).resolves.toEqual({ kind: 'error' });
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
