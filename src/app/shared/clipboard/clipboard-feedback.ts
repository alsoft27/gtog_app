import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ClipboardFeedback {
  private readonly document = inject(DOCUMENT);
  readonly active = signal<object | null>(null);

  async copy(value: string): Promise<void> {
    const clipboard = this.document.defaultView?.navigator.clipboard;
    if (!clipboard) throw new Error('Portapapeles no disponible');
    await clipboard.writeText(value);
  }
}
