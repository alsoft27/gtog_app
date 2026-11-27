import { inject, provideAppInitializer } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { App } from './app/app';
import { routes } from './app/app.routes';
import { provideApiHttp } from './app/core/http/api-xsrf';
import { AuthLink } from './app/features/auth/auth-link';

void bootstrapApplication(App, {
  providers: [
    provideApiHttp(),
    provideRouter(routes),
    provideAppInitializer(() => { inject(AuthLink); }),
  ],
});
