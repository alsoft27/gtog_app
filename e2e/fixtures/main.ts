import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { RouterOutlet, provideRouter } from '@angular/router';

@Component({
  selector: 'gtog-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class VisualFixtureApp {}

void bootstrapApplication(VisualFixtureApp, {
  providers: [provideRouter([
    { path: '', pathMatch: 'full', redirectTo: '__pruebas/cuenta' },
    {
      path: '__pruebas/cuenta',
      loadComponent: () => import('./account').then(({ AccountFixture }) => AccountFixture),
    },
    {
      path: '__pruebas/anfitrion/:section',
      loadComponent: () => import('./host').then(({ HostFixture }) => HostFixture),
    },
    {
      path: '__pruebas/invitacion/:token',
      loadComponent: () => import('./invitation').then(({ InvitationFixture }) => InvitationFixture),
    },
  ])],
});
