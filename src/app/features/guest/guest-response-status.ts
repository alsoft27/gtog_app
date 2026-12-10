import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GuestEventHeader } from './guest-event-header';
import { type PublicEvent } from './guest-model';

@Component({
  selector: 'gtog-guest-response-status',
  imports: [GuestEventHeader, RouterLink],
  templateUrl: './guest-response-status.html',
  styleUrl: './guest-response-status.css',
})
export class GuestResponseStatus {
  readonly mode = input.required<'login' | 'activation'>();
  readonly event = input.required<PublicEvent>();
  readonly deadline = input<string>();
  readonly emailIndicated = input(false);
  readonly canContinue = input(true);
  readonly changeAccount = input(false);
  readonly issue = input('');
  readonly loginRequested = output<void>();

  private readonly title = viewChild.required<ElementRef<HTMLHeadingElement>>('statusTitle');

  constructor() {
    afterNextRender({ write: () => this.title().nativeElement.focus() });
  }
}
