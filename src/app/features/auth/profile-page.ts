import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, type Observable } from 'rxjs';
import { apiStatus, authErrorMessage } from '../../core/http/api-errors';
import { AuthLayout } from '../../layouts/auth-layout';
import { AuthApi } from './auth-api';
import { AuthSession } from './auth-session';

@Component({
  imports: [AuthLayout],
  templateUrl: './profile-page.html',
  styleUrl: './auth-content.css',
})
export class ProfilePage {
  private readonly api = inject(AuthApi);
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly user = this.session.user;
  protected readonly showingVerification = signal(
    inject(ActivatedRoute).snapshot.queryParamMap.get('verificar') === '1',
  );
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly verificationRequested = signal(false);

  protected resend(): void {
    if (this.user()?.emailVerified !== false) return;
    this.run(this.api.resend(), () => this.verificationRequested.set(true));
  }

  protected logout(): void {
    this.run(this.session.signOut(), () => {
      void this.router.navigateByUrl('/login', { replaceUrl: true });
    });
  }

  private run(request: Observable<void>, next: () => void): void {
    if (this.pending()) return;
    this.error.set('');
    this.pending.set(true);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pending.set(false)),
    ).subscribe({
      next,
      error: (error: unknown) => {
        if (apiStatus(error) === 401) {
          this.session.clear();
          void this.router.navigate(['/login'], { queryParams: { sesion: 'caducada' }, replaceUrl: true });
        } else {
          this.error.set(authErrorMessage(error));
        }
      },
    });
  }
}
