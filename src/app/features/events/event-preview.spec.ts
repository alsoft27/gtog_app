import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { type EventResponse } from './event-model';
import { EventPreview } from './event-preview';

const fixed: EventResponse = {
  id: 'id-2', title: 'Encuentro', description: 'Tráete un libro', status: 'DRAFT',
  eventType: 'FIXED_DATE', modality: 'IN_PERSON', timeZone: 'Europe/Madrid',
  startDate: '2028-02-29', endDate: '2028-03-01', endTime: '00:00',
  responseOptions: [
    { id: 'yes', label: 'Asisto', countsAsAttendance: true }, { id: 'no', label: 'No asisto' },
  ],
  venue: { placeName: 'Biblioteca', address: 'Plaza Mayor 10', directions: 'Entrada lateral' },
};
const poll: EventResponse = {
  id: 'id/3', title: 'Consulta', status: 'DRAFT', eventType: 'DATE_POLL', modality: 'ONLINE',
  timeZone: 'America/Bogota', responseDeadline: '2028-02-20T23:00',
  onlineAccess: { platform: 'Jitsi', url: 'https://example.invalid/sala', linkVisibility: 'ON_CONFIRMATION' },
  responseOptions: [], publicInvitationEnabled: true,
  datePoll: { candidateDates: [
    { id: 'no-time', date: '2028-02-29', startTime: null },
    { id: 'midnight', date: '2028-03-01', startTime: '00:00' },
  ] },
};

describe('event preview', () => {
  it('shows a fixed schedule, physical location, choices and the empty guest state', () => {
    const fixture = TestBed.createComponent(EventPreview);
    fixture.componentRef.setInput('event', fixed);
    fixture.componentRef.setInput('guestState', { kind: 'loaded', value: [] });
    fixture.detectChanges();
    const view: HTMLElement = fixture.nativeElement;
    const [start, end] = [...view.querySelectorAll('dd')];
    expect(start.textContent).toBe('2028-02-29');
    expect(end.textContent).toBe('2028-03-01 · 00:00');
    expect(view.textContent).toContain('Tráete un libro');
    expect(view.textContent).toContain('Biblioteca');
    expect(view.textContent).toContain('Plaza Mayor 10');
    expect(view.textContent).toContain('Entrada lateral');
    expect(view.querySelectorAll('.option-list li')).toHaveLength(2);
    expect(view.textContent).toContain('Aún no hay invitados añadidos.');
    expect(view.textContent).toContain('Inscripción pública desactivada');
  });

  it('shows civil calendar days, a custom platform, the deadline and the server quota', () => {
    const fixture = TestBed.createComponent(EventPreview);
    fixture.componentRef.setInput('event', poll);
    fixture.componentRef.setInput('guestState', { kind: 'loaded', value: [] });
    fixture.componentRef.setInput('publicLimit', { kind: 'loading' });
    fixture.detectChanges();
    const view: HTMLElement = fixture.nativeElement;
    expect(view.textContent).toContain('Consultando el cupo por enlace');
    fixture.componentRef.setInput('publicLimit', { kind: 'loaded', value: 19 });
    fixture.detectChanges();
    const [withoutTime, withTime] = [...view.querySelectorAll('.candidate-list li')];
    expect(withoutTime.textContent).toContain('martes, 29 de febrero de 2028');
    expect(withoutTime.querySelector('.candidate-time')).toBeNull();
    expect(withTime.textContent).toContain('miércoles, 1 de marzo de 2028');
    expect(withTime.querySelector('.candidate-time')?.textContent).toContain('00:00');
    expect(view.querySelector('gtog-platform-identity')?.textContent).toContain('Jitsi');
    expect(view.textContent).toContain('https://example.invalid/sala');
    expect(view.textContent).toContain('Enlace visible al confirmar asistencia');
    expect(view.textContent).toContain('2028-02-20 · 23:00');
    expect(view.textContent).toContain('19 invitados');
    expect(view.querySelector('a')).toBeNull();
  });

  it('limits the initial guest list and expands the same persisted entries without duplicates', () => {
    const fixture = TestBed.createComponent(EventPreview);
    fixture.componentRef.setInput('event', fixed);
    const guests = Array.from({ length: 6 }, (_, index) => ({
      id: 'guest-' + index, name: 'Ana Pérez ' + index,
      email: index % 2 ? null : 'ana@example.invalid', phoneE164: index % 2 ? '+34600000000' : null,
    }));
    fixture.componentRef.setInput('guestState', { kind: 'loaded', value: guests });
    fixture.detectChanges();
    const view: HTMLElement = fixture.nativeElement;
    expect(view.querySelector('.count')?.textContent).toBe('6');
    expect(view.querySelectorAll('.guest')).toHaveLength(5);
    expect(view.querySelector('.avatar')?.textContent).toBe('AP');
    expect(view.textContent).toContain('ana@example.invalid');
    expect(view.textContent).toContain('+34600000000');
    const toggle = view.querySelector<HTMLButtonElement>('[aria-controls="review-guest-list"]')!;
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const names = [...view.querySelectorAll('.guest strong')].map((element) => element.textContent);
    expect(new Set(names).size).toBe(6);
    toggle.click();
    fixture.detectChanges();
    expect(view.querySelectorAll('.guest')).toHaveLength(5);
  });

  it('handles an unavailable quota without displaying a default number', () => {
    const fixture = TestBed.createComponent(EventPreview);
    fixture.componentRef.setInput('event', poll);
    fixture.componentRef.setInput('guestState', { kind: 'loaded', value: [] });
    fixture.componentRef.setInput('publicLimit', { kind: 'error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No se pudo consultar el cupo por enlace.');
    expect(fixture.nativeElement.textContent).not.toContain('Cupo máximo por enlace');
  });
});
