import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators, type AbstractControl } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, finalize, map, of, type Observable } from 'rxjs';
import { apiStatus, authErrorMessage } from '../../core/http/api-errors';
import { AuthLayout } from '../../layouts/auth-layout';
import { AuthApi } from './auth-api';
import { AuthLink, type AuthLinkPath } from './auth-link';
import { AuthSession } from './auth-session';
import { PasswordField } from './password-field';

const passwordMinimum = 8;
const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const timeZones = [...new Set([localZone, 'UTC', ...Intl.supportedValuesOf('timeZone')])];

const copy = {
  login: ['¡Qué bien verte!', 'Inicia sesión para gestionar tus eventos.'],
  register: ['Crea tu cuenta', 'Reúne a tu gente con GTog.'],
  registered: ['Revisa tu correo', 'Tu cuenta se ha creado correctamente.'],
  registeredVerified: ['Cuenta creada', 'Tu correo ya está verificado.'],
  forgot: ['Recupera tu contraseña', 'Introduce el correo asociado a tu cuenta.'],
  forgotDone: ['Solicitud recibida', 'Si existe una cuenta asociada a ese correo y procede el envío, recibirás instrucciones para recuperar la contraseña.'],
  verify: ['Verificar correo', 'Confirma tu dirección para poder crear eventos.'],
  verified: ['Correo verificado', 'Ya puedes crear eventos en GTog.'],
  verifyInvalid: ['Enlace no válido', 'El enlace no es válido, ha caducado o ya se ha utilizado.'],
  reset: ['Elige una nueva contraseña', 'Utiliza al menos 8 caracteres.'],
  resetDone: ['Contraseña actualizada', 'Tu contraseña se ha cambiado. Inicia sesión de nuevo para continuar.'],
  resetInvalid: ['Enlace no válido', 'El enlace no es válido, ha caducado o ya se ha utilizado.'],
  resetFailed: ['No se pudo actualizar la contraseña', 'Solicita otro enlace para volver a intentarlo.'],
} as const;

type View = keyof typeof copy;
type EntryView = 'login' | 'register' | 'forgot' | 'verify' | 'reset';

@Component({
  imports: [NgTemplateOutlet, AuthLayout, PasswordField, ReactiveFormsModule, RouterLink],
  templateUrl: './auth-page.html',
  styleUrl: './auth-content.css',
})
export class AuthPage {
  private readonly api = inject(AuthApi);
  private readonly session = inject(AuthSession);
  private readonly authLink = inject(AuthLink);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly forms = inject(FormBuilder).nonNullable;
  private readonly entry = this.route.snapshot.data['view'] as EntryView;
  private readonly linkPath: AuthLinkPath | null = this.entry === 'verify' ? '/verify-email'
    : this.entry === 'reset' ? '/reset-password' : null;
  private token: string | null = this.linkPath ? this.authLink.take(this.linkPath) : null;

  protected readonly view = signal<View>(this.initialView());
  protected readonly text = computed(() => copy[this.view()]);
  protected readonly isSuccess = computed(() => ['verified', 'resetDone'].includes(this.view()));
  protected readonly user = this.session.user;
  protected readonly pending = signal(false);
  protected readonly checkingSession = signal(false);
  protected readonly error = signal('');
  protected readonly sessionNotice = toSignal(this.route.queryParamMap.pipe(map((query) => query.get('sesion'))));
  protected readonly email = this.forms.control('', [Validators.required, Validators.email]);
  protected readonly credential = this.forms.control('', [Validators.required]);
  protected readonly newPassword = this.forms.control('', [Validators.required, Validators.minLength(passwordMinimum)]);
  protected readonly repeatPassword = this.forms.control('', [Validators.required]);
  protected readonly name = this.forms.control('', [Validators.required, Validators.pattern(/\S/)]);
  protected readonly zone = this.forms.control(localZone || 'UTC', [Validators.required]);
  protected readonly timeZones = timeZones;

  constructor() {
    if (this.linkPath) {
      const path = this.linkPath;
      this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((fragment) => {
        if (!fragment) return;
        const token = this.authLink.removeFragment(path, fragment);
        queueMicrotask(() => {
          if (!this.destroyRef.destroyed) {
            void this.router.navigate([], {
              relativeTo: this.route, queryParamsHandling: 'preserve', replaceUrl: true,
            });
          }
        });
        if (this.pending()) return;
        this.token = token;
        this.error.set('');
        this.clearPasswords();
        this.show(this.initialView());
      });
    }
    if (this.view() === 'verifyInvalid') this.refreshAfterVerification();
  }

  private initialView(): View {
    if (!this.token && this.entry === 'verify') return 'verifyInvalid';
    if (!this.token && this.entry === 'reset') return 'resetInvalid';
    return this.entry;
  }

  protected emailError() {
    if (!this.email.touched || this.email.valid) return undefined;
    return this.email.hasError('required') ? 'Introduce tu correo electrónico.' : 'Introduce un correo válido.';
  }

  protected passwordError(control: AbstractControl<string>) {
    if (!control.touched || control.valid) return undefined;
    return control.hasError('required') ? 'Introduce la contraseña.' : 'Utiliza al menos 8 caracteres.';
  }

  protected repeatError() {
    if (!this.repeatPassword.touched) return undefined;
    if (this.repeatPassword.invalid) return 'Repite la contraseña.';
    return this.repeatPassword.value !== this.newPassword.value ? 'Las contraseñas no coinciden.' : undefined;
  }

  protected submit(): void {
    if (this.pending()) return;
    this.error.set('');
    switch (this.view()) {
      case 'login': this.login(); break;
      case 'register': this.register(); break;
      case 'forgot': this.forgot(); break;
      case 'verify': this.verify(); break;
      case 'reset': this.reset(); break;
    }
  }

  private login(): void {
    if (!this.validate(this.email, this.credential)) return;
    this.run(this.session.signIn({ email: this.email.value.trim(), password: this.credential.value }),
      () => {
        this.credential.reset();
        void this.router.navigateByUrl('/profile', { replaceUrl: true });
      },
      (error) => {
        this.credential.reset();
        this.error.set(apiStatus(error) === 401 ? 'Correo o contraseña incorrectos.' : authErrorMessage(error));
      },
    );
  }

  private register(): void {
    if (!this.validate(this.name, this.email, this.newPassword, this.zone)) return;
    this.run(this.api.register({
      name: this.name.value.trim(),
      email: this.email.value.trim(),
      rawPassword: this.newPassword.value,
      timeZone: this.zone.value,
    }), (account) => {
      this.newPassword.reset();
      this.show(account.emailVerified ? 'registeredVerified' : 'registered');
    }, (error) => {
      this.newPassword.reset();
      switch (apiStatus(error)) {
        case 409: this.error.set('Ya existe una cuenta con ese correo.'); break;
        case 422: this.error.set('Revisa el nombre, el correo, la contraseña y la zona horaria.'); break;
        default: this.error.set(authErrorMessage(error));
      }
    });
  }

  private forgot(): void {
    if (!this.validate(this.email)) return;
    this.run(this.api.forgot({ email: this.email.value.trim() }), () => this.show('forgotDone'),
      (error) => this.error.set(apiStatus(error) === 422 ? 'Introduce un correo válido.' : authErrorMessage(error)));
  }

  private verify(): void {
    if (!this.token) return;
    this.run(this.api.verify({ token: this.token }), () => {
      this.token = null;
      this.show('verified');
      this.refreshAfterVerification();
    }, (error) => {
      if (apiStatus(error) === 400) {
        this.token = null;
        this.show('verifyInvalid');
        this.refreshAfterVerification();
      } else {
        this.error.set(authErrorMessage(error));
      }
    });
  }

  private reset(): void {
    if (!this.token || !this.validate(this.newPassword, this.repeatPassword)) return;
    if (this.repeatError()) {
      this.focus('#repeat-password');
      return;
    }
    this.run(this.api.reset({ token: this.token, newPassword: this.newPassword.value }), () => {
      this.token = null;
      this.clearPasswords();
      this.session.clear();
      this.show('resetDone');
    }, (error) => {
      this.clearPasswords();
      switch (apiStatus(error)) {
        case 400:
          this.token = null;
          this.show('resetInvalid');
          break;
        case 500:
          this.token = null;
          this.show('resetFailed');
          break;
        case 422:
          this.error.set('Utiliza al menos 8 caracteres.');
          break;
        default:
          this.error.set(authErrorMessage(error));
      }
    });
  }

  private clearPasswords(): void {
    this.newPassword.reset();
    this.repeatPassword.reset();
  }

  private refreshAfterVerification(): void {
    this.checkingSession.set(true);
    this.session.refresh().pipe(
      catchError(() => {
        this.error.set('No se pudo comprobar tu sesión. Puedes volver a iniciar sesión.');
        return of(null);
      }),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.checkingSession.set(false)),
    ).subscribe();
  }

  private validate(...controls: AbstractControl<string>[]): boolean {
    controls.forEach((control) => control.markAsTouched());
    if (controls.every((control) => control.valid)) return true;
    this.focus('form [aria-invalid="true"]');
    return false;
  }

  private show(view: View): void {
    this.view.set(view);
    this.focus('h2');
  }

  private focus(selector: string): void {
    afterNextRender(
      { write: () => this.element.nativeElement.querySelector<HTMLElement>(selector)?.focus() },
      { injector: this.injector },
    );
  }

  private run<T>(request: Observable<T>, next: (value: T) => void, error: (failure: unknown) => void): void {
    this.pending.set(true);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pending.set(false)),
    ).subscribe({ next, error });
  }
}
