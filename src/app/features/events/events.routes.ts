import { inject } from '@angular/core';
import { Router, type CanActivateFn, type CanDeactivateFn, type Routes } from '@angular/router';
import { AuthSession } from '../auth/auth-session';
import { requireSession } from '../auth/session-guard';
import { EventsLayout } from './events-layout';
import { type EventCreation } from './creation/event-creation';

const requireVerifiedEmail: CanActivateFn = () =>
  inject(AuthSession).user()?.emailVerified === true ||
  inject(Router).createUrlTree(['/profile'], { queryParams: { verificar: '1' } });

const wizard = () => import('./creation/event-creation').then(({ EventCreation }) => EventCreation);
const canLeaveWizard: CanDeactivateFn<EventCreation> = (page) => page.canLeave();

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
      canDeactivate: [canLeaveWizard],
      loadComponent: wizard,
    },
    { path: ':id/edit-draft', canDeactivate: [canLeaveWizard], loadComponent: wizard },
    { path: ':id/manage', data: { deferred: 'management' }, loadComponent: eventDetail },
    { path: ':id', loadComponent: eventDetail },
  ],
}];
