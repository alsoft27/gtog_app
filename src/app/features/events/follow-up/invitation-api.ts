import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, throwError } from 'rxjs';
import { apiStatus } from '../../../core/http/api-errors';
import { AuthSession } from '../../auth/auth-session';
import { count, record } from '../event-dashboard-data';
import { eventsUrl } from '../events-api';
import { instant } from './follow-up-data';

const reasons: Readonly<Record<string, string>> = {
  NO_EMAIL: 'No hay correo de contacto.',
  ALREADY_ANSWERED: 'Ya ha respondido.',
  THROTTLED: 'El servidor aún no permite reenviar el correo.',
  LIMIT_REACHED: 'Se alcanzó el límite de envíos para este invitado.',
  DAILY_LIMIT: 'Se alcanzó el límite diario de correos.',
  PROVIDER_UNAVAILABLE: 'Proveedor temporalmente no disponible.',
  UNVERIFIED_CONTACT: 'El contacto procede de una inscripción pública.',
  OPERATION_DISABLED: 'El envío de correo está suspendido temporalmente. Vuelve a intentarlo más tarde.',
  RECIPIENT_REJECTED: 'El proveedor rechazó el destinatario.',
  INVALID_RECIPIENT: 'El destinatario no es válido.',
  EMAIL_NOT_CONFIGURED: 'El servicio de correo no está configurado.',
  NO_PHONE: 'No hay teléfono de contacto.',
  INVALID_PHONE: 'El teléfono no es válido.',
  MESSAGE_TOO_LONG: 'El mensaje supera la longitud admitida para WhatsApp.',
};

const declarations = {
  MARKED: 'Envío declarado por el anfitrión.',
  ALREADY_SENT: 'Ya constaba un envío.',
  ALREADY_OPENED: 'El enlace ya estaba abierto y constaba un envío.',
  NOT_FOUND: 'El invitado ya no está en el evento.',
  NO_PHONE: 'El invitado ya no tiene teléfono.',
} as const;

export interface PreparedMessage {
  readonly id: string;
  readonly url: string;
  readonly message: string;
}

function unexpected(): never {
  throw new Error('Respuesta de convocatoria inesperada');
}

function messageFor(code: unknown): string {
  return typeof code === 'string' && Object.hasOwn(reasons, code) ? reasons[code] : 'El servidor no proporcionó un motivo reconocido.';
}

export function safeWhatsAppUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000) return null;
  try {
    const url = new URL(value);
    return url.origin === 'https://wa.me' && !url.username && !url.password && !url.hash &&
      /^\/[1-9]\d{1,14}$/.test(url.pathname) && url.searchParams.has('text') ? value : null;
  } catch {
    return null;
  }
}

function results(value: unknown, ids: readonly string[]) {
  const rows = record(value)['results'];
  const remaining = new Set(ids);
  if (!Array.isArray(rows) || rows.length !== ids.length || ids.length !== remaining.size) unexpected();
  return rows.map((value: unknown) => {
    const row = record(value);
    const id = row['guestId'];
    if (typeof id !== 'string' || !remaining.delete(id)) unexpected();
    return { id, row };
  });
}

function emailResult(value: unknown, ids: readonly string[]) {
  const { limit, remaining, resetsAt } = record(record(value)['dailyLimit']);
  const reset = instant(resetsAt);
  if (!count(limit) || !count(remaining) || remaining > limit || (resetsAt != null && reset === null)) unexpected();
  return {
    quota: { limit, remaining, resetsAt: reset },
    rows: results(value, ids).map(({ id, row }) => {
      switch (row['status']) {
        case 'SENT': {
          const recorded = row['recorded'];
          if (typeof recorded !== 'boolean') unexpected();
          return { id, status: 'SENT' as const, recorded, message: recorded
            ? 'Correo aceptado por el proveedor.'
            : 'Correo aceptado por el proveedor. El registro falló. Comprueba antes de reenviar.' };
        }
        case 'FAILED': return { id, status: 'FAILED' as const, message: 'Falló el envío. ' + messageFor(row['code']) };
        case 'SKIPPED': return { id, status: 'SKIPPED' as const, suspended: row['reason'] === 'OPERATION_DISABLED',
          message: 'Omitido. ' + messageFor(row['reason']) };
        default: return unexpected();
      }
    }),
  };
}

export type EmailQuota = ReturnType<typeof emailResult>['quota'];

@Injectable({ providedIn: 'root' })
export class InvitationApi {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSession);

  sendEmail(eventId: string, ids: readonly string[]) {
    return this.post(eventId, 'send', ids).pipe(map((value) => emailResult(value, ids)));
  }

  prepareWhatsApp(eventId: string, ids: readonly string[]) {
    return this.post(eventId, 'whatsapp-links', ids).pipe(map((value) => results(value, ids).map(({ id, row }) => {
      if (row['status'] === 'SKIPPED') return { id, prepared: null, message: 'Omitido. ' + messageFor(row['reason']) };
      const url = safeWhatsAppUrl(row['url']);
      if (row['status'] !== 'READY' || !url || typeof row['message'] !== 'string') unexpected();
      const prepared: PreparedMessage = { id, url, message: row['message'] };
      return { id, prepared, message: 'Mensaje preparado.' };
    })));
  }

  confirmWhatsApp(eventId: string, ids: readonly string[]) {
    return this.post(eventId, 'whatsapp-sent', ids).pipe(map((value) => results(value, ids).map(({ id, row }) => {
      const status = row['status'];
      if (typeof status !== 'string' || !Object.hasOwn(declarations, status)) unexpected();
      return { id, message: declarations[status as keyof typeof declarations] };
    })));
  }

  private post(id: string, action: string, ids: readonly string[]) {
    const path = eventsUrl + '/' + encodeURIComponent(id) + '/invitations/' + action;
    return this.http.post<unknown>(path, { guestIds: ids }, { cache: 'no-store', observe: 'response' }).pipe(
      map(({ status, body }) => status === 200 ? body : unexpected()),
      catchError((error: unknown) => {
        if (apiStatus(error) === 401) this.session.expire();
        return throwError(() => error);
      }),
    );
  }
}
