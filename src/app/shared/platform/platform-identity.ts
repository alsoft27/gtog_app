import { Component, computed, input } from '@angular/core';

export const platforms = [
  { name: 'Google Meet', id: 'meet' },
  { name: 'Microsoft Teams', id: 'teams' },
  { name: 'Zoom', id: 'zoom' },
  { name: 'Webex', id: 'webex' },
  { name: 'Discord', id: 'discord' },
  { name: 'Otra plataforma', id: 'other' },
] as const;

type PlatformId = typeof platforms[number]['id'];

// Activar aquí cada recurso de marca cuando se incorpore el archivo autorizado.
const logos: Readonly<Partial<Record<PlatformId, string>>> = {
  other: 'brand/platforms/other.svg',
};

export function knownPlatform(name: string) {
  const normalized = name.trim().toLowerCase();
  return platforms.find((platform) => platform.id !== 'other' && platform.name.toLowerCase() === normalized);
}

@Component({
  selector: 'gtog-platform-identity',
  template: `
    @if (logo(); as src) {
      <img [src]="src" width="24" height="24" alt="">
    }
    <span>{{ name() }}</span>
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 8px; max-inline-size: 100%; min-inline-size: 0; }
    img { flex: 0 0 auto; padding: 2px; border-radius: 6px; background: #fff; object-fit: contain; }
    span { overflow-wrap: anywhere; }
  `,
})
export class PlatformIdentity {
  readonly name = input.required<string>();
  protected readonly logo = computed(() => logos[knownPlatform(this.name())?.id ?? 'other'] ?? logos.other);
}
