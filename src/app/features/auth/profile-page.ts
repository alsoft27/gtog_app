import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { apiStatus, authErrorMessage } from '../../core/http/api-errors';
import { AuthLayout } from '../../layouts/auth-layout';
import { hostLinks } from '../../layouts/host-navigation';
import { AuthSession } from './auth-session';

@Component({
  imports: [AuthLayout],
  templateUrl: './profile-page.html',
  styleUrl: './auth-content.css',
})
export class ProfilePage {
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly user = this.session.user;
  protected readonly links = hostLinks;
  protected readonly pending = signal(false);
  protected readonly error = signal('');

  protected logout(): void {
    if (this.pending()) return;
    this.error.set('');
    this.pending.set(true);
    this.session.signOut().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pending.set(false)),
    ).subscribe({
      next: () => { void this.router.navigateByUrl('/login', { replaceUrl: true }); },
      error: (error: unknown) => {
        if (apiStatus(error) === 401) {
          this.session.expire();
        } else {
          this.error.set(authErrorMessage(error));
        }
      },
    });
  }
}
