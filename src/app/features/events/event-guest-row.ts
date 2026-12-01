import { Component, input } from '@angular/core';
import { EventGuestIdentity } from './event-guest-identity';
import { type GuestContact } from './event-invitations';

@Component({
  selector: 'li[gtogGuestRow]',
  imports: [EventGuestIdentity],
  host: {
    '[attr.data-layout]': 'layout()',
    '[class.selected]': 'selected()',
  },
  template: `
    <div class="identity">
      <ng-content select="[guestSelection]" />
      <div class="contact">
        <gtog-event-guest-identity [guest]="guest()" />
        @if (caption()) { <p>{{ caption() }}</p> }
      </div>
    </div>
    <ng-content select="[guestDetails]" />
    <ng-content select="[guestStatus]" />
    <ng-content select="[guestActions]" />
  `,
  styles: `
    :host { display: grid; gap: 10px; }
    :host(.selected) { border-color: var(--primary); }
    .identity { display: flex; gap: 8px; align-items: flex-start; min-inline-size: 0; }
    .contact { min-inline-size: 0; }
    .contact p { margin: 4px 0 0; font-size: 12px; }
    @media (width > 680px) {
      :host([data-layout="actions"]) { grid-template-columns: minmax(0, 1fr) auto; align-items: start; }
    }
    @media (width >= 930px) {
      :host([data-layout="structured"]) {
        grid-template-columns: minmax(0, 1.5fr) minmax(0, 1.4fr) minmax(112px, .7fr) minmax(145px, .85fr);
        align-items: start;
      }
    }
  `,
})
export class EventGuestRow {
  readonly guest = input.required<GuestContact>();
  readonly caption = input('');
  readonly selected = input(false);
  readonly layout = input<'structured' | 'actions' | 'single'>('single');
}
