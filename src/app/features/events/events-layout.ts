import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { hostLinks } from '../../layouts/host-navigation';
import { PageLayout } from '../../layouts/page-layout';

@Component({
  imports: [PageLayout, RouterOutlet],
  template: '<gtog-page-layout [hostLinks]="links"><router-outlet /></gtog-page-layout>',
})
export class EventsLayout {
  protected readonly links = hostLinks;
}
