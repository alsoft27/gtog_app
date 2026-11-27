import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

const storageKey = 'gtog-theme';
type ThemePreference = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly document = inject(DOCUMENT);
  private readonly preference = signal<ThemePreference>(this.restore());

  readonly current = this.preference.asReadonly();

  constructor() {
    this.apply(this.preference());
  }

  toggle(): void {
    const next = this.preference() === 'dark' ? 'light' : 'dark';
    this.preference.set(next);
    this.apply(next);

    try {
      this.document.defaultView?.localStorage.setItem(storageKey, next);
    } catch {
      // El cambio sigue activo durante la visita si el navegador bloquea el almacenamiento.
    }
  }

  private restore(): ThemePreference {
    try {
      return this.document.defaultView?.localStorage.getItem(storageKey) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  private apply(theme: ThemePreference): void {
    this.document.documentElement.dataset['theme'] = theme;
  }
}
