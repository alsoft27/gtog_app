import { Component, input } from '@angular/core';
import { deliveryChannels, invitationStatuses, type DeliveryChannel, type InvitationStatus } from './event-invitations';

@Component({
  selector: 'gtog-guest-invitation-status',
  template: `
    <small>Estado de invitación</small>
    <strong class="status-label" [attr.data-status]="status()">{{ statuses[status()] }}</strong>
    @if (channel(); as registered) { <small>{{ channels[registered] }}</small> }
  `,
  styles: `
    :host { display: grid; justify-items: start; gap: 4px; }
    small { color: var(--muted); }
    .status-label { padding: 5px 8px; border-radius: 8px; background: var(--soft); color: var(--text); font-size: 13px; }
    .status-label[data-status="SENT"] { background: var(--success-background); color: var(--success); }
  `,
})
export class EventGuestInvitationStatus {
  readonly status = input.required<InvitationStatus>();
  readonly channel = input<DeliveryChannel | null>(null);
  protected readonly statuses = invitationStatuses;
  protected readonly channels = deliveryChannels;
}
