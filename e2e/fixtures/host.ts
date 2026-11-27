import { Component } from '@angular/core';
import { PageLayout } from '../../src/app/layouts/page-layout';

// Escenario de prueba para las dos posiciones de la navegación y el espacio reservado al pie.
@Component({
  imports: [PageLayout],
  template: `
    <gtog-page-layout [hostLinks]="links">
      <div class="heading">
        <div>
          <span>TU ESPACIO</span>
          <h1>Momentos que reúnen.</h1>
          <p>Organiza tus eventos y mantén cada respuesta bajo control.</p>
        </div>
        <button class="primary" type="button">＋ Crear evento</button>
      </div>
      <section class="stats" aria-label="Resumen de eventos">
        @for (label of stats; track label) {
          <div class="stat"><span>{{ label }}</span><strong>0</strong></div>
        }
      </section>
      <h2>Tus eventos</h2>
      <p>Los encuentros que estás organizando.</p>
      <div class="filters" role="group" aria-label="Filtros de prueba">
        @for (filter of filters; track filter) {
          <button type="button" [class.current]="$first" [attr.aria-pressed]="$first">{{ filter }}</button>
        }
      </div>
      <div class="events">
        <p>No hay eventos en este estado.</p>
      </div>
    </gtog-page-layout>
  `,
  styles: `
    .heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
    .heading span { color: var(--muted); font-size: 12px; }
    .stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 22px 0; }
    .stat { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 13px; }
    .stat span { color: var(--muted); font-size: 12px; }
    .stat strong { display: block; font-size: 24px; margin: 8px 0; }
    .filters { display: flex; flex-wrap: wrap; gap: 14px; border-bottom: 1px solid var(--border); margin: 18px 0; }
    .filters button { border: 0; border-radius: 0; background: none; color: var(--muted); padding: 10px 6px; }
    .filters .current { border-bottom: 3px solid var(--primary); color: var(--primary); }
    .events { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
    .events p { padding: 20px; text-align: center; }
    @media (width > 720px) {
      .stats { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
      .stat { padding: 18px; }
      .stat strong { font-size: 28px; }
      .events { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (width > 800px) {
      .events { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
  `,
})
export class HostFixture {
  protected readonly stats = ['Todos los eventos', 'Publicados', 'Invitados', 'Respuestas'];
  protected readonly filters = ['Todos', 'Publicados', 'Borradores', 'Cancelados'];
  protected readonly links = [
    { path: '/__pruebas/anfitrion/eventos', label: 'Mis eventos', icon: 'calendar' },
    { path: '/__pruebas/anfitrion/crear', label: 'Crear evento', icon: 'plus' },
    { path: '/__pruebas/anfitrion/perfil', label: 'Perfil', icon: 'user' },
  ] as const;
}
