import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PlatformField } from './platform-field';
import { knownPlatform, PlatformIdentity } from './platform-identity';

describe('online platform field', () => {
  it('starts empty and restores both known and custom names as strings', () => {
    const fixture = TestBed.createComponent(PlatformField);
    fixture.componentRef.setInput('fieldId', 'platform');
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const selected = () => root.querySelector('label:has(input:checked)')?.textContent;
    expect(selected()).toBeUndefined();

    fixture.componentRef.setInput('value', 'Microsoft Teams');
    fixture.detectChanges();
    expect(selected()).toContain('Microsoft Teams');

    fixture.componentRef.setInput('value', 'Jitsi');
    fixture.detectChanges();
    expect(selected()).toContain('Otra plataforma');
    const name = root.querySelector<HTMLInputElement>('#platform-name')!;
    expect(name.value).toBe('Jitsi');
    name.value = 'Sala cooperativa';
    name.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.value()).toBe('Sala cooperativa');
  });

  it.each([
    [' Google Meet ', 'meet'], ['MICROSOFT TEAMS', 'teams'], ['Zoom', 'zoom'],
    ['Webex', 'webex'], ['Discord', 'discord'],
  ])('matches %s to the branded icon identifier %s', (name, id) => {
    expect(knownPlatform(name)?.id).toBe(id);
  });

  it('uses the neutral local icon for custom and known platforms without brand artwork', () => {
    const fixture = TestBed.createComponent(PlatformIdentity);
    fixture.componentRef.setInput('name', 'Jitsi');
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).toContain('Jitsi');
    expect(root.querySelector('img')?.getAttribute('src')).toBe('brand/platforms/other.svg');
    expect(root.querySelector('img')?.getAttribute('alt')).toBe('');

    fixture.componentRef.setInput('name', 'Zoom');
    fixture.detectChanges();
    expect(root.textContent).toContain('Zoom');
    expect(root.querySelector('img')?.getAttribute('src')).toBe('brand/platforms/other.svg');
  });
});
