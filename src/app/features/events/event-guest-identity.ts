import { Component, input } from '@angular/core';
import { type GuestContact } from './event-invitations';

@Component({
  selector: 'gtog-event-guest-identity',
  template: `
    @let value = guest();
    <span class="avatar" aria-hidden="true">{{ initials(value.name) }}</span>
    <div class="guest-info">
      <strong>{{ value.name }}</strong>
      @if (value.email) {
        <span class="contact"><svg aria-hidden="true"><use href="brand/event-preview.svg#mail"/></svg>
          <span><span class="visually-hidden">Correo: </span>{{ value.email }}</span>
        </span>
      }
      @if (value.phoneE164) {
        <span class="contact"><svg aria-hidden="true"><use href="brand/event-preview.svg#phone"/></svg>
          <span><span class="visually-hidden">Teléfono: </span>{{ value.phoneE164 }}</span>
        </span>
      }
    </div>
  `,
  styles: `
    :host { display: flex; align-items: flex-start; gap: 10px; min-inline-size: 0; overflow-wrap: anywhere; }
    .avatar {
      display: grid; place-items: center; flex: 0 0 34px; height: 34px;
      background: var(--soft); border-radius: 50%; font-size: 12px; font-weight: 800;
    }
    .guest-info { display: grid; gap: 3px; min-inline-size: 0; }
    .contact { display: flex; align-items: start; gap: 6px; color: var(--muted); font-size: 13px; }
    svg {
      flex: 0 0 auto; width: 15px; height: 15px; margin-block-start: 2px; color: var(--primary);
      fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round;
    }
  `,
})
export class EventGuestIdentity {
  readonly guest = input.required<GuestContact>();

  protected initials(name: string): string {
    return name.trim().split(/\s+/).slice(0, 2).map((part) => [...part][0] ?? '').join('').toLocaleUpperCase('es');
  }
}
