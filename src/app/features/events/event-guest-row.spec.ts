import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EventGuestInvitationStatus } from './event-guest-invitation-status';
import { EventGuestRow } from './event-guest-row';
import { guestSearch } from './event-guest-search';

@Component({
  imports: [EventGuestRow, EventGuestInvitationStatus],
  template: `
    <ul class="guest-list">
      <li gtogGuestRow [guest]="guest" [selected]="true" caption="Inscripción pública" layout="structured">
        <input guestSelection type="checkbox" aria-label="Seleccionar invitada">
        <p guestDetails>Información de participación</p>
        <gtog-guest-invitation-status guestStatus status="OPENED" channel="LINK" />
        <button guestActions type="button">Acción de la pantalla</button>
      </li>
    </ul>
  `,
})
class GuestListHost {
  readonly guest = { name: '  Ángela Fernández de los Ríos  ', email: null, phoneE164: '+34612345678' };
}

describe('shared guest presentation', () => {
  it('renders identity and available contacts and leaves selection, details and actions to the caller', () => {
    const fixture = TestBed.createComponent(GuestListHost);
    fixture.detectChanges();
    const row = (fixture.nativeElement as HTMLElement).querySelector('ul > li')!;
    expect(row.classList.contains('selected')).toBe(true);
    expect(row.querySelector('.avatar')?.textContent).toBe('ÁF');
    expect(row.querySelector('.avatar')?.getAttribute('aria-hidden')).toBe('true');
    expect(row.textContent).toContain('Inscripción pública');
    expect(row.textContent).toContain('+34612345678');
    expect(row.textContent).not.toContain('Correo:');
    expect(row.querySelector('input[type=checkbox]')?.closest('.identity')).not.toBeNull();
    expect(row.querySelector('[guestDetails]')?.textContent).toBe('Información de participación');
    expect(row.querySelector('[data-status="OPENED"]')?.textContent).toBe('Enlace abierto');
    expect(row.querySelector('button')?.textContent).toBe('Acción de la pantalla');
  });

  it('folds accents and optionally matches a formatted phone while keeping absent contacts out of matches', () => {
    const guest = new GuestListHost().guest;
    expect(guestSearch(' ANGELA fernandez ')(guest)).toBe(true);
    expect(guestSearch('+34 (612) 345-678', true)(guest)).toBe(true);
    expect(guestSearch('+34 (612) 345-678')(guest)).toBe(false);
    expect(guestSearch('@example.invalid')(guest)).toBe(false);
  });
});
