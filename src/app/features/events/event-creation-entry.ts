import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  template: `
    <section class="card">
      <h1>Crear evento</h1>
      <p>La creación de eventos se incorporará en el siguiente bloque.</p>
      <a routerLink="/events">Volver a Mis eventos</a>
    </section>
  `,
})
export class EventCreationEntry {}
