import { Component, effect, inject, input, resource, signal } from '@angular/core';
import { GuestMapProvider } from './guest-map-provider';
import { type GuestVenue } from './guest-model';

@Component({
  selector: 'gtog-guest-venue-map',
  template: `
    @if (requested() !== venue()) {
      <button type="button" (click)="show()">Ver mapa</button>
    } @else if (map.isLoading()) {
      <p role="status">Cargando ubicación…</p>
    } @else if (map.hasValue()) {
      @let result = map.value();
      @switch (result.kind) {
        @case ('found') {
          @if (imageUrl() && !imageFailed()) {
            <img [src]="imageUrl()" [alt]="result.precision === 'reliable' ? 'Mapa del lugar del evento' : 'Mapa aproximado de la zona del evento'"
                 width="640" height="340"
                 (error)="imageFailed.set(true)">
            <p>La ubicación mostrada en el mapa es orientativa. Consulta la dirección y las indicaciones facilitadas por el anfitrión</p>
          } @else { <p role="status">El mapa no está disponible en este momento.</p> }
          @if (result.directions; as directions) {
            <a class="button" [href]="directions" target="_blank" rel="noopener noreferrer"
               referrerpolicy="no-referrer">Cómo llegar</a>
          }
        }
        @case ('not-found') { <p role="status">No hemos podido localizar este lugar en el mapa. Consulta la dirección facilitada por el anfitrión</p> }
        @case ('unconfigured') { <p role="status">El mapa no está configurado.</p> }
        @case ('error') { <p role="status">El mapa no está disponible en este momento.</p> }
      }
    }
  `,
  styles: `
    :host { display: block; margin-block-start: 10px; }
    img { display: block; inline-size: 100%; max-inline-size: 640px; block-size: auto; margin-block-end: 10px; border-radius: 12px; }
  `,
})
export class GuestVenueMap {
  readonly venue = input.required<GuestVenue>();
  private readonly provider = inject(GuestMapProvider);
  protected readonly requested = signal<GuestVenue | null>(null);
  protected readonly imageFailed = signal(false);
  protected readonly imageUrl = signal<string | null>(null);
  protected readonly map = resource({
    params: () => this.requested() === this.venue() ? this.venue() : undefined,
    loader: ({ params, abortSignal }) => this.provider.load(params, abortSignal),
  });

  constructor() {
    effect((onCleanup) => {
      const result = this.map.value();
      const url = result?.kind === 'found' && result.image ? URL.createObjectURL(result.image) : null;
      this.imageUrl.set(url);
      if (url) onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  protected show(): void {
    const venue = this.venue();
    if (this.requested() === venue) return;
    this.imageFailed.set(false);
    this.requested.set(venue);
  }
}
