import { Component, computed, input, output } from '@angular/core';
import { EventGuestIdentity } from '../event-guest-identity';
import { type EventCommentData } from './event-wall-model';

const publicationTime = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

@Component({
  selector: 'gtog-event-comment',
  imports: [EventGuestIdentity],
  template: `
    @let entry = comment();
    <article>
      <header>
        <gtog-event-guest-identity [guest]="identity()" />
        <div class="meta">
          @if (entry.authorType === 'HOST') { <span class="host-label">Anfitrión</span> }
          <time [attr.datetime]="entry.createdAt">
            <svg aria-hidden="true"><use href="brand/event-preview.svg#clock"/></svg>
            {{ dateLabel() }}
          </time>
        </div>
        @if (entry.canDelete) {
          <button #remove type="button" class="link delete" [disabled]="disabled()"
                  [attr.aria-label]="'Eliminar comentario de ' + entry.authorName" (click)="removeRequested.emit(remove)">
            Eliminar
          </button>
        }
      </header>
      <p>{{ entry.text }}</p>
    </article>
  `,
  styles: `
    :host { display: block; min-inline-size: 0; }
    header { display: flex; align-items: flex-start; flex-wrap: wrap; column-gap: 12px; row-gap: 3px; }
    gtog-event-guest-identity { align-items: center; flex: 1 1 130px; }
    .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 8px; min-block-size: 34px; }
    time { display: inline-flex; align-items: center; gap: 5px; color: var(--muted); font-size: 12px; }
    time svg {
      width: 14px; height: 14px; flex: 0 0 auto; fill: none; stroke: currentColor;
      stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round;
    }
    .host-label {
      background: var(--soft); color: var(--text); border-radius: 999px;
      padding: 3px 8px; font-size: 12px; font-weight: 700;
    }
    .delete { min-block-size: 44px; margin-block: -5px; padding-inline: 5px; }
    p { margin: 7px 0 0; padding-inline-start: 44px; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--text); }
    @media (width < 480px) { p { padding-inline-start: 0; } }
  `,
})
export class EventComment {
  readonly comment = input.required<EventCommentData>();
  readonly disabled = input(false);
  readonly removeRequested = output<HTMLButtonElement>();
  protected readonly identity = computed(() => ({ name: this.comment().authorName, email: null, phoneE164: null }));
  protected readonly dateLabel = computed(() => publicationTime.format(new Date(this.comment().createdAt)));
}
