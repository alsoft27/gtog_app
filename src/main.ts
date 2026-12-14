import { inject, isDevMode, provideAppInitializer } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { App } from './app/app';
import { routes } from './app/app.routes';
import { runtimeConfiguration, startWithRuntimeConfiguration } from './app/core/config/runtime-configuration';
import { provideApiHttp } from './app/core/http/api-xsrf';
import { AuthLink } from './app/features/auth/auth-link';

void startWithRuntimeConfiguration(!isDevMode(), (configuration) => bootstrapApplication(App, {
  providers: [
    { provide: runtimeConfiguration, useValue: configuration },
    provideApiHttp(),
    provideRouter(routes),
    provideAppInitializer(() => { inject(AuthLink); }),
  ],
}), () => {
  const error = document.getElementById('startup-error');
  if (error) {
    error.hidden = false;
    error.querySelector('h1')?.focus();
  }
});
