import { Component, input, model } from '@angular/core';
import { type GuestContact } from './event-invitations';

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es');
}

export function guestSearch(text: string, formattedPhone = false) {
  const query = normalize(text.trim());
  const phone = query.replace(/[\s().-]/g, '');
  return (guest: GuestContact): boolean =>
    [guest.name, guest.email ?? '', guest.phoneE164 ?? ''].some((value) => normalize(value).includes(query)) ||
    (formattedPhone && /^\+?\d+$/.test(phone) && (guest.phoneE164 ?? '').includes(phone));
}

@Component({
  selector: 'gtog-event-guest-search',
  template: `
    <label [for]="fieldId()">Buscar invitado</label>
    <input type="search" #search [id]="fieldId()" [value]="query()" (input)="query.set(search.value)">
  `,
  styles: ':host { display: block; min-inline-size: 0; }',
})
export class EventGuestSearch {
  readonly fieldId = input.required<string>();
  readonly query = model('');
}
