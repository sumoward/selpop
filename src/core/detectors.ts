import type { BuiltinDetectorType } from '../types';

export interface DetectorContext {
  ticketRegex?: string;
}

export interface UnitMatch {
  value: number;
  unit: string;
  normalizedUnit: string;
  category: 'length' | 'weight' | 'temperature' | 'data' | 'speed';
}

export interface TimezoneMatch {
  hours: number;
  minutes: number;
  seconds: number;
  zone: string;
  isoDate?: string;
}

function decodeBase64UrlToString(segment: string): string | null {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLen);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function isJwt(raw: string): boolean {
  const text = raw.trim();
  const parts = text.split('.');
  if (parts.length !== 3) return false;
  if (!parts.every((p) => p.length > 0 && /^[A-Za-z0-9_-]+$/.test(p))) {
    return false;
  }
  const headerStr = decodeBase64UrlToString(parts[0]);
  const payloadStr = decodeBase64UrlToString(parts[1]);
  if (!headerStr || !payloadStr) return false;
  try {
    const header = JSON.parse(headerStr);
    const payload = JSON.parse(payloadStr);
    return (
      typeof header === 'object' &&
      header !== null &&
      !Array.isArray(header) &&
      typeof payload === 'object' &&
      payload !== null &&
      !Array.isArray(payload)
    );
  } catch {
    return false;
  }
}

export function isBase64(raw: string): boolean {
  const text = raw.trim();
  if (text.length < 8 || text.length > 10000) return false;
  if (isJwt(text)) return false;
  // Must look like base64 or base64url without spaces
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(text)) return false;
  // Reject plain alphabetic words (e.g. "HelloWorld", "selection") unless padded or mixed with digits/symbols
  const hasPadding = text.endsWith('=');
  const hasSymbolsOrDigits = /[0-9+/_-]/.test(text);
  const hasMixedCase = /[a-z]/.test(text) && /[A-Z]/.test(text);
  if (!hasPadding && !hasSymbolsOrDigits) {
    // Allow unpadded pure letters only if length >= 16 and mixed case
    if (text.length < 16 || !hasMixedCase) return false;
  }
  if (text.length % 4 === 1) return false;

  const decoded = decodeBase64UrlToString(text);
  if (!decoded || decoded.length < 2) return false;

  // Check that decoded output is predominantly printable text
  let printable = 0;
  for (let i = 0; i < decoded.length; i++) {
    const code = decoded.charCodeAt(i);
    if (
      code === 9 ||
      code === 10 ||
      code === 13 ||
      (code >= 32 && code <= 126) ||
      code >= 160
    ) {
      printable++;
    }
  }
  return printable / decoded.length >= 0.9;
}

export function isUrlEncoded(raw: string): boolean {
  const text = raw.trim();
  if (text.length < 3 || !/%[0-9A-Fa-f]{2}/.test(text)) return false;
  try {
    const decoded = decodeURIComponent(text.replace(/\+/g, '%20'));
    return decoded !== text;
  } catch {
    return false;
  }
}

export function isUnixTimestamp(raw: string): boolean {
  const text = raw.trim();
  if (!/^\d{10}(\d{3})?$/.test(text)) return false;
  const num = Number(text);
  // 10 digits: 2000-01-01 to 2100-01-01 (or >= 1971 to avoid small numbers)
  if (text.length === 10) {
    return num >= 100_000_000 && num <= 4_102_444_800;
  }
  // 13 digits: milliseconds
  return num >= 100_000_000_000 && num <= 4_102_444_800_000;
}

const TIMEZONE_ABBRS = new Set([
  'UTC',
  'GMT',
  'EST',
  'EDT',
  'CST',
  'CDT',
  'MST',
  'MDT',
  'PST',
  'PDT',
  'BST',
  'IST',
  'CET',
  'CEST',
  'JST',
  'AEST',
  'AEDT',
  'NZST',
  'NZDT',
]);

export function parseTimeWithZone(raw: string): TimezoneMatch | null {
  const text = raw.trim();
  // ISO 8601 datetime with Z or offset
  const isoMatch = text.match(
    /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})$/i
  );
  if (isoMatch) {
    return {
      isoDate: text,
      hours: Number(isoMatch[2]),
      minutes: Number(isoMatch[3]),
      seconds: Number(isoMatch[4] ?? 0),
      zone: isoMatch[5].toUpperCase(),
    };
  }

  // e.g. "3:30 PM EST", "14:00 UTC", "9am PST", "11:45pm GMT"
  const humanMatch = text.match(
    /^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?\s*(am|pm)?\s+([A-Za-z]{2,5}|UTC[+-]\d{1,2}(?::\d{2})?)$/i
  );
  if (!humanMatch) return null;

  let hours = Number(humanMatch[1]);
  const minutes = Number(humanMatch[2] ?? 0);
  const seconds = Number(humanMatch[3] ?? 0);
  const meridiem = humanMatch[4]?.toLowerCase();
  const zone = humanMatch[5].toUpperCase();

  if (!TIMEZONE_ABBRS.has(zone) && !/^UTC[+-]\d{1,2}(:\d{2})?$/.test(zone)) {
    return null;
  }

  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'pm' && hours !== 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
  } else {
    if (hours < 0 || hours > 23) return null;
  }
  if (minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) return null;

  return { hours, minutes, seconds, zone };
}

export function isTimeWithZone(raw: string): boolean {
  return parseTimeWithZone(raw) !== null;
}

const UNIT_MAP: Record<string, { normalized: string; category: UnitMatch['category'] }> = {
  km: { normalized: 'km', category: 'length' },
  kilometer: { normalized: 'km', category: 'length' },
  kilometers: { normalized: 'km', category: 'length' },
  kilometre: { normalized: 'km', category: 'length' },
  kilometres: { normalized: 'km', category: 'length' },
  mi: { normalized: 'mi', category: 'length' },
  mile: { normalized: 'mi', category: 'length' },
  miles: { normalized: 'mi', category: 'length' },
  m: { normalized: 'm', category: 'length' },
  meter: { normalized: 'm', category: 'length' },
  meters: { normalized: 'm', category: 'length' },
  metre: { normalized: 'm', category: 'length' },
  metres: { normalized: 'm', category: 'length' },
  ft: { normalized: 'ft', category: 'length' },
  foot: { normalized: 'ft', category: 'length' },
  feet: { normalized: 'ft', category: 'length' },
  cm: { normalized: 'cm', category: 'length' },
  in: { normalized: 'in', category: 'length' },
  inch: { normalized: 'in', category: 'length' },
  inches: { normalized: 'in', category: 'length' },
  yd: { normalized: 'yd', category: 'length' },
  yard: { normalized: 'yd', category: 'length' },
  yards: { normalized: 'yd', category: 'length' },
  kg: { normalized: 'kg', category: 'weight' },
  kilogram: { normalized: 'kg', category: 'weight' },
  kilograms: { normalized: 'kg', category: 'weight' },
  lb: { normalized: 'lb', category: 'weight' },
  lbs: { normalized: 'lb', category: 'weight' },
  pound: { normalized: 'lb', category: 'weight' },
  pounds: { normalized: 'lb', category: 'weight' },
  g: { normalized: 'g', category: 'weight' },
  gram: { normalized: 'g', category: 'weight' },
  grams: { normalized: 'g', category: 'weight' },
  oz: { normalized: 'oz', category: 'weight' },
  ounce: { normalized: 'oz', category: 'weight' },
  ounces: { normalized: 'oz', category: 'weight' },
  '°c': { normalized: 'C', category: 'temperature' },
  c: { normalized: 'C', category: 'temperature' },
  celsius: { normalized: 'C', category: 'temperature' },
  '°f': { normalized: 'F', category: 'temperature' },
  f: { normalized: 'F', category: 'temperature' },
  fahrenheit: { normalized: 'F', category: 'temperature' },
  k: { normalized: 'K', category: 'temperature' },
  kelvin: { normalized: 'K', category: 'temperature' },
  kb: { normalized: 'KB', category: 'data' },
  mb: { normalized: 'MB', category: 'data' },
  gb: { normalized: 'GB', category: 'data' },
  tb: { normalized: 'TB', category: 'data' },
  b: { normalized: 'B', category: 'data' },
  bytes: { normalized: 'B', category: 'data' },
  'km/h': { normalized: 'km/h', category: 'speed' },
  kph: { normalized: 'km/h', category: 'speed' },
  mph: { normalized: 'mph', category: 'speed' },
};

export function parseUnitValue(raw: string): UnitMatch | null {
  const text = raw.trim();
  const m = text.match(/^(-?\d+(?:,\d{3})*(?:\.\d+)?)\s*(°?[a-zA-Z]+(?:\/[a-zA-Z]+)?)$/);
  if (!m) return null;
  const value = Number(m[1].replace(/,/g, ''));
  if (!Number.isFinite(value)) return null;
  const rawUnit = m[2];
  const lower = rawUnit.toLowerCase();
  // Avoid matching single ambiguous letters like "10 k" (10k) unless Kelvin/degree symbol, or "5 c" without °
  if (lower === 'k' && rawUnit !== 'K') return null;
  if ((lower === 'c' || lower === 'f') && !rawUnit.startsWith('°') && rawUnit !== rawUnit.toUpperCase()) {
    return null;
  }
  const entry = UNIT_MAP[lower];
  if (!entry) return null;
  return {
    value,
    unit: rawUnit,
    normalizedUnit: entry.normalized,
    category: entry.category,
  };
}

export function isUnitValue(raw: string): boolean {
  return parseUnitValue(raw) !== null;
}

export function isJson(raw: string): boolean {
  const text = raw.trim();
  if (text.length < 2) return false;
  const startsObject = text.startsWith('{') && text.endsWith('}');
  const startsArray = text.startsWith('[') && text.endsWith(']');
  if (!startsObject && !startsArray) return false;
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

export const DEFAULT_TICKET_REGEX = '^[A-Z][A-Z0-9]{1,9}-\\d{1,6}$';

export function isTicketId(raw: string, customRegex?: string): boolean {
  const text = raw.trim();
  try {
    const re = new RegExp(customRegex || DEFAULT_TICKET_REGEX);
    return re.test(text);
  } catch {
    return new RegExp(DEFAULT_TICKET_REGEX).test(text);
  }
}

export function runBuiltinDetector(
  detector: BuiltinDetectorType,
  text: string,
  context: DetectorContext = {}
): boolean {
  switch (detector) {
    case 'jwt':
      return isJwt(text);
    case 'base64':
      return isBase64(text);
    case 'url_encoded':
      return isUrlEncoded(text);
    case 'unix_timestamp':
      return isUnixTimestamp(text);
    case 'timezone':
      return isTimeWithZone(text);
    case 'unit':
      return isUnitValue(text);
    case 'json':
      return isJson(text);
    case 'ticket':
      return isTicketId(text, context.ticketRegex);
  }
}
