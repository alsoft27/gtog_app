import { Component, input } from '@angular/core';

@Component({
  selector: 'gtog-event-invitation-notice',
  template: `
    <div class="notice" [class.success]="success()">
      <svg aria-hidden="true"><use href="brand/event-preview.svg#mail" /></svg>
      @if (success()) { <svg aria-hidden="true"><use href="brand/event-preview.svg#check" /></svg> }
      <div>
        @if (heading()) { <strong>{{ heading() }}</strong> }
        <p><ng-content /></p>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .notice { display: flex; align-items: flex-start; gap: 10px; }
    svg { flex: 0 0 20px; block-size: 20px; margin-block-start: 2px; fill: none; stroke: var(--primary); stroke-width: 1.7; }
    .success svg { stroke: var(--success); }
    p { margin: 0; color: var(--text); }
  `,
})
export class EventInvitationNotice {
  readonly heading = input('');
  readonly success = input(false);
}
