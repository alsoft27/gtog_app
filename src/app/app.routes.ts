import { type Routes } from '@angular/router';
import { requireSession } from './features/auth/session-guard';

const publicAccount = () => import('./features/auth/auth-page').then(({ AuthPage }) => AuthPage);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'profile' },
  { path: 'login', data: { view: 'login' }, loadComponent: publicAccount },
  { path: 'register', data: { view: 'register' }, loadComponent: publicAccount },
  { path: 'forgot-password', data: { view: 'forgot' }, loadComponent: publicAccount },
  { path: 'verify-email', data: { view: 'verify' }, loadComponent: publicAccount },
  { path: 'reset-password', data: { view: 'reset' }, loadComponent: publicAccount },
  {
    path: 'profile',
    canActivate: [requireSession],
    loadComponent: () => import('./features/auth/profile-page').then(({ ProfilePage }) => ProfilePage),
  },
  {
    path: '**',
    loadComponent: () => import('./unavailable-page').then(({ UnavailablePage }) => UnavailablePage),
  },
];
