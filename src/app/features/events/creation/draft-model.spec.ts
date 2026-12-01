import { describe, expect, it } from 'vitest';
import { safePublicPath } from '../event-invitations';
import { candidatePayload, createBody, guestPayload, setupPayload, unconfirmedGuests, type SetupValue } from './draft-model';

const setup: SetupValue = {
  title: 'Encuentro', description: '', timeZone: 'Europe/Madrid', modality: 'IN_PERSON', eventType: 'FIXED_DATE',
  placeName: 'Sala', address: 'Dirección', directions: '',
  platform: 'Sala virtual', url: 'https://example.invalid/reunion', roomId: '', password: '', instructions: '',
  visibility: 'ALWAYS', hoursBefore: 24, startDate: '2027-10-31', startTime: '02:30', endDate: '2027-10-31', endTime: '03:00',
  deadline: '2027-10-31T02:30:00', allowComment: false, allowResponseChange: true,
};

const choices = [
  { id: '', label: 'Asisto', countsAsAttendance: true },
  { id: '', label: 'No asisto', countsAsAttendance: false },
];

describe('creation contract', () => {
  it('preserves existing coordinates including zero and sends only the compatible mode', () => {
    const payload = setupPayload(setup, choices, [], {
      placeName: 'Sala', address: 'Dirección', latitude: 0, longitude: 0, placeId: 'id-de-prueba',
    });
    if (typeof payload === 'string') throw new Error(payload);
    const body = createBody(payload);
    expect(body).toMatchObject({
      startDate: '2027-10-31', startTime: '02:30', endDate: '2027-10-31', endTime: '03:00',
      timeZone: 'Europe/Madrid', responseDeadline: '2027-10-31T02:30:00',
      venue: { latitude: 0, longitude: 0, placeId: 'id-de-prueba' },
      responseOptions: [
        { label: 'Asisto', countsAsAttendance: true },
        { label: 'No asisto', countsAsAttendance: false },
      ],
    });
    expect(body).not.toHaveProperty('onlineAccess');
    expect(body).not.toHaveProperty('datePoll');
    expect(body).not.toHaveProperty('startsAt');
    expect(body).not.toHaveProperty('endsAt');
  });

  it('accepts venue text without manufacturing technical fields or reusing them for a new address', () => {
    const payload = setupPayload({ ...setup, address: 'Otra calle' }, choices, [], {
      placeName: 'Sala', address: 'Dirección', latitude: 0, longitude: 0, placeId: 'id-anterior',
    });
    if (typeof payload === 'string') throw new Error(payload);
    expect(payload.fields.venue).toEqual({ placeName: 'Sala', address: 'Otra calle' });
    expect(setupPayload({ ...setup, placeName: '' }, choices, [])).toMatch(/nombre/);
    expect(setupPayload({ ...setup, address: '' }, choices, [])).toMatch(/dirección postal/);
  });

  it('accepts a date without inventing a time or treating the optional end as an error', () => {
    const payload = setupPayload({
      ...setup, startTime: '', endDate: '', endTime: '', modality: 'ONLINE',
    }, choices, []);
    if (typeof payload === 'string') throw new Error(payload);
    const body = createBody(payload);
    expect(body).toHaveProperty('startDate', '2027-10-31');
    for (const key of ['startTime', 'endDate', 'endTime', 'startsAt', 'endsAt']) {
      expect(body).not.toHaveProperty(key);
    }
  });

  it('accepts a same-day end date and explicit midnight, and compares the deadline at the known precision', () => {
    const midnight = { ...setup, startTime: '00:00', endTime: '', deadline: '2027-10-31T00:00:00' };
    const payload = setupPayload(midnight, choices, []);
    if (typeof payload === 'string') throw new Error(payload);
    expect(payload.fields).toMatchObject({ startTime: '00:00', endDate: '2027-10-31' });
    expect(payload.fields).not.toHaveProperty('endTime');
    expect(setupPayload({ ...midnight, deadline: '2027-10-31T00:01' }, choices, [])).toMatch(/plazo/);
    expect(setupPayload({ ...midnight, startTime: '', deadline: '2027-11-01T00:00' }, choices, [])).toMatch(/plazo/);
    expect(setupPayload({ ...setup, endDate: '2027-10-30', endTime: '' }, choices, [])).toMatch(/finalización/);
    expect(setupPayload({ ...setup, endDate: '' }, choices, [])).toMatch(/fecha y una hora de finalización/);
  });

  it('sends candidates without IDs or a definitive schedule and only includes hoursBefore when applicable', () => {
    const dates = [{ id: 'ignored', date: '2027-12-01', startTime: '' }, {
      id: '', date: '2027-12-03', startTime: '18:30',
    }];
    for (const visibility of ['ALWAYS', 'HOURS_BEFORE'] as const) {
      const payload = setupPayload({ ...setup, eventType: 'DATE_POLL', modality: 'ONLINE', visibility }, choices, dates);
      if (typeof payload === 'string') throw new Error(payload);
      const body = createBody(payload);
      expect(body).toMatchObject({ datePoll: { candidateDates: [
        { date: '2027-12-01', startTime: null }, { date: '2027-12-03', startTime: '18:30' },
      ] } });
      expect(body).not.toHaveProperty('startsAt');
      expect(body).not.toHaveProperty('endsAt');
      expect(body).not.toHaveProperty('startDate');
      expect(body).not.toHaveProperty('startTime');
      expect(body).not.toHaveProperty('endDate');
      expect(body).not.toHaveProperty('endTime');
      expect(body).not.toHaveProperty('allowComment');
      expect(body).not.toHaveProperty('responseOptions');
      expect(body).not.toHaveProperty('venue');
      if (visibility === 'ALWAYS') expect(body).not.toHaveProperty('onlineAccess.hoursBefore');
      else expect(body).toHaveProperty('onlineAccess.hoursBefore', 24);
    }
  });

  it('rejects equal civil times and a duplicated date independently of its start time', () => {
    expect(setupPayload({ ...setup, endTime: '02:30:00' }, choices, [])).toMatch(/posterior/);
    expect(setupPayload({ ...setup, eventType: 'DATE_POLL' }, [], [
      { id: '', date: '2027-12-01', startTime: '' }, { id: '', date: '2027-12-01', startTime: '18:00' },
    ])).toMatch(/fechas distintas/);
    expect(setupPayload({ ...setup, eventType: 'DATE_POLL', deadline: '' }, [], [])).toMatch(/requiere un plazo/);
  });

  it('distinguishes cleared candidate hours from midnight and reports an invalid supplied time separately', () => {
    const first = { id: 'existing', date: '2027-12-01', startTime: '' };
    const second = { id: '', date: '2027-12-03', startTime: '00:00' };
    expect(candidatePayload([first, second])).toEqual([
      { id: 'existing', date: '2027-12-01', startTime: null },
      { date: '2027-12-03', startTime: '00:00' },
    ]);
    expect(candidatePayload([first, { ...second, date: '' }])).toBe('Introduce entre 2 y 10 fechas candidatas válidas.');
    expect(candidatePayload([first, { ...second, startTime: '24:00' }]))
      .toBe('Revisa la hora de la fecha candidata 2. Puedes dejarla vacía.');
  });

  it('normalizes contacts and reconciles only guests absent from the baseline', () => {
    const a = guestPayload({ name: ' Eva ', email: 'EVA@Example.invalid', phone: '+34 612 345 678' });
    if (typeof a === 'string') throw new Error(a);
    const guest = { id: 'one', name: 'Eva', email: 'eva@example.invalid', phoneE164: '+34612345678' };
    expect(unconfirmedGuests([a], new Set(), [guest])).toEqual([]);
    expect(unconfirmedGuests([a], new Set(['one']), [guest])).toEqual([a]);
    expect(guestPayload({ name: 'Eva', email: '', phone: '612345678' })).toMatch(/prefijo/);
    expect(safePublicPath('/j/abc_X-123')).toBe('/j/abc_X-123');
    expect(safePublicPath('//example.invalid/j/abc')).toBeNull();
    expect(safePublicPath('/j/token?x=1')).toBeNull();
  });
});
