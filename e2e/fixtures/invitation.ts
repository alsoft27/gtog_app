import { Component } from '@angular/core';
import { PageLayout } from '../../src/app/layouts/page-layout';

// Escenario de prueba accesible por URL directa, con un token ficticio.
@Component({
  imports: [PageLayout],
  template: `
    <gtog-page-layout [narrow]="true">
      <section class="card">
        <h1>Invitación no disponible</h1>
        <p>Comprueba el enlace que has recibido.</p>
      </section>
    </gtog-page-layout>
  `,
  styles: 'h1 { margin: 12px 0; }',
})
export class InvitationFixture {}
