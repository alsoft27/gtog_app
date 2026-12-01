import { Component, DestroyRef, Injector, afterNextRender, computed, inject, input, output, signal, viewChild, type ElementRef } from '@angular/core';
import { ClipboardFeedback } from './clipboard-feedback';

const feedbackDuration = 3000;

@Component({
  selector: 'gtog-copy-button',
  template: `
    <button #trigger type="button" [disabled]="disabled() || copying()" [attr.aria-label]="copied() ? copiedLabel() : accessibleLabel() || label()"
            [class.copied]="copied()" (click)="copy()">
      <svg aria-hidden="true"><use [attr.href]="copied() ? 'brand/event-preview.svg#check' : 'brand/event-preview.svg#copy'"/></svg>
      {{ copied() ? copiedLabel() : label() }}
    </button>
    <span class="announcement" role="status" aria-live="polite" aria-atomic="true">
      @if (copied() && feedback.active() === this) {
        <span class="toast">{{ successMessage() }}</span>
      }
    </span>
    @if (failed()) {
      <div class="manual">
        <p role="alert">No se pudo acceder al portapapeles. Copia el texto manualmente.</p>
        <label><span class="visually-hidden">{{ label() }} manualmente</span>
          <textarea #manualValue readonly [value]="value()"></textarea>
        </label>
        <button type="button" (click)="closeManual()">Cerrar copia manual</button>
      </div>
    }
  `,
  styles: `
    :host { display: inline-block; max-inline-size: 100%; min-inline-size: 0; }
    button { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-block-size: 44px; }
    button svg { inline-size: 17px; block-size: 17px; flex: 0 0 auto; fill: none; stroke: currentColor; stroke-width: 1.7; }
    .copied { color: var(--success); }
    .announcement { display: block; }
    .toast {
      position: fixed; z-index: 15; inset-inline-end: 16px; inset-block-end: calc(22px + env(safe-area-inset-bottom));
      max-inline-size: min(24rem, calc(100vw - 32px)); padding: 12px 16px;
      border: 1px solid var(--border); border-radius: 12px; background: var(--success-background); color: var(--success);
      box-shadow: 0 5px 16px rgb(0 0 0 / .12); font-weight: 700; pointer-events: none;
    }
    .manual { margin-block-start: 8px; min-inline-size: 0; }
    .manual p { margin: 0 0 6px; color: var(--error); }
    .manual label { margin: 0 0 8px; }
    .manual textarea { min-block-size: 66px; inline-size: 100%; overflow-wrap: anywhere; }
    @media (width <= 720px) {
      .toast { inset-block-end: calc(84px + env(safe-area-inset-bottom)); }
    }
  `,
})
export class CopyButton {
  readonly value = input.required<string>();
  readonly label = input('Copiar enlace');
  readonly accessibleLabel = input('');
  readonly copiedLabel = input('¡Enlace copiado!');
  readonly successMessage = input('Enlace de invitación copiado al portapapeles');
  readonly disabled = input(false);
  readonly presented = output<void>();

  protected readonly feedback = inject(ClipboardFeedback);
  protected readonly copying = signal(false);
  private readonly failedValue = signal<string | null>(null);
  private readonly copiedValue = signal<string | null>(null);
  protected readonly failed = computed(() => this.failedValue() === this.value());
  protected readonly copied = computed(() => this.copiedValue() === this.value());
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly manualValue = viewChild<ElementRef<HTMLTextAreaElement>>('manualValue');
  private readonly button = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.destroy.onDestroy(() => this.resetSuccess());
  }

  protected async copy(): Promise<void> {
    if (this.disabled() || this.copying()) return;
    const value = this.value();
    this.failedValue.set(null);
    this.resetSuccess();
    this.copying.set(true);

    try {
      await this.feedback.copy(value);
      if (this.destroy.destroyed || this.value() !== value) return;
      this.copiedValue.set(value);
      this.feedback.active.set(this);
      this.timer = setTimeout(() => this.resetSuccess(), feedbackDuration);
      this.presented.emit();
    } catch {
      if (this.destroy.destroyed || this.value() !== value) return;
      this.failedValue.set(value);
      this.presented.emit();
      afterNextRender({ write: () => {
        const field = this.manualValue()?.nativeElement;
        field?.focus();
        field?.select();
      } }, { injector: this.injector });
    } finally {
      if (!this.destroy.destroyed) this.copying.set(false);
    }
  }

  protected closeManual(): void {
    this.failedValue.set(null);
    this.button()?.nativeElement.focus();
  }

  private resetSuccess(): void {
    clearTimeout(this.timer);
    if (this.feedback.active() === this) this.feedback.active.set(null);
    this.copiedValue.set(null);
  }
}
