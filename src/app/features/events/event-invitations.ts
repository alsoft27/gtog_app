export interface SavedGuest {
  readonly id: string;
  readonly name: string;
  readonly email: string | null;
  readonly phoneE164: string | null;
}

export type GuestContact = Pick<SavedGuest, 'name' | 'email' | 'phoneE164'>;

export const invitationStatuses = { NOT_SENT: 'Sin envío registrado', SENT: 'Enviada', OPENED: 'Enlace abierto' } as const;
export const deliveryChannels = { EMAIL: 'Correo', WHATSAPP: 'WhatsApp', TELEGRAM: 'Telegram', LINK: 'Enlace' } as const;
export type InvitationStatus = keyof typeof invitationStatuses;
export type DeliveryChannel = keyof typeof deliveryChannels;

export function isGuestList(value: unknown): value is SavedGuest[] {
  return Array.isArray(value) && value.every(isSavedGuest);
}

export function isSavedGuest(value: unknown): value is SavedGuest {
  if (typeof value !== 'object' || !value) return false;
  const guest = value as Partial<SavedGuest>;
  return typeof guest.id === 'string' && typeof guest.name === 'string' &&
    (guest.email === null || typeof guest.email === 'string') &&
    (guest.phoneE164 === null || typeof guest.phoneE164 === 'string');
}

export function toSavedGuest({ id, name, email, phoneE164 }: SavedGuest): SavedGuest {
  return { id, name, email, phoneE164 };
}

interface PublicInvitation { enabled: boolean; path: string | null }

export function safeInvitationPath(value: unknown): string | null {
  return typeof value === 'string' && /^\/r\/[\w-]+$/.test(value) ? value : null;
}

export function safePublicPath(value: unknown): string | null {
  return typeof value === 'string' && /^\/j\/[\w-]+$/.test(value) ? value : null;
}

export function isPublicInvitation(value: unknown): value is PublicInvitation {
  if (typeof value !== 'object' || !value) return false;
  const data = value as Partial<PublicInvitation>;
  return typeof data.enabled === 'boolean' && (data.path === null || safePublicPath(data.path) !== null);
}
