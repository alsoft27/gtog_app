import { Injectable } from '@angular/core';
import { type GuestVenue } from './guest-model';

export interface Coordinates { readonly latitude: number; readonly longitude: number }
type Precision = 'reliable' | 'approximate';
export type MapResult =
  | { readonly kind: 'found'; readonly precision: Precision; readonly image: Blob | null; readonly directions: string | null }
  | { readonly kind: 'not-found' | 'error' | 'unconfigured' };

// Static Images represents the map in Web Mercator.
const maxMapLatitude = 85.0511;

export function coordinates(latitude: unknown, longitude: unknown): Coordinates | null {
  return typeof latitude === 'number' && Math.abs(latitude) <= maxMapLatitude &&
    typeof longitude === 'number' && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

type SearchFeature = { geometry?: { coordinates?: unknown } };
const mapboxRequest = { cache: 'no-store', credentials: 'omit', referrerPolicy: 'origin' } as const;
const maxQueryLength = 256;
// Base --primary from tokens.css, for the light Streets map in both interface themes.
const markerColor = '6554e8';

function searchQueries({ placeName, address }: GuestVenue): readonly string[] {
  const name = placeName.trim().replace(/\s+/gu, ' ').normalize();
  const street = address.trim().replace(/\s+/gu, ' ').normalize();
  const combined = name.toLowerCase() === street.toLowerCase() ? street : [name, street].filter(Boolean).join(', ');
  const queries = new Map<string, string>();
  for (const candidate of [combined, street, name]) {
    const query = [...candidate].slice(0, maxQueryLength).join('').trimEnd();
    const key = query.toLowerCase();
    if (query && !queries.has(key)) queries.set(key, query);
  }
  return [...queries.values()];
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
      const point = stored ?? await this.lookup(venue, token, signal);
      if (!point) return { kind: 'not-found' };
      const precision = stored ? 'reliable' : 'approximate';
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

  private async lookup(venue: GuestVenue, token: string, signal: AbortSignal): Promise<Coordinates | null> {
    for (const query of searchQueries(venue)) {
      signal.throwIfAborted();
      const url = new URL('https://api.mapbox.com/search/searchbox/v1/forward');
      url.search = new URLSearchParams({ q: query, limit: '5', access_token: token }).toString();
      const response = await fetch(url, { ...mapboxRequest, signal });
      if (!response.ok) throw new Error('Map search unavailable');
      const data: { features?: (SearchFeature | null)[] } = await response.json();
      if (!Array.isArray(data?.features)) throw new Error('Invalid map search response');
      for (const feature of data.features) {
        const pair = feature?.geometry?.coordinates;
        if (!Array.isArray(pair)) continue;
        const [longitude, latitude] = pair;
        const point = coordinates(latitude, longitude);
        if (point) return point;
      }
    }
    return null;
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
