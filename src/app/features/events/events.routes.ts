import { inject } from '@angular/core';
import { Router, type CanActivateFn, type Routes } from '@angular/router';
import { AuthSession } from '../auth/auth-session';
import { requireSession } from '../auth/session-guard';
import { EventsLayout } from './events-layout';

const requireVerifiedEmail: CanActivateFn = () =>
  inject(AuthSession).user()?.emailVerified === true ||
  inject(Router).createUrlTree(['/profile'], { queryParams: { verificar: '1' } });

const eventDetail = () => import('./event-detail').then(({ EventDetail }) => EventDetail);

export const eventRoutes: Routes = [{
  path: '',
  component: EventsLayout,
  canActivateChild: [requireSession],
  children: [
    { path: '', pathMatch: 'full', loadComponent: () => import('./events-dashboard').then(({ EventsDashboard }) => EventsDashboard) },
    {
      path: 'new',
      canActivate: [requireVerifiedEmail],
      loadComponent: () => import('./event-creation-entry').then(({ EventCreationEntry }) => EventCreationEntry),
    },
    { path: ':id/edit-draft', data: { deferred: 'draft' }, loadComponent: eventDetail },
    { path: ':id/manage', data: { deferred: 'management' }, loadComponent: eventDetail },
    { path: ':id', loadComponent: eventDetail },
  ],
}];
