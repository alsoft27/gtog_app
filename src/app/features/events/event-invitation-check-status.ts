import { Component, input } from '@angular/core';
import { type InvitationCheckState } from './event-invitation-check';
import { EventInvitationNotice } from './event-invitation-notice';

@Component({
  selector: 'gtog-event-invitation-check-status',
  imports: [EventInvitationNotice],
  template: `
    <div role="status" aria-atomic="true">
      @if (state(); as result) {
        @switch (result.kind) {
          @case ('checking') {
            <gtog-event-invitation-notice>Comprobando el envío de las invitaciones por correo…</gtog-event-invitation-notice>
          }
          @case ('sent') {
            <gtog-event-invitation-notice [success]="true" [heading]="result.sent === 1 ? 'Invitación enviada' : 'Invitaciones enviadas'">
              {{ result.sent === 1 ? 'Se ha enviado correctamente la invitación por correo electrónico'
                : 'Se han enviado correctamente las ' + result.sent + ' invitaciones por correo electrónico' }}
            </gtog-event-invitation-notice>
          }
          @case ('partial') {
            <gtog-event-invitation-notice>Se han enviado {{ result.sent }} de las {{ result.total }} invitaciones por correo electrónico.
              Puedes consultar el estado de las demás invitaciones desde la gestión del evento</gtog-event-invitation-notice>
          }
          @case ('unconfirmed') {
            <gtog-event-invitation-notice>Todavía no podemos confirmar el envío de las invitaciones. Puedes consultar su estado desde la gestión del evento</gtog-event-invitation-notice>
          }
        }
      }
    </div>
  `,
})
export class EventInvitationCheckStatus {
  readonly state = input.required<InvitationCheckState | null>();
}
