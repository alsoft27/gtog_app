import { inject } from '@angular/core';
import { Router, type CanActivateFn, type CanDeactivateFn, type Routes } from '@angular/router';
import { AuthSession } from '../auth/auth-session';
import { requireSession } from '../auth/session-guard';
import { EventsLayout } from './events-layout';
import { type EventCreation } from './creation/event-creation';
import { type EventFollowUp } from './follow-up/event-follow-up';
import { type EventManagement } from './management/event-management';

const requireVerifiedEmail: CanActivateFn = () =>
  inject(AuthSession).user()?.emailVerified === true ||
  inject(Router).createUrlTree(['/profile'], { queryParams: { verificar: '1' } });

const wizard = () => import('./creation/event-creation').then(({ EventCreation }) => EventCreation);
const canLeaveWizard: CanDeactivateFn<EventCreation> = (page) => page.canLeave();
const canLeaveManagement: CanDeactivateFn<EventManagement> = (page) => page.canLeave();
const canLeaveFollowUp: CanDeactivateFn<EventFollowUp> = (page) => page.canLeave();
const followUp = () => import('./follow-up/event-follow-up').then(({ EventFollowUp }) => EventFollowUp);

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
    { path: ':id/edit', data: { editPublished: true }, canDeactivate: [canLeaveWizard], loadComponent: wizard },
    {
      path: ':id/manage',
      canDeactivate: [canLeaveManagement],
      loadComponent: () => import('./management/event-management').then(({ EventManagement }) => EventManagement),
    },
    { path: ':id/tracking', loadComponent: followUp },
    { path: ':id/invitations', data: { view: 'invitations' }, canDeactivate: [canLeaveFollowUp], loadComponent: followUp },
    { path: ':id', loadComponent: eventDetail },
  ],
}];
