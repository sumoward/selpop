import { describe, expect, it } from 'vitest';
import {
  convertTimezone,
  convertUnit,
  convertUnixTimestamp,
  countStats,
  decodeBase64,
  decodeJwt,
  decodeUrl,
  formatJson,
} from '../src/core/decoders';

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFsaWNlIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE3MDAwMDM2MDB9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

describe('Decoders & converters', () => {
  it('decodes JWT header, payload, and claims', () => {
    const res = decodeJwt(SAMPLE_JWT);
    expect(res.error).toBeUndefined();
    expect(res.subtitle).toBe('alg: HS256');
    expect(res.content).toContain('"name": "Alice"');
    expect(res.content).toContain('iat: 2023-11-14T22:13:20.000Z');
    expect(res.content).toContain('EXPIRED');
  });

  it('decodes Base64 strings', () => {
    const res = decodeBase64('SGVsbG8gU2VsUG9wIQ==');
    expect(res.error).toBeUndefined();
    expect(res.content).toBe('Hello SelPop!');
  });

  it('decodes URL-encoded strings', () => {
    const res = decodeUrl('hello%20world%20%26%20friends');
    expect(res.error).toBeUndefined();
    expect(res.content).toBe('hello world & friends');
  });

  it('converts Unix timestamps in seconds and milliseconds', () => {
    const sec = convertUnixTimestamp('1700000000', 1700003600 * 1000);
    expect(sec.error).toBeUndefined();
    expect(sec.content).toContain('2023-11-14T22:13:20.000Z');
    expect(sec.content).toContain('1h ago');
    expect(sec.content).toContain('seconds');

    const ms = convertUnixTimestamp('1700000000000', 1700000000000);
    expect(ms.content).toContain('milliseconds');
  });

  it('converts timezones across target IANA zones', () => {
    const res = convertTimezone(
      '14:00 UTC',
      ['UTC', 'America/New_York', 'Asia/Tokyo'],
      new Date('2026-01-15T00:00:00Z')
    );
    expect(res.error).toBeUndefined();
    expect(res.content).toContain('UTC');
    expect(res.content).toContain('America/New_York');
    expect(res.content).toContain('09:00 AM');
    expect(res.content).toContain('Asia/Tokyo');
    expect(res.content).toContain('11:00 PM');
  });

  it('converts units across temperature, length, weight, data, and speed', () => {
    const temp = convertUnit('100 °C');
    expect(temp.content).toContain('212 °F');
    expect(temp.content).toContain('373.15 K');

    const len = convertUnit('10 km');
    expect(len.content).toContain('6.2137 mi');

    const weight = convertUnit('1 kg');
    expect(weight.content).toContain('2.2046 lb');

    const data = convertUnit('2 GB');
    expect(data.content).toContain('2,048 MB');

    const speed = convertUnit('100 km/h');
    expect(speed.content).toContain('62.14 mph');
  });

  it('formats JSON and reports summary metadata', () => {
    const res = formatJson('{"a":1,"b":2}');
    expect(res.error).toBeUndefined();
    expect(res.subtitle).toBe('Object (2 keys)');
    expect(res.content).toBe('{\n  "a": 1,\n  "b": 2\n}');
  });

  it('counts words, chars, lines, and UTF-8 bytes', () => {
    const res = countStats('Hello world\nSecond line');
    expect(res.content).toContain('Words:             4');
    expect(res.content).toContain('Lines:             2');
  });
});
