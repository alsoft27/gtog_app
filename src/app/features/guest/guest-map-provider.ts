import { Injectable } from '@angular/core';
import { type GuestVenue } from './guest-model';

export interface Coordinates { readonly latitude: number; readonly longitude: number }
type Precision = 'reliable' | 'approximate';
type Location = { readonly point: Coordinates; readonly precision: Precision };
export type MapResult =
  | { readonly kind: 'found'; readonly precision: Precision; readonly image: Blob | null; readonly directions: string | null }
  | { readonly kind: 'not-found' | 'ambiguous' | 'error' | 'unconfigured' };

export function coordinates(latitude: unknown, longitude: unknown): Coordinates | null {
  return typeof latitude === 'number' && Math.abs(latitude) <= 90 &&
    typeof longitude === 'number' && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

type Match = {
  confidence?: string; address_number?: string; street?: string; postcode?: string;
  place?: string; locality?: string; region?: string; country?: string;
};
type Feature = {
  geometry?: { coordinates?: unknown[] };
  properties?: { feature_type?: string; match_code?: Match; coordinates?: { accuracy?: string } };
};
const mapboxRequest = { cache: 'no-store', credentials: 'omit', referrerPolicy: 'origin' } as const;
const pointAccuracies = new Set(['rooftop', 'parcel', 'point']);
// Base --primary from tokens.css, for the light Streets map in both interface themes.
const markerColor = '6554e8';

function addressPrecision(match: Match, accuracy: string): Precision | null {
  const interpolated = accuracy === 'interpolated';
  const precise = pointAccuracies.has(accuracy);
  const strong = match.confidence === 'exact' || match.confidence === 'high';
  const mainConflict = [match.place, match.locality, match.country].includes('unmatched');
  const validNumber = match.address_number === 'matched' || (match.address_number === 'plausible' && interpolated);
  if ((!precise && !interpolated) || mainConflict || !validNumber || match.street !== 'matched') return null;

  const secondaryMismatch = match.postcode === 'unmatched' || match.region === 'unmatched';
  if (strong && precise && !secondaryMismatch) return 'reliable';

  // With a free-text query, postcode and region can be unmatched because the host omitted them.
  const cityMatches = match.place === 'matched' || match.locality === 'matched';
  const countryMatches = match.country === 'matched' || match.country === 'inferred';
  const knownConfidence = strong || match.confidence === 'medium' || match.confidence === 'low';
  const hasPostalContext = cityMatches || (strong && match.postcode === 'matched');
  return knownConfidence && hasPostalContext && countryMatches ? 'approximate' : null;
}

export function postalMatch(features: readonly Feature[]): Location | 'not-found' | 'ambiguous' {
  if (!features.length) return 'not-found';
  const matches = new Map<string, Location>();
  for (const feature of features) {
    const properties = feature?.properties;
    if (properties?.feature_type !== 'address') continue;
    const match = properties.match_code;
    const accuracy = properties.coordinates?.accuracy;
    if (!match || !accuracy || !Array.isArray(feature.geometry?.coordinates)) continue;
    const precision = addressPrecision(match, accuracy);
    if (!precision) continue;
    const [lon, lat] = feature.geometry.coordinates;
    const point = coordinates(lat, lon);
    if (!point) continue;
    const key = `${lat},${lon}`;
    if (matches.get(key)?.precision !== 'reliable') matches.set(key, { point, precision });
  }
  return matches.size === 1 ? [...matches.values()][0] : 'ambiguous';
}

@Injectable({ providedIn: 'root', useFactory: () => new MapboxGuestMap() })
export abstract class GuestMapProvider {
  abstract load(venue: GuestVenue, signal: AbortSignal): Promise<MapResult>;
}

class MapboxGuestMap implements GuestMapProvider {
  async load(venue: GuestVenue, signal: AbortSignal): Promise<MapResult> {
    try {
      const token = await this.publicToken(signal);
      if (!token) return { kind: 'unconfigured' };
      const stored = coordinates(venue.latitude, venue.longitude);
      const address = venue.address.trim();
      const result = stored
        ? { point: stored, precision: 'reliable' as const }
        : address ? await this.lookup(address, token, signal) : 'not-found';
      if (typeof result === 'string') return { kind: result };
      const { point, precision } = result;
      const { longitude, latitude } = point;
      const location = `${longitude},${latitude}`;
      const reliable = precision === 'reliable';
      const marker = `pin-l+${markerColor}(${location})`;
      const zoom = reliable ? 16 : 15;
      const image = new URL(`https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/${marker}/${location},${zoom}/640x340`);
      image.searchParams.set('access_token', token);
      image.searchParams.set('attribution', 'true');
      const directions = new URL('https://maps.apple.com/directions');
      directions.searchParams.set('destination', `${latitude},${longitude}`);
      return { kind: 'found', precision, image: await this.staticImage(image, signal), directions: reliable ? directions.href : null };
    } catch {
      return { kind: 'error' };
    }
  }

  private async publicToken(signal: AbortSignal): Promise<string | null> {
    const response = await fetch('/config/mapbox.json', {
      signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Map configuration unavailable');
    const data: { publicToken?: unknown } | null = await response.json().catch(() => null);
    const token = typeof data?.publicToken === 'string' ? data.publicToken.trim() : '';
    return /^pk\.[\w.-]+$/.test(token) ? token : null;
  }

  private async lookup(query: string, token: string, signal: AbortSignal) {
    const url = new URL('https://api.mapbox.com/search/geocode/v6/forward');
    url.search = new URLSearchParams({
      q: query, types: 'address', autocomplete: 'false', limit: '5', permanent: 'false', access_token: token,
    }).toString();
    const response = await fetch(url, { ...mapboxRequest, signal });
    if (!response.ok) throw new Error('Geocoding unavailable');
    const data: { features?: Feature[] } = await response.json();
    if (!Array.isArray(data?.features)) throw new Error('Invalid geocoding response');
    return postalMatch(data.features);
  }

  private async staticImage(url: URL, signal: AbortSignal): Promise<Blob | null> {
    try {
      const response = await fetch(url, { ...mapboxRequest, signal });
      if (!response.ok) return null;
      const image = await response.blob();
      return /^image\/(png|jpeg|webp)$/.test(image.type) && image.size ? image : null;
    } catch {
      return null;
    }
  }
}
