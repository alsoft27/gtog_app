import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Theme } from '../theme/theme';

export interface HostLink {
  readonly path: string;
  readonly label: string;
  readonly icon: 'calendar' | 'plus' | 'user';
}

@Component({
  selector: 'gtog-page-layout',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive],
  templateUrl: './page-layout.html',
  styleUrl: './page-layout.css',
})
export class PageLayout {
  readonly hostLinks = input<readonly HostLink[]>([]);
  readonly narrow = input(false);

  protected readonly theme = inject(Theme);
  protected readonly dark = computed(() => this.theme.current() === 'dark');
}
