import { Component, computed, input, model, signal } from '@angular/core';
import { knownPlatform, platforms, PlatformIdentity } from './platform-identity';

@Component({
  selector: 'gtog-platform-field',
  imports: [PlatformIdentity],
  template: `
    <fieldset class="platforms">
      <legend>Plataforma</legend>
      <div class="choices">
        @for (platform of choices; track platform.id) {
          <label class="choice">
            <input type="radio" [name]="fieldId()" [checked]="selection() === platform.id"
                   (change)="select(platform)">
            <gtog-platform-identity [name]="platform.name" />
          </label>
        }
      </div>
      @if (selection() === 'other') {
        <label [for]="fieldId() + '-name'">Nombre de la plataforma</label>
        <input #custom [id]="fieldId() + '-name'" [value]="value()" required
               (input)="setCustom(custom.value)">
      }
    </fieldset>
  `,
  styles: `
    .platforms { padding: 0; margin: 16px 0 0; border: 0; min-inline-size: 0; }
    legend { padding: 0; margin-block-end: 7px; font-size: 13px; font-weight: 700; }
    .choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .choice {
      position: relative; display: flex; align-items: center; gap: 7px; min-block-size: 44px; padding: 6px;
      margin: 0; border: 1px solid var(--border); border-radius: 10px; cursor: pointer; font-size: 12px;
    }
    .choice:has(:checked) { border-color: var(--primary); background: var(--soft); }
    .choice:has(input:enabled):not(:has(input:checked)) { border-color: var(--field-border); }
    .choice:has(:focus-visible) { outline: 2px solid var(--primary); outline-offset: 2px; }
    .choice input { position: absolute; opacity: 0; width: 1px; min-height: 1px; }
  `,
})
export class PlatformField {
  readonly fieldId = input.required<string>();
  readonly value = model('');
  protected readonly choices = platforms;
  private readonly custom = signal<string | null>(null);

  protected readonly selection = computed(() => {
    if (this.custom() === this.value()) return 'other';
    const value = this.value().trim();
    if (!value) return null;
    return knownPlatform(value)?.id ?? 'other';
  });

  protected select(platform: typeof platforms[number]): void {
    if (platform.id === 'other') {
      this.setCustom('');
      return;
    }
    this.custom.set(null);
    this.value.set(platform.name);
  }

  protected setCustom(value: string): void {
    this.custom.set(value);
    this.value.set(value);
  }
}
