import { Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthLayout } from '../../src/app/layouts/auth-layout';

// Escenario visual. El formulario utiliza datos de prueba y se queda en el navegador.
@Component({
  imports: [AuthLayout, ReactiveFormsModule],
  template: `
    <gtog-auth-layout>
      <span class="eyebrow">Tu espacio GTog</span>
      <h2>¡Qué bien verte!</h2>
      <p>Inicia sesión para gestionar tus eventos.</p>

      <form [formGroup]="credentials" (ngSubmit)="showFeedback.set(true)">
        <div class="field">
          <label for="email">Correo electrónico</label>
          <input id="email" type="email" formControlName="email" placeholder="tu@email.com"
                 autocomplete="email" required>
        </div>
        <div class="field">
          <label for="password">Contraseña</label>
          <div class="password">
            <input id="password" [type]="passwordVisible() ? 'text' : 'password'"
                   formControlName="password" autocomplete="current-password" required>
            <button class="link" type="button" (click)="passwordVisible.update(negate)">
              {{ passwordVisible() ? 'Ocultar' : 'Mostrar' }}
            </button>
          </div>
        </div>
        <div class="recovery"><button class="link" type="button">¿Has olvidado tu contraseña?</button></div>
        <button class="primary" type="submit">Iniciar sesión</button>
      </form>

      @if (showFeedback()) {
        <p class="notice error" role="status">Formulario de prueba. No se ha enviado.</p>
      }
      <div class="bottom">¿Todavía no tienes cuenta? <button class="link" type="button">Crear cuenta</button></div>
    </gtog-auth-layout>
  `,
  styles: `
    .eyebrow { color: var(--primary); }
    .field { margin-block: 16px; }
    .field > label { margin-block-start: 0; }
    .password { display: flex; gap: 8px; }
    .password input { flex: 1; }
    .recovery { padding-inline-start: 12px; }
    .primary { inline-size: 100%; margin-block-start: 12px; }
    .bottom { margin-block-start: 15px; text-align: center; }
  `,
})
export class AccountFixture {
  protected readonly showFeedback = signal(false);
  protected readonly passwordVisible = signal(false);
  protected readonly negate = (value: boolean) => !value;
  protected readonly credentials = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
}
