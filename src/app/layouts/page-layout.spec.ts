import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PageLayout } from './page-layout';

@Component({
  imports: [PageLayout],
  template: `
    <gtog-page-layout [narrow]="true">
      <label for="sample">Correo de prueba</label>
      <input id="sample" type="email">
    </gtog-page-layout>
  `,
})
class PublicPageFixture {}

describe('PageLayout', () => {
  beforeEach(() => {
    localStorage.removeItem('gtog-theme');
  });

  afterEach(() => {
    localStorage.removeItem('gtog-theme');
    delete document.documentElement.dataset['theme'];
  });

  it('keeps the projected input and its value when the theme changes', () => {
    const fixture = TestBed.createComponent(PublicPageFixture);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const buttons = root.querySelectorAll<HTMLButtonElement>('button[aria-label="Tema oscuro"]');
    expect(buttons).toHaveLength(1);
    const moon = buttons[0];
    const input = root.querySelector<HTMLInputElement>('input')!;

    expect(moon.getAttribute('aria-pressed')).toBe('false');
    input.value = 'prueba@example.invalid';
    moon.click();
    fixture.detectChanges();

    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(moon.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('input')).toBe(input);
    expect(input.value).toBe('prueba@example.invalid');
    expect(localStorage.getItem('gtog-theme')).toBe('dark');
  });

  it('uses the official logo and renders no host navigation in the public layout', () => {
    const fixture = TestBed.createComponent(PublicPageFixture);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const logo = root.querySelector('header img');

    expect(logo?.getAttribute('src')).toBe('/brand/gtog-logo-oficial.png');
    expect(logo?.getAttribute('alt')).toBe('GTog — Get Together');
    expect(root.querySelector('main')?.classList.contains('narrow')).toBe(true);
    expect(root.querySelector('nav')).toBeNull();
  });
});
