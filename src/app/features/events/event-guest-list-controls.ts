import { Component, input, output } from '@angular/core';

@Component({
  selector: 'button[gtogGuestListToggle]',
  host: {
    type: 'button',
    '[attr.aria-expanded]': 'expanded()',
    '[attr.aria-controls]': 'listId()',
    '(click)': 'toggle.emit()',
  },
  template: '{{ expanded() ? "Mostrar menos invitados" : "Ver todos los invitados" + (filtered() ? " filtrados" : "") + " (" + count() + ")" }}',
})
export class EventGuestListToggle {
  readonly listId = input.required<string>();
  readonly count = input.required<number>();
  readonly expanded = input(false);
  readonly filtered = input(false);
  readonly toggle = output<void>();
}

@Component({
  selector: 'gtog-guest-list-state',
  template: `<p [attr.role]="kind() === 'loading' || kind() === 'error' ? 'status' : null">{{ messages[kind()] }}</p>`,
  styles: ':host { display: block; } p { margin: 6px 0 0; }',
})
export class EventGuestListState {
  readonly kind = input<'empty' | 'no-match' | 'loading' | 'error'>('empty');
  protected readonly messages = {
    empty: 'Aún no hay invitados añadidos.',
    'no-match': 'No hay invitados que coincidan con los filtros.',
    loading: 'Cargando invitados…',
    error: 'No se pudieron consultar los invitados.',
  } as const;
}
