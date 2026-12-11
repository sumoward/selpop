import type { ActionExecutionResult } from '../types';
import { parseTimeWithZone, parseUnitValue } from './detectors';

function base64UrlDecode(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (normalized.length % 4)) % 4;
  const binary = atob(normalized + '='.repeat(pad));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export function decodeBase64String(raw: string): string {
  return base64UrlDecode(raw.trim());
}

export function encodeBase64String(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeJwt(raw: string): ActionExecutionResult {
  const text = raw.trim();
  const parts = text.split('.');
  if (parts.length !== 3) {
    return { title: 'JWT Decoder', content: '', error: 'Invalid JWT format' };
  }
  try {
    const header = JSON.parse(base64UrlDecode(parts[0]));
    const payload = JSON.parse(base64UrlDecode(parts[1]));

    const metaLines: string[] = [];
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.iat === 'number') {
      metaLines.push(`iat: ${new Date(payload.iat * 1000).toISOString()}`);
    }
    if (typeof payload.nbf === 'number') {
      metaLines.push(`nbf: ${new Date(payload.nbf * 1000).toISOString()}`);
    }
    if (typeof payload.exp === 'number') {
      const expDate = new Date(payload.exp * 1000).toISOString();
      const status = payload.exp < nowSec ? 'EXPIRED' : 'valid';
      metaLines.push(`exp: ${expDate} (${status})`);
    }

    const formatted = [
      '// Header',
      JSON.stringify(header, null, 2),
      '',
      '// Payload',
      JSON.stringify(payload, null, 2),
      ...(metaLines.length > 0 ? ['', '// Claims', ...metaLines] : []),
    ].join('\n');

    return {
      title: 'Decoded JWT',
      subtitle: header.alg ? `alg: ${header.alg}` : undefined,
      content: formatted,
      copyText: JSON.stringify({ header, payload }, null, 2),
      isMono: true,
    };
  } catch (err) {
    return {
      title: 'JWT Decoder',
      content: '',
      error: `Failed to decode JWT: ${(err as Error).message}`,
    };
  }
}

export function decodeBase64(raw: string): ActionExecutionResult {
  try {
    const decoded = decodeBase64String(raw);
    return {
      title: 'Base64 Decoded',
      content: decoded,
      copyText: decoded,
      isMono: true,
    };
  } catch (err) {
    return {
      title: 'Base64 Decoder',
      content: '',
      error: `Failed to decode Base64: ${(err as Error).message}`,
    };
  }
}

export function decodeUrl(raw: string): ActionExecutionResult {
  try {
    const decoded = decodeURIComponent(raw.trim().replace(/\+/g, '%20'));
    return {
      title: 'URL Decoded',
      content: decoded,
      copyText: decoded,
      isMono: true,
    };
  } catch (err) {
    return {
      title: 'URL Decoder',
      content: '',
      error: `Failed to decode URL: ${(err as Error).message}`,
    };
  }
}

function formatRelativeTime(diffMs: number): string {
  const abs = Math.abs(diffMs);
  const suffix = diffMs < 0 ? 'ago' : 'from now';
  const seconds = Math.round(abs / 1000);
  if (seconds < 60) return `${seconds}s ${suffix}`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ${suffix}`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ${suffix}`;
  const days = Math.round(hours / 24);
  if (days < 365) return `${days}d ${suffix}`;
  const years = (days / 365.25).toFixed(1);
  return `${years}y ${suffix}`;
}

export function convertUnixTimestamp(
  raw: string,
  nowMs: number = Date.now()
): ActionExecutionResult {
  const text = raw.trim();
  const isMs = text.length === 13;
  const num = Number(text);
  if (!Number.isFinite(num)) {
    return { title: 'Timestamp', content: '', error: 'Invalid Unix timestamp' };
  }
  const ms = isMs ? num : num * 1000;
  const date = new Date(ms);
  const utc = date.toISOString();
  const local = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'long',
  }).format(date);
  const relative = formatRelativeTime(ms - nowMs);

  const content = [
    `UTC:      ${utc}`,
    `Local:    ${local}`,
    `Relative: ${relative}`,
    `Unit:     ${isMs ? 'milliseconds' : 'seconds'}`,
  ].join('\n');

  return {
    title: 'Unix Timestamp',
    content,
    copyText: utc,
    isMono: true,
  };
}

const ZONE_OFFSET_MINUTES: Record<string, number> = {
  UTC: 0,
  GMT: 0,
  EST: -300,
  EDT: -240,
  CST: -360,
  CDT: -300,
  MST: -420,
  MDT: -360,
  PST: -480,
  PDT: -420,
  BST: 60,
  IST: 330,
  CET: 60,
  CEST: 120,
  JST: 540,
  AEST: 600,
  AEDT: 660,
  NZST: 720,
  NZDT: 780,
};

function parseUtcOffsetMinutes(zone: string): number | null {
  if (zone in ZONE_OFFSET_MINUTES) return ZONE_OFFSET_MINUTES[zone];
  const m = zone.match(/^UTC([+-])(\d{1,2})(?::(\d{2}))?$/i);
  if (!m) return null;
  const sign = m[1] === '+' ? 1 : -1;
  return sign * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

export const DEFAULT_TARGET_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Dublin',
  'Asia/Tokyo',
];

export function convertTimezone(
  raw: string,
  targetTimezones: string[] = DEFAULT_TARGET_TIMEZONES,
  referenceDate: Date = new Date()
): ActionExecutionResult {
  const parsed = parseTimeWithZone(raw);
  if (!parsed) {
    return { title: 'Timezone Converter', content: '', error: 'Could not parse time/timezone' };
  }

  let date: Date;
  if (parsed.isoDate) {
    date = new Date(parsed.isoDate);
    if (Number.isNaN(date.getTime())) {
      return { title: 'Timezone Converter', content: '', error: 'Invalid ISO date' };
    }
  } else {
    const offsetMin = parseUtcOffsetMinutes(parsed.zone);
    if (offsetMin === null) {
      return { title: 'Timezone Converter', content: '', error: `Unknown timezone: ${parsed.zone}` };
    }
    const utcMs =
      Date.UTC(
        referenceDate.getUTCFullYear(),
        referenceDate.getUTCMonth(),
        referenceDate.getUTCDate(),
        parsed.hours,
        parsed.minutes,
        parsed.seconds
      ) -
      offsetMin * 60_000;
    date = new Date(utcMs);
  }

  const zones = targetTimezones.length > 0 ? targetTimezones : DEFAULT_TARGET_TIMEZONES;
  const lines: string[] = [];
  for (const tz of zones) {
    try {
      const formatted = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZoneName: 'short',
      }).format(date);
      lines.push(`${tz.padEnd(20)} ${formatted}`);
    } catch {
      lines.push(`${tz.padEnd(20)} (invalid timezone)`);
    }
  }

  return {
    title: `Timezones (${raw.trim()})`,
    content: lines.join('\n'),
    copyText: lines.join('\n'),
    isMono: true,
  };
}

function fmtNum(n: number): string {
  if (Math.abs(n) >= 1000) return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (Math.abs(n) >= 10) return Number(n.toFixed(2)).toString();
  return Number(n.toFixed(4)).toString();
}

export function convertUnit(raw: string): ActionExecutionResult {
  const parsed = parseUnitValue(raw);
  if (!parsed) {
    return { title: 'Unit Converter', content: '', error: 'Could not parse unit value' };
  }

  const { value, normalizedUnit, category } = parsed;
  const lines: string[] = [];

  if (category === 'length') {
    const toMeters: Record<string, number> = {
      km: 1000,
      mi: 1609.344,
      m: 1,
      ft: 0.3048,
      cm: 0.01,
      in: 0.0254,
      yd: 0.9144,
    };
    const meters = value * toMeters[normalizedUnit];
    if (normalizedUnit === 'km') {
      lines.push(`${fmtNum(meters / 1609.344)} mi`);
      lines.push(`${fmtNum(meters)} m`);
      lines.push(`${fmtNum(meters / 0.3048)} ft`);
    } else if (normalizedUnit === 'mi') {
      lines.push(`${fmtNum(meters / 1000)} km`);
      lines.push(`${fmtNum(meters)} m`);
      lines.push(`${fmtNum(meters / 0.3048)} ft`);
    } else if (normalizedUnit === 'm') {
      lines.push(`${fmtNum(meters / 0.3048)} ft`);
      lines.push(`${fmtNum(meters / 0.0254)} in`);
      lines.push(`${fmtNum(meters / 1000)} km`);
    } else if (normalizedUnit === 'ft') {
      lines.push(`${fmtNum(meters)} m`);
      lines.push(`${fmtNum(meters * 100)} cm`);
      lines.push(`${fmtNum(meters / 0.0254)} in`);
    } else if (normalizedUnit === 'cm') {
      lines.push(`${fmtNum(meters / 0.0254)} in`);
      lines.push(`${fmtNum(meters / 0.3048)} ft`);
      lines.push(`${fmtNum(meters)} m`);
    } else if (normalizedUnit === 'in') {
      lines.push(`${fmtNum(meters * 100)} cm`);
      lines.push(`${fmtNum(meters * 1000)} mm`);
      lines.push(`${fmtNum(meters / 0.3048)} ft`);
    } else if (normalizedUnit === 'yd') {
      lines.push(`${fmtNum(meters)} m`);
      lines.push(`${fmtNum(meters / 0.3048)} ft`);
    }
  } else if (category === 'weight') {
    const toGrams: Record<string, number> = {
      kg: 1000,
      lb: 453.59237,
      g: 1,
      oz: 28.349523125,
    };
    const grams = value * toGrams[normalizedUnit];
    if (normalizedUnit === 'kg') {
      lines.push(`${fmtNum(grams / 453.59237)} lb`);
      lines.push(`${fmtNum(grams / 28.349523125)} oz`);
      lines.push(`${fmtNum(grams)} g`);
    } else if (normalizedUnit === 'lb') {
      lines.push(`${fmtNum(grams / 1000)} kg`);
      lines.push(`${fmtNum(grams)} g`);
      lines.push(`${fmtNum(grams / 28.349523125)} oz`);
    } else if (normalizedUnit === 'g') {
      lines.push(`${fmtNum(grams / 28.349523125)} oz`);
      lines.push(`${fmtNum(grams / 453.59237)} lb`);
      lines.push(`${fmtNum(grams / 1000)} kg`);
    } else if (normalizedUnit === 'oz') {
      lines.push(`${fmtNum(grams)} g`);
      lines.push(`${fmtNum(grams / 1000)} kg`);
      lines.push(`${fmtNum(grams / 453.59237)} lb`);
    }
  } else if (category === 'temperature') {
    let c: number;
    if (normalizedUnit === 'C') c = value;
    else if (normalizedUnit === 'F') c = ((value - 32) * 5) / 9;
    else c = value - 273.15;
    const f = (c * 9) / 5 + 32;
    const k = c + 273.15;
    if (normalizedUnit !== 'C') lines.push(`${fmtNum(c)} °C`);
    if (normalizedUnit !== 'F') lines.push(`${fmtNum(f)} °F`);
    if (normalizedUnit !== 'K') lines.push(`${fmtNum(k)} K`);
  } else if (category === 'data') {
    const mult: Record<string, number> = {
      B: 1,
      KB: 1024,
      MB: 1024 ** 2,
      GB: 1024 ** 3,
      TB: 1024 ** 4,
    };
    const bytes = value * mult[normalizedUnit];
    for (const [u, factor] of Object.entries(mult)) {
      if (u === normalizedUnit) continue;
      const converted = bytes / factor;
      if (converted >= 0.001 && converted <= 1_000_000_000) {
        lines.push(`${fmtNum(converted)} ${u}`);
      }
    }
  } else if (category === 'speed') {
    if (normalizedUnit === 'km/h') {
      lines.push(`${fmtNum(value / 1.609344)} mph`);
      lines.push(`${fmtNum(value / 3.6)} m/s`);
    } else {
      lines.push(`${fmtNum(value * 1.609344)} km/h`);
      lines.push(`${fmtNum((value * 1.609344) / 3.6)} m/s`);
    }
  }

  return {
    title: `Convert ${raw.trim()}`,
    content: lines.join('\n'),
    copyText: lines[0] ?? '',
    isMono: true,
  };
}

export function formatJson(raw: string): ActionExecutionResult {
  try {
    const parsed = JSON.parse(raw.trim());
    const pretty = JSON.stringify(parsed, null, 2);
    const subtitle = Array.isArray(parsed)
      ? `Array (${parsed.length} items)`
      : `Object (${Object.keys(parsed).length} keys)`;
    return {
      title: 'Formatted JSON',
      subtitle,
      content: pretty,
      copyText: pretty,
      isMono: true,
    };
  } catch (err) {
    return {
      title: 'JSON Formatter',
      content: '',
      error: `Invalid JSON: ${(err as Error).message}`,
    };
  }
}

export function countStats(raw: string): ActionExecutionResult {
  const chars = raw.length;
  const charsNoSpaces = raw.replace(/\s/g, '').length;
  const words = raw.trim() ? raw.trim().split(/\s+/).length : 0;
  const lines = raw.length === 0 ? 0 : raw.split(/\r?\n/).length;
  const bytes = new TextEncoder().encode(raw).length;

  const content = [
    `Words:             ${words}`,
    `Characters:        ${chars}`,
    `Chars (no spaces): ${charsNoSpaces}`,
    `Lines:             ${lines}`,
    `UTF-8 Bytes:       ${bytes}`,
  ].join('\n');

  return {
    title: 'Text Stats',
    content,
    copyText: `${words} words, ${chars} chars`,
    isMono: true,
  };
}
