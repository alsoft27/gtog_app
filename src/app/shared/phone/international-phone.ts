import { phoneData } from './phone-data';

const regions = new Intl.DisplayNames(['es'], { type: 'region' });
const byInternationalCode = new Map<string, PhoneRegion[]>();

export interface PhoneRegion {
  readonly region: string;
  readonly prefix: string;
  readonly name: string;
  readonly flag: string;
  readonly priority: number;
  readonly leading: RegExp | null;
  readonly national: RegExp;
  readonly trunk: RegExp | null;
  readonly transform: string;
}

export const phoneRegions = phoneData.map(([region, code, priority, leading, national, trunk, transform]): PhoneRegion => ({
  region,
  prefix: '+' + code,
  name: regions.of(region) ?? region,
  flag: String.fromCodePoint(...Array.from(region, (letter) => 0x1f1a5 + letter.charCodeAt(0))),
  priority,
  leading: leading ? new RegExp('^(?:' + leading + ')') : null,
  national: new RegExp('^(?:' + national + ')$'),
  trunk: trunk ? new RegExp('^(?:' + trunk + ')') : null,
  transform,
})).sort((a, b) => a.name.localeCompare(b.name, 'es'));

for (const region of phoneRegions) {
  const choices = byInternationalCode.get(region.prefix) ?? [];
  choices.push(region);
  byInternationalCode.set(region.prefix, choices);
}
for (const choices of byInternationalCode.values()) choices.sort((a, b) => a.priority - b.priority);

export const defaultPhoneRegion = phoneRegions.find(({ region }) => region === 'ES')!;

function compact(value: string): string {
  return value.trim().replace(/[\s().\-–]/g, '').replace(/^00(?=\d)/, '+');
}

export function parseInternationalPhone(value: string, preferred?: PhoneRegion) {
  const digits = compact(value);
  if (!/^\+\d+$/.test(digits)) return null;

  for (let length = 4; length >= 2; length--) {
    const choices = byInternationalCode.get(digits.slice(0, length));
    if (!choices) continue;
    const number = digits.slice(length);
    const specific = choices.find((region) => region.leading?.test(number) && region.national.test(number));
    const samePrefix = preferred?.prefix === choices[0].prefix ? preferred : undefined;
    const region = specific ?? samePrefix ?? choices[0];
    return { region, number };
  }
  return null;
}

export function normalizePhone(value: string, region: PhoneRegion): string | null {
  if (!value.trim()) return '';
  const digits = compact(value);
  if (digits.startsWith('+')) {
    const parsed = parseInternationalPhone(digits, region);
    return parsed ? toE164(parsed.region, parsed.number) : null;
  }
  if (!/^\d+$/.test(digits)) return null;
  if (region.national.test(digits)) return toE164(region, digits);

  const code = region.prefix.slice(1);
  if (digits.startsWith(code) && region.national.test(digits.slice(code.length))) {
    return toE164(region, digits.slice(code.length));
  }
  return toE164(region, digits);
}

function toE164(region: PhoneRegion, number: string): string | null {
  if (!number) return '';
  let national = number;
  if (!region.national.test(national) && region.trunk) {
    const match = region.trunk.exec(national);
    if (match) {
      const trimmed = national.replace(region.trunk, region.transform && match.at(-1) ? region.transform : '');
      if (region.national.test(trimmed)) national = trimmed;
    }
  }
  const result = region.prefix + national;
  return region.national.test(national) && /^\+[1-9]\d{1,14}$/.test(result) ? result : null;
}

export function findPhoneRegions(query: string): readonly PhoneRegion[] {
  const normalize = (text: string) => text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
  const search = normalize(query.trim());
  if (!search) return phoneRegions;
  return phoneRegions.filter(({ name, prefix }) =>
    normalize(name).includes(search) || prefix.includes(search),
  );
}
