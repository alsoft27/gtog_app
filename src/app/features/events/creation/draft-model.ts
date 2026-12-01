import { type SavedGuest } from '../event-invitations';
import { type EventResponse, type EventType, type Modality } from '../event-model';

export const maxBatch = 100;
export const maxDates = 10;
export const maxOptions = 5;
export type LinkVisibility = 'ALWAYS' | 'ON_CONFIRMATION' | 'HOURS_BEFORE';
export const visibilityRequiresStartTime = 'Para mostrar el enlace horas antes, indica la hora de inicio.';

export interface SetupValue {
  title: string;
  description: string;
  timeZone: string;
  modality: Modality;
  eventType: EventType;
  placeName: string;
  address: string;
  directions: string;
  platform: string;
  url: string;
  roomId: string;
  password: string;
  instructions: string;
  visibility: LinkVisibility;
  hoursBefore: number | null;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  deadline: string;
  allowComment: boolean;
  allowResponseChange: boolean;
}
export interface AnswerOption { id: string; label: string; countsAsAttendance: boolean }
export interface Candidate { id: string; date: string; startTime: string }
export interface GuestInput { name: string; email: string; phone: string }
export interface GuestProblem { index: number; code: string }

interface DraftFields {
  title: string;
  description?: string;
  timeZone: string;
  modality: Modality;
  eventType: EventType;
  startDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  responseDeadline: string | null;
  allowComment?: boolean;
  allowResponseChange: boolean;
  venue?: { placeName: string; address: string; latitude?: number; longitude?: number; placeId?: string; directions?: string };
  onlineAccess?: {
    platform: string; url: string; linkVisibility: LinkVisibility; hoursBefore?: number;
    roomId?: string; password?: string; instructions?: string;
  };
}

type OptionPayload = Omit<AnswerOption, 'id'> & { id?: string };
type DatePayload = { id?: string; date: string; startTime: string | null };

export interface DraftPayload {
  fields: DraftFields;
  options: OptionPayload[];
  candidates: DatePayload[];
}

export function setupPayload(
  value: SetupValue, options: AnswerOption[], candidates: Candidate[], savedVenue?: EventResponse['venue'],
): DraftPayload | string {
  const title = value.title.trim();
  const timeZone = value.timeZone.trim();
  if (!title) return 'Introduce el nombre del evento.';
  if (!isTimeZone(timeZone)) return 'Introduce una zona horaria IANA válida.';

  const fields: DraftFields = {
    title, description: value.description.trim(), timeZone,
    modality: value.modality, eventType: value.eventType,
    responseDeadline: value.deadline || null, allowResponseChange: value.allowResponseChange,
  };
  if (value.modality === 'IN_PERSON') {
    const placeName = value.placeName.trim();
    const address = value.address.trim();
    if (!placeName || !address) return 'Completa el nombre del lugar y la dirección postal.';
    const existing = savedVenue?.placeName.trim() === placeName && savedVenue.address.trim() === address ? savedVenue : null;
    const directions = value.directions.trim();
    fields.venue = {
      placeName, address, ...(directions && { directions }),
      ...(typeof existing?.latitude === 'number' && typeof existing.longitude === 'number' &&
        { latitude: existing.latitude, longitude: existing.longitude }),
      ...(existing?.placeId && { placeId: existing.placeId }),
    };
  } else {
    const url = value.url.trim();
    if (!value.platform.trim() || !isWebUrl(url)) return 'Indica la plataforma y un enlace HTTP o HTTPS válido.';
    fields.onlineAccess = {
      platform: value.platform.trim(), url, linkVisibility: value.visibility,
      roomId: value.roomId.trim(), password: value.password, instructions: value.instructions.trim(),
    };
    if (value.visibility === 'HOURS_BEFORE') {
      if (value.eventType === 'FIXED_DATE' && !value.startTime) return visibilityRequiresStartTime;
      const hours = value.hoursBefore;
      if (hours === null || !Number.isInteger(hours) || hours <= 0 || hours > 2147483647) {
        return 'Introduce un número entero de horas mayor que cero.';
      }
      fields.onlineAccess.hoursBefore = hours;
    }
  }

  const deadlineIssue = validateDeadline(value.eventType, value.deadline, value.startDate, value.startTime);
  if (deadlineIssue) return deadlineIssue;
  if (value.eventType === 'DATE_POLL') {
    const dates = candidatePayload(candidates);
    return typeof dates === 'string' ? dates : { fields, options: [], candidates: dates };
  }

  const { startDate, startTime, endDate, endTime } = value;
  if (!isLocalDate(startDate)) return 'Introduce la fecha de inicio.';
  if (startTime && !localTime(startTime)) return 'Revisa la hora de inicio.';
  if (endDate && !isLocalDate(endDate)) return 'Revisa la fecha de finalización.';
  if (endTime && (!endDate || !localTime(endTime))) return 'Indica la fecha y una hora de finalización válidas.';

  if (endDate && (endDate < startDate || (endDate === startDate && startTime && endTime &&
    localTime(endTime) <= localTime(startTime)))) {
    return 'La finalización debe ser posterior al inicio.';
  }
  const answers = optionPayload(options);
  if (typeof answers === 'string') return answers;
  return {
    fields: {
      ...fields, startDate, ...(startTime && { startTime }), ...(endDate && { endDate }), ...(endTime && { endTime }),
      allowComment: value.allowComment,
    },
    candidates: [],
    options: answers,
  };
}

export function validateDeadline(type: EventType, deadline: string, startDate = '', startTime = ''): string | null {
  if (!deadline) return type === 'DATE_POLL' ? 'La consulta de fechas requiere un plazo de respuesta.' : null;
  const local = localDateTime(deadline);
  if (!local) return 'Revisa el plazo de respuesta.';
  if (type === 'FIXED_DATE' && startDate && (startTime
    ? local > startDate + 'T' + localTime(startTime)
    : deadline.slice(0, 10) > startDate)) return 'El plazo no puede ser posterior al inicio.';
  return null;
}

export function candidatePayload(candidates: readonly Candidate[]): DatePayload[] | string {
  if (candidates.length < 2 || candidates.length > maxDates || candidates.some(({ date }) => !isLocalDate(date))) {
    return 'Introduce entre 2 y 10 fechas candidatas válidas.';
  }
  if (new Set(candidates.map(({ date }) => date)).size !== candidates.length) return 'Introduce fechas distintas.';
  const invalidTime = candidates.findIndex(({ startTime }) => startTime !== '' && !localTime(startTime));
  if (invalidTime !== -1) return 'Revisa la hora de la fecha candidata ' + (invalidTime + 1) + '. Puedes dejarla vacía.';
  return candidates.map(({ id, date, startTime }) => ({ ...(id && { id }), date, startTime: startTime || null }));
}

export function optionPayload(options: readonly AnswerOption[]): OptionPayload[] | string {
  const labels = options.map(({ label }) => label);
  if (options.length < 2 || options.length > maxOptions || labels.some((label) => !label.trim()) ||
      new Set(labels).size !== labels.length || !options.some(({ countsAsAttendance }) => countsAsAttendance)) {
    return 'Indica entre 2 y 5 opciones distintas y marca al menos una como asistencia.';
  }
  return options.map(({ id, label, countsAsAttendance }) => ({ ...(id && { id }), label, countsAsAttendance }));
}

export function changesPollRound(rows: readonly DatePayload[], event: EventResponse): boolean {
  const previous = event.datePoll?.candidateDates ?? [];
  return rows.length !== previous.length || rows.some((row) => !previous.some((saved) =>
    (!row.id || row.id === saved.id) && row.date === saved.date &&
    localTime(row.startTime ?? '') === localTime(saved.startTime ?? '')));
}

export function createBody(payload: DraftPayload) {
  if (payload.fields.eventType === 'DATE_POLL') {
    return { ...payload.fields, datePoll: {
      candidateDates: payload.candidates.map(({ date, startTime }) => ({ date, startTime })),
    } };
  }
  return { ...payload.fields, responseOptions: payload.options.map(({ label, countsAsAttendance }) => ({ label, countsAsAttendance })) };
}

export function scheduleChanged(payload: DraftPayload, draft: EventResponse): boolean {
  if (draft.eventType === 'DATE_POLL') {
    const previous = draft.datePoll?.candidateDates ?? [];
    return !sameOrder(payload.candidates, previous, (row, saved) =>
      row.id === saved.id && row.date === saved.date &&
      localTime(row.startTime ?? '') === localTime(saved.startTime ?? ''));
  }
  return !sameOrder(payload.options, draft.responseOptions, (row, saved) =>
    row.id === saved.id && row.label === saved.label && row.countsAsAttendance === saved.countsAsAttendance);
}

export function sameOptions(left: EventResponse, right: EventResponse): boolean {
  return sameOrder(left.responseOptions, right.responseOptions, (a, b) =>
    a.id === b.id && a.label === b.label && a.countsAsAttendance === b.countsAsAttendance);
}

function sameOrder<A, B>(left: readonly A[], right: readonly B[], equal: (left: A, right: B) => boolean) {
  return left.length === right.length && left.every((value, index) => equal(value, right[index]));
}

export function guestPayload(input: GuestInput, contactRequired = true): GuestInput | string {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim().replace(/[\s().-]/g, '');
  if (!name) return 'Introduce el nombre del invitado.';
  if (contactRequired && !email && !phone) return 'Introduce al menos un medio de contacto.';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Introduce un correo válido.';
  if (phone && !/^\+[1-9]\d{1,14}$/.test(phone)) return 'Introduce un teléfono con prefijo internacional explícito.';
  return { name, email, phone };
}

export function unconfirmedGuests(
  queued: readonly GuestInput[], baseline: ReadonlySet<string>, current: readonly SavedGuest[],
): GuestInput[] {
  const added = current.filter(({ id }) => !baseline.has(id));
  return queued.filter((row) => !added.some((guest) => guest.name === row.name &&
    (guest.email?.toLowerCase() ?? '') === row.email && (guest.phoneE164 ?? '') === row.phone));
}

function isLocalDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function localTime(value: string): string {
  const match = /^((?:[01]\d|2[0-3]):[0-5]\d)(?::([0-5]\d)(?:\.(\d{1,9}))?)?$/.exec(value);
  return match ? match[1] + ':' + (match[2] ?? '00') + '.' + (match[3] ?? '').padEnd(9, '0') : '';
}

function localDateTime(value: string): string {
  const [date, time, extra] = value.split('T');
  const normalized = localTime(time ?? '');
  return !extra && isLocalDate(date) && normalized ? date + 'T' + normalized : '';
}

function isWebUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return /^https?:\/\//i.test(value) && ['https:', 'http:'].includes(parsed.protocol) && !!parsed.hostname;
  } catch {
    return false;
  }
}

function isTimeZone(value: string): boolean {
  try {
    if (!value || /^[+-]/.test(value)) return false;
    new Intl.DateTimeFormat('es', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
