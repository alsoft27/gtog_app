import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators, type AbstractControl, type ValidatorFn } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, map, type Observable, type Subscription } from 'rxjs';
import { apiStatus, authErrorMessage, operationalErrorMessage } from '../../core/http/api-errors';
import { GuestLoginHandoff, guestResponsePath, sameGuestEmail, takeGuestLogin } from '../guest/guest-response-continuation';
import { AuthLayout } from '../../layouts/auth-layout';
import { AuthApi } from './auth-api';
import { AuthLink, type AuthLinkPath } from './auth-link';
import { AuthSession } from './auth-session';
import { PasswordField } from './password-field';

const passwordMinimum = 8;
const encoder = new TextEncoder();
const passwordByteLimit: ValidatorFn = (control) =>
  encoder.encode(control.value).length > 72 ? { passwordBytes: true } : null;
const passwordLimits = 'Utiliza al menos 8 caracteres y un máximo de 72 bytes UTF-8. Algunos caracteres, como los emojis, ocupan varios bytes.';
const activationNotice = 'Si corresponde, recibirás un enlace para activar tu cuenta. Revisa tu bandeja de entrada y el correo no deseado.';

const copy = {
  login: ['¡Qué bien verte!', 'Inicia sesión para gestionar tus eventos.'],
  register: ['Crea tu cuenta', 'Reúne a tu gente con GTog.'],
  registered: ['Revisa tu correo', activationNotice],
  resend: ['Solicita un enlace de activación', 'Introduce tu correo electrónico.'],
  resendDone: ['Solicitud recibida', activationNotice],
  forgot: ['Recupera tu contraseña', 'Introduce el correo asociado a tu cuenta.'],
  forgotDone: ['Solicitud recibida', 'Si existe una cuenta asociada a ese correo y procede el envío, recibirás instrucciones para recuperar la contraseña.'],
  verifyPreview: ['Activa tu cuenta', 'Consulta los datos del enlace de activación.'],
  verify: ['Activa tu cuenta', 'Establece tu contraseña para activar tu cuenta en GTog.'],
  verified: ['Cuenta activada', 'Ya puedes iniciar sesión con tu nueva contraseña.'],
  verifyInvalid: ['Enlace no válido', 'El enlace no es válido, ha caducado o ya se ha utilizado.'],
  reset: ['Elige una nueva contraseña', 'Confirma la nueva contraseña para recuperar el acceso a tu cuenta.'],
  resetDone: ['Contraseña actualizada', 'Tu contraseña se ha cambiado. Inicia sesión de nuevo para continuar.'],
  resetInvalid: ['Enlace no válido', 'El enlace no es válido, ha caducado o ya se ha utilizado.'],
  resetFailed: ['No se pudo actualizar la contraseña', 'Solicita otro enlace para volver a intentarlo.'],
} as const;

type View = keyof typeof copy;
type EntryView = 'login' | 'register' | 'resend' | 'forgot' | 'verify' | 'reset';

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
  protected readonly guestContinuation = signal(this.entry === 'login' ? takeGuestLogin(this.router) : null);
  protected readonly verificationEmail = signal('');
  private previewRequest?: Subscription;
  private token: string | null = this.linkPath ? this.authLink.take(this.linkPath) : null;

  protected readonly view = signal<View>(this.initialView());
  protected readonly text = computed(() => copy[this.view()]);
  protected readonly isSuccess = computed(() => ['verified', 'resetDone'].includes(this.view()));
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly sessionNotice = toSignal(this.route.queryParamMap.pipe(map((query) => query.get('sesion'))));
  protected readonly email = this.forms.control('', [Validators.required, Validators.email]);
  protected readonly credential = this.forms.control('', [Validators.required]);
  protected readonly newPassword = this.forms.control('', [Validators.required, Validators.minLength(passwordMinimum), passwordByteLimit]);
  protected readonly repeatPassword = this.forms.control('', [Validators.required]);
  protected readonly name = this.forms.control('', [Validators.required, Validators.pattern(/\S/)]);
  protected readonly passwordLimits = passwordLimits;

  constructor() {
    const email = this.guestContinuation()?.email;
    if (email) this.email.setValue(email);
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
        if (this.pending()) {
          if (this.view() !== 'verifyPreview') return;
          this.previewRequest?.unsubscribe();
        }
        this.token = token;
        this.error.set('');
        this.clearPasswords();
        this.show(this.initialView());
        if (this.entry === 'verify') this.previewVerification();
      });
    }
    if (this.entry === 'verify' && !this.pending()) this.previewVerification();
  }

  private initialView(): View {
    if (this.entry === 'verify') return this.token ? 'verifyPreview' : 'verifyInvalid';
    if (!this.token && this.entry === 'reset') return 'resetInvalid';
    return this.entry;
  }

  protected emailError() {
    if (!this.email.touched || this.email.valid) return undefined;
    return this.email.hasError('required') ? 'Introduce tu correo electrónico.' : 'Introduce un correo válido.';
  }

  protected passwordError(control: AbstractControl<string>) {
    if (!control.touched || control.valid) return undefined;
    if (control.hasError('passwordBytes')) return 'La contraseña supera los 72 bytes UTF-8. Acórtala y vuelve a intentarlo.';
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
      case 'resend': this.resend(); break;
      case 'forgot': this.forgot(); break;
      case 'verify': this.savePassword(true); break;
      case 'reset': this.savePassword(false); break;
    }
  }

  private login(): void {
    if (!this.validate(this.email, this.credential)) return;
    this.run(this.session.signIn({ email: this.email.value.trim(), password: this.credential.value }),
      (account) => {
        this.credential.reset();
        const draft = this.guestContinuation();
        if (draft?.email && !sameGuestEmail(draft.email, account.email)) {
          this.email.setValue(draft.email);
          this.error.set('Has iniciado sesión con otra cuenta. Usa la cuenta correspondiente para continuar tu respuesta.');
          this.focus('#email');
          return;
        }
        if (draft) {
          this.guestContinuation.set(null);
          void this.router.navigate(guestResponsePath(draft), { replaceUrl: true, info: draft.kind === 'wall' ? undefined : new GuestLoginHandoff(draft) });
        } else {
          void this.router.navigateByUrl('/events', { replaceUrl: true });
        }
      },
      (error) => {
        const operational = operationalErrorMessage(error);
        if (operational) return this.error.set(operational);
        this.credential.reset();
        this.error.set(apiStatus(error) === 401 ? 'Correo o contraseña incorrectos.' : authErrorMessage(error));
      },
    );
  }

  private register(): void {
    if (!this.validate(this.name, this.email)) return;
    this.run(this.api.register({ name: this.name.value.trim(), email: this.email.value.trim() }),
      () => this.show('registered'),
      (error) => this.error.set(apiStatus(error) === 422 ? 'Revisa el nombre y el correo electrónico.' : authErrorMessage(error)));
  }

  private resend(): void {
    if (!this.validate(this.email)) return;
    this.run(this.api.resend({ email: this.email.value.trim() }), () => this.show('resendDone'),
      (error) => this.error.set(apiStatus(error) === 422 ? 'Introduce un correo válido.' : authErrorMessage(error)));
  }

  private forgot(): void {
    if (!this.validate(this.email)) return;
    this.run(this.api.forgot({ email: this.email.value.trim() }), () => this.show('forgotDone'),
      (error) => this.error.set(apiStatus(error) === 422 ? 'Introduce un correo válido.' : authErrorMessage(error)));
  }

  protected previewVerification(): void {
    if (!this.token || this.pending()) return;
    this.error.set('');
    this.verificationEmail.set('');
    this.previewRequest = this.run(this.api.previewVerification(this.token), ({ name, email }) => {
      this.name.reset(name);
      this.verificationEmail.set(email);
      this.show('verify');
    }, (error) => {
      if (apiStatus(error) === 400) {
        this.token = null;
        this.show('verifyInvalid');
      } else {
        this.error.set(authErrorMessage(error));
      }
    });
  }

  private savePassword(activate: boolean): void {
    if (!this.token || !this.validate(...(activate ? [this.name] : []), this.newPassword, this.repeatPassword)) return;
    if (this.repeatError()) {
      this.focus('#repeat-password');
      return;
    }
    const body = { token: this.token, newPassword: this.newPassword.value };
    const request = activate
      ? this.api.verify({ ...body, name: this.name.value.trim(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' })
      : this.api.reset(body);
    this.run(request, () => {
      this.token = null;
      this.verificationEmail.set('');
      this.clearPasswords();
      if (!activate) this.session.clear();
      this.show(activate ? 'verified' : 'resetDone');
    }, (error) => {
      const status = apiStatus(error);
      if (status === 400 || (!activate && status === 500)) {
        this.token = null;
        this.clearPasswords();
        this.show(activate ? 'verifyInvalid' : status === 400 ? 'resetInvalid' : 'resetFailed');
      } else if (status === 422) {
        this.error.set(activate
          ? 'Revisa el nombre y la contraseña y comprueba la zona horaria de tu dispositivo. Puedes volver a intentarlo con este enlace.'
          : 'Revisa la contraseña. ' + passwordLimits);
      } else {
        this.error.set(authErrorMessage(error));
      }
    });
  }

  private clearPasswords(): void {
    this.newPassword.reset();
    this.repeatPassword.reset();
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

  private run<T>(request: Observable<T>, next: (value: T) => void, error: (failure: unknown) => void): Subscription {
    this.pending.set(true);
    return request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pending.set(false)),
    ).subscribe({ next, error });
  }
}
