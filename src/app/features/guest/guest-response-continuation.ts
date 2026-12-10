import { type Router } from '@angular/router';
import { type ResponseSelection } from './guest-model';

export type GuestResponseDraft = {
  readonly kind: 'join' | 'invitation';
  readonly token: string;
  readonly selection: ResponseSelection;
  readonly email?: string;
};

type GuestLoginDraft = GuestResponseDraft | { readonly kind: 'wall'; readonly token: string; readonly email?: never };

// Navigation info is in memory. Empty the handoff so Router history retains no draft.
export class GuestLoginHandoff {
  constructor(private draft: GuestLoginDraft | null) {}

  take(): GuestLoginDraft | null {
    const draft = this.draft;
    this.draft = null;
    return draft;
  }
}

export function takeGuestLogin(router: Router): GuestLoginDraft | null {
  const info: unknown = router.currentNavigation()?.extras.info;
  return info instanceof GuestLoginHandoff ? info.take() : null;
}

export function guestResponsePath(draft: GuestLoginDraft): string[] {
  return [draft.kind === 'join' ? '/j' : '/r', draft.token];
}

export function takeGuestResponse(router: Router): GuestResponseDraft | null {
  const draft = takeGuestLogin(router);
  return draft?.kind === 'wall' ? null : draft;
}

export function sameGuestEmail(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}
