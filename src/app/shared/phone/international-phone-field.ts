import { booleanAttribute, Component, computed, forwardRef, input, signal } from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR, type ControlValueAccessor, type Validator } from '@angular/forms';
import { defaultPhoneRegion, findPhoneRegions, normalizePhone, parseInternationalPhone, phoneRegions } from './international-phone';

@Component({
  selector: 'gtog-international-phone',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => InternationalPhoneField), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => InternationalPhoneField), multi: true },
  ],
  template: `
    <div class="phone-fields">
      <div>
        <label [for]="fieldId() + '-country'">País y prefijo</label>
        <select #country [id]="fieldId() + '-country'" [disabled]="disabled()" [size]="query().trim() ? 5 : 1"
                (change)="choose(country.value)" (blur)="markTouched()">
          @for (option of countries(); track option.region) {
            <option [value]="option.region" [selected]="region().region === option.region">
              {{ option.flag }} {{ option.name }} ({{ option.prefix }})
            </option>
          }
        </select>
        <details>
          <summary>Buscar país o prefijo</summary>
          <label class="visually-hidden" [for]="fieldId() + '-search'">Buscar país o prefijo</label>
          <input #searchBox type="search" [id]="fieldId() + '-search'" placeholder="País o +34"
                 [disabled]="disabled()" [attr.aria-controls]="fieldId() + '-country'"
                 [value]="query()" (input)="query.set(searchBox.value)">
          @if (!matches().length) {
            <p class="muted" role="status">No hay coincidencias.</p>
          }
        </details>
      </div>
      <div>
        <label [for]="fieldId()">{{ label() }}</label>
        <input #telephone [id]="fieldId()" type="tel" inputmode="tel" autocomplete="tel-national"
               [value]="number()" [disabled]="disabled()"
               [required]="required()" [attr.aria-invalid]="invalid() && touched() ? 'true' : null"
               [attr.aria-describedby]="invalid() && touched() ? fieldId() + '-error' : null"
               (input)="enter(telephone.value)" (blur)="markTouched()">
        @if (invalid() && touched()) {
          <p class="field-error" [id]="fieldId() + '-error'">Revisa el número y el prefijo del país.</p>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .phone-fields { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0 16px; }
    details { margin-top: 7px; }
    summary { color: var(--primary); cursor: pointer; min-block-size: 28px; }
    summary:focus-visible { outline: 2px solid var(--primary); }
    details input { margin-top: 7px; }
    .muted { font-size: 12px; }
    @media (width > 560px) { .phone-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `,
})
export class InternationalPhoneField implements ControlValueAccessor, Validator {
  readonly fieldId = input.required<string>();
  readonly label = input('Teléfono');
  readonly required = input(false, { transform: booleanAttribute });

  protected readonly number = signal('');
  protected readonly region = signal(defaultPhoneRegion);
  protected readonly query = signal('');
  protected readonly disabled = signal(false);
  protected readonly touched = signal(false);
  protected readonly matches = computed(() => findPhoneRegions(this.query()));
  protected readonly countries = computed(() => {
    const current = this.region();
    const matches = this.matches();
    return matches.some(({ region }) => region === current.region) ? matches : [current, ...matches];
  });
  private readonly normalized = computed(() => normalizePhone(this.number(), this.region()));
  protected readonly invalid = computed(() => this.normalized() === null || (this.required() && !this.normalized()));
  private change = (_value: string) => {};
  private touch = () => {};

  writeValue(value: string | null): void {
    const parsed = parseInternationalPhone(value ?? '');
    this.region.set(parsed?.region ?? defaultPhoneRegion);
    this.number.set(parsed?.number ?? value ?? '');
    this.query.set('');
    this.touched.set(false);
  }

  registerOnChange(change: (value: string) => void): void { this.change = change; }
  registerOnTouched(touch: () => void): void { this.touch = touch; }
  setDisabledState(disabled: boolean): void { this.disabled.set(disabled); }

  validate() {
    if (this.normalized() === null) return { internationalPhone: true };
    return this.required() && !this.normalized() ? { required: true } : null;
  }

  protected choose(code: string): void {
    const selected = phoneRegions.find(({ region }) => region === code);
    if (!selected) return;
    this.region.set(selected);
    this.query.set('');
    this.emit();
  }

  protected enter(value: string): void {
    const parsed = parseInternationalPhone(value, this.region());
    if (parsed?.number) {
      this.region.set(parsed.region);
      this.number.set(parsed.number);
    } else {
      this.number.set(value);
    }
    this.emit();
  }

  protected markTouched(): void {
    this.touched.set(true);
    this.touch();
  }

  private emit(): void {
    this.change(this.normalized() ?? this.number());
  }
}
