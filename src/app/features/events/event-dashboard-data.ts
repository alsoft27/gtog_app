import { isSavedGuest, toSavedGuest, type SavedGuest } from './event-invitations';

export interface ManagedGuest extends SavedGuest {
  readonly source: 'HOST' | 'PUBLIC_LINK';
  readonly answered: boolean;
}

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function recordedEmailInvitations(value: unknown): ReadonlyMap<string, string> {
  const { guests } = record(value);
  if (!Array.isArray(guests)) throw new Error('Respuesta de seguimiento inesperada');
  const sent = new Map<string, string>();
  for (const guest of guests) {
    const { id, email, deliveryChannel, invitationStatus } = record(guest);
    if (typeof id === 'string' && typeof email === 'string' && deliveryChannel === 'EMAIL' &&
      (invitationStatus === 'SENT' || invitationStatus === 'OPENED')) {
      sent.set(id, email);
    }
  }
  return sent;
}

export function managementData(value: unknown) {
  const { guests, byOption, publicInvitation } = record(value);
  const { enabled, joined, limit, open } = record(publicInvitation);
  if (!Array.isArray(guests) || !Array.isArray(byOption) ||
      typeof enabled !== 'boolean' || !count(joined) || !count(limit) || typeof open !== 'boolean') {
    throw new Error('Respuesta de gestión inesperada');
  }

  const rows = guests.map((value: unknown): ManagedGuest => {
    const { source, answered } = record(value);
    if (!isSavedGuest(value) || (source !== 'HOST' && source !== 'PUBLIC_LINK') || typeof answered !== 'boolean') {
      throw new Error('Respuesta de invitados inesperada');
    }
    return { ...toSavedGuest(value), source, answered };
  });
  const usedOptions = new Set<string>();
  for (const option of byOption) {
    const { optionId, count: answers } = record(option);
    if (typeof optionId !== 'string' || !count(answers)) throw new Error('Respuesta de opciones inesperada');
    if (answers > 0) usedOptions.add(optionId);
  }
  return { guests: rows, usedOptions, registration: { enabled, joined, limit, open } };
}
