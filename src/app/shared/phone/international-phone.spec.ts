import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { InternationalPhoneField } from './international-phone-field';
import { defaultPhoneRegion, findPhoneRegions, normalizePhone, parseInternationalPhone, phoneRegions } from './international-phone';

@Component({
  imports: [ReactiveFormsModule, InternationalPhoneField],
  template: '<gtog-international-phone fieldId="phone" [formControl]="phone" />',
})
class PhoneFixture {
  readonly phone = new FormControl('', { nonNullable: true });
}

const byRegion = (country: string) => phoneRegions.find(({ region }) => region === country)!;

describe('international telephone', () => {
  it('contains the source regions and finds names or international prefixes', () => {
    expect(phoneRegions).toHaveLength(245);
    expect(defaultPhoneRegion).toMatchObject({ region: 'ES', prefix: '+34', flag: '🇪🇸' });
    expect(findPhoneRegions('mexico')).toContain(byRegion('MX'));
    expect(findPhoneRegions('+57')).toContain(byRegion('CO'));
    expect(findPhoneRegions('Colombia')).toContain(byRegion('CO'));
    expect(findPhoneRegions('+44')).toContain(byRegion('GB'));
  });

  it('normalizes national and pasted international numbers without repeating their prefix', () => {
    expect(normalizePhone('600 123 456', defaultPhoneRegion)).toBe('+34600123456');
    expect(normalizePhone('34 600 123 456', defaultPhoneRegion)).toBe('+34600123456');
    expect(normalizePhone('0034 600 123 456', defaultPhoneRegion)).toBe('+34600123456');
    expect(normalizePhone('+57 300 123 4567', defaultPhoneRegion)).toBe('+573001234567');
    expect(normalizePhone('+1 202 555 0123', defaultPhoneRegion)).toBe('+12025550123');
    expect(normalizePhone('  ', defaultPhoneRegion)).toBe('');
    expect(normalizePhone('+34', defaultPhoneRegion)).toBe('');
    expect(normalizePhone('tel:600xxx', defaultPhoneRegion)).toBeNull();
  });

  it('handles national trunk prefixes and preserves significant Italian zeroes', () => {
    expect(normalizePhone('06 12 34 56 78', byRegion('FR'))).toBe('+33612345678');
    expect(normalizePhone('020 7946 0018', byRegion('GB'))).toBe('+442079460018');
    expect(normalizePhone('02 3661 8300', byRegion('IT'))).toBe('+390236618300');
    expect(parseInternationalPhone('+442079460018')).toMatchObject({ region: { region: 'GB' }, number: '2079460018' });
  });

  it('preserves a restored prefix, normalizes pasted input and keeps the form optional', () => {
    const fixture = TestBed.createComponent(PhoneFixture);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const field = root.querySelector<HTMLInputElement>('#phone')!;
    const country = root.querySelector<HTMLSelectElement>('#phone-country')!;
    const form = fixture.componentInstance.phone;
    expect(country.value).toBe('ES');
    expect(form.valid).toBe(true);
    form.setValue('+442079460018');
    fixture.detectChanges();
    expect(country.value).toBe('GB');
    expect(field.value).toBe('2079460018');

    field.value = '+57 300 123 4567';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(country.value).toBe('CO');
    expect(form.value).toBe('+573001234567');

    country.value = 'MX';
    country.dispatchEvent(new Event('change'));
    field.value = '55 1234 5678';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(form.value).toBe('+525512345678');

    field.value = '';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(form.value).toBe('');
    expect(form.valid).toBe(true);
  });
});
