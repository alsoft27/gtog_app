import { Component, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'gtog-password-field',
  imports: [ReactiveFormsModule],
  template: `
    <div class="field">
      <label [for]="fieldId()">{{ label() }}</label>
      <div class="password">
        <input [id]="fieldId()" [type]="visible() ? 'text' : 'password'" [formControl]="control()"
               [attr.autocomplete]="autocomplete()" required
               [attr.aria-invalid]="invalid() || null"
               [attr.aria-describedby]="invalid() ? fieldId() + '-error' : null">
        <button class="link" type="button" [attr.aria-controls]="fieldId()"
                [attr.aria-label]="(visible() ? 'Ocultar ' : 'Mostrar ') + label().toLowerCase()"
                (click)="visible.set(!visible())">
          {{ visible() ? 'Ocultar' : 'Mostrar' }}
        </button>
      </div>
      @if (invalid()) {
        <p class="field-error" [id]="fieldId() + '-error'">{{ invalid() }}</p>
      }
    </div>
  `,
  styles: `
    .field { margin-block: 16px; }
    .password { display: flex; gap: 8px; }
    .password input { flex: 1; }
  `,
})
export class PasswordField {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly autocomplete = input<'current-password' | 'new-password'>('new-password');
  readonly invalid = input<string>();
  protected readonly visible = signal(false);
}
