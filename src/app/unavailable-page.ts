import { Component } from '@angular/core';
import { PageLayout } from './layouts/page-layout';

@Component({
  imports: [PageLayout],
  template: `
    <gtog-page-layout [narrow]="true">
      <section class="card">
        <h1>Página no disponible</h1>
        <p>Comprueba el enlace que has recibido.</p>
      </section>
    </gtog-page-layout>
  `,
})
export class UnavailablePage {}
