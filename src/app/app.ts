import { Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

@Component({
  selector: 'gtog-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    @if (navigation()) {
      <p class="notice route-loading" role="status">Cargando…</p>
    }
  `,
  styles: `
    .route-loading {
      position: fixed;
      z-index: 6;
      inset-inline-end: 16px;
      inset-block-start: 16px;
      box-shadow: 0 1px 3px var(--border);
    }
  `,
})
export class App {
  protected readonly navigation = inject(Router).currentNavigation;
}
