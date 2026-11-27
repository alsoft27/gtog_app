import { Component, input } from '@angular/core';
import { PageLayout, type HostLink } from './page-layout';

@Component({
  selector: 'gtog-auth-layout',
  imports: [PageLayout],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css',
})
export class AuthLayout {
  readonly hostLinks = input<readonly HostLink[]>([]);
}
