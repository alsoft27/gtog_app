import { Component, computed, input, model } from '@angular/core';
import { eventStatusChoices, type EventFilters } from './event-list';

@Component({
  selector: 'gtog-dashboard-filters',
  styles: `
    .filters { display: flex; flex-wrap: wrap; gap: 14px; margin: 18px 0; border-bottom: 1px solid var(--border); }
    .filters button { padding: 10px 6px; border: 0; border-radius: 0; background: none; color: var(--muted); }
    .filters .current { border-bottom: 3px solid var(--primary); color: var(--primary); }
    .filter-fields { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; margin-bottom: 16px; }
    .filter-fields label { margin-top: 0; }
    @media (width > 560px) {
      .filter-fields { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    }
  `,
  template: `
    <div class="filters" role="group" aria-label="Filtrar eventos por estado">
      @for (status of statusChoices(); track status.key) {
        <button type="button" [class.current]="filter().status === status.key"
                [attr.aria-pressed]="filter().status === status.key" (click)="setStatus(status.key)">
          {{ status.label }}
        </button>
      }
    </div>
    <div class="filter-fields">
      <div>
        <label for="event-search">Buscar por título</label>
        <input #search id="event-search" type="search" [value]="filter().search" (input)="setSearch(search.value)">
      </div>
      <div>
        <label for="event-type">Tipo de evento</label>
        <select #type id="event-type" [value]="filter().type" (change)="setType(type.value)">
          <option value="all">Todos los tipos</option>
          <option value="FIXED_DATE">Fecha definida</option>
          <option value="DATE_POLL">Fecha por definir</option>
        </select>
      </div>
      <div>
        <label for="event-order">Ordenar por</label>
        <select #order id="event-order" [value]="filter().order" (change)="setOrder(order.value)">
          <option value="api">Orden original</option>
          <option value="title">Título (A–Z)</option>
          <option value="start">Fecha de inicio (hora local)</option>
        </select>
      </div>
    </div>
  `,
})
export class DashboardFilters {
  readonly filter = model.required<EventFilters>();
  readonly includeDrafts = input(true);
  protected readonly statusChoices = computed(() => this.includeDrafts()
    ? eventStatusChoices : eventStatusChoices.filter(({ key }) => key !== 'DRAFT'));

  protected setStatus(status: EventFilters['status']): void {
    this.filter.update((filter) => ({ ...filter, status }));
  }

  protected setType(type: string): void {
    if (type === 'all' || type === 'FIXED_DATE' || type === 'DATE_POLL') {
      this.filter.update((filter) => ({ ...filter, type }));
    }
  }

  protected setSearch(search: string): void {
    this.filter.update((filter) => ({ ...filter, search }));
  }

  protected setOrder(order: string): void {
    if (order === 'api' || order === 'title' || order === 'start') {
      this.filter.update((filter) => ({ ...filter, order }));
    }
  }
}
