import { DOCUMENT, Injectable, inject } from '@angular/core';

export type AuthLinkPath = '/verify-email' | '/reset-password';

@Injectable({ providedIn: 'root' })
export class AuthLink {
  private link: { path: AuthLinkPath; token: string } | undefined;
  private readonly view = inject(DOCUMENT).defaultView;

  constructor() {
    if (!this.view) return;
    const { pathname, hash } = this.view.location;
    if ((pathname !== '/verify-email' && pathname !== '/reset-password') || !hash) return;

    // Retirar el fragmento antes de que el Router lea la URL inicial.
    const token = this.removeFragment(pathname, hash.slice(1));
    if (token) this.link = { path: pathname, token };
  }

  take(path: AuthLinkPath): string | null {
    const link = this.link;
    this.link = undefined;
    return link?.path === path ? link.token : null;
  }

  removeFragment(path: AuthLinkPath, fragment: string): string | null {
    const view = this.view;
    if (view?.location.pathname === path && view.location.hash) {
      view.history.replaceState(view.history.state, '', path + view.location.search);
    }
    const tokens = new URLSearchParams(fragment).getAll('token');
    return tokens.length === 1 && tokens[0].trim() ? tokens[0] : null;
  }
}
