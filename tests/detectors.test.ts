import { describe, expect, it } from 'vitest';
import {
  isBase64,
  isJson,
  isJwt,
  isTicketId,
  isTimeWithZone,
  isUnitValue,
  isUnixTimestamp,
  isUrlEncoded,
} from '../src/core/detectors';

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFsaWNlIiwiaWF0IjoxNzAwMDAwMDAwfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

describe('Pattern detectors', () => {
  it('detects valid JWTs and rejects non-JWTs', () => {
    expect(isJwt(SAMPLE_JWT)).toBe(true);
    expect(isJwt('not.a.jwt')).toBe(false);
    expect(isJwt('a.b')).toBe(false);
    expect(isJwt('eyJub3QiOiJ0aHJlZSJ9.eyJhIjoxfQ')).toBe(false);
  });

  it('detects Base64 strings while avoiding plain English false positives', () => {
    expect(isBase64('SGVsbG8gV29ybGQh')).toBe(true);
    expect(isBase64('SGVsbG8gU2VsUG9wIQ==')).toBe(true);
    expect(isBase64('HelloWorld')).toBe(false);
    expect(isBase64('selection')).toBe(false);
    expect(isBase64(SAMPLE_JWT)).toBe(false); // JWT is handled by jwt detector
  });

  it('detects URL-encoded strings', () => {
    expect(isUrlEncoded('hello%20world%21')).toBe(true);
    expect(isUrlEncoded('https%3A%2F%2Fexample.com%2Fa%3Fb%3D1')).toBe(true);
    expect(isUrlEncoded('plain text without encoding')).toBe(false);
    expect(isUrlEncoded('100% done')).toBe(false);
  });

  it('detects Unix timestamps in seconds and milliseconds', () => {
    expect(isUnixTimestamp('1700000000')).toBe(true);
    expect(isUnixTimestamp('1700000000000')).toBe(true);
    expect(isUnixTimestamp('12345')).toBe(false);
    expect(isUnixTimestamp('99999999999999')).toBe(false);
  });

  it('detects times with timezone abbreviations and ISO timestamps', () => {
    expect(isTimeWithZone('3:30 PM EST')).toBe(true);
    expect(isTimeWithZone('14:00 UTC')).toBe(true);
    expect(isTimeWithZone('9am PST')).toBe(true);
    expect(isTimeWithZone('2026-05-01T15:00:00Z')).toBe(true);
    expect(isTimeWithZone('2026-05-01T15:00:00+02:00')).toBe(true);
    expect(isTimeWithZone('3:30 PM FOO')).toBe(false);
    expect(isTimeWithZone('25:00 UTC')).toBe(false);
  });

  it('detects unit values and avoids ambiguous matches', () => {
    expect(isUnitValue('10 km')).toBe(true);
    expect(isUnitValue('72 °F')).toBe(true);
    expect(isUnitValue('25°C')).toBe(true);
    expect(isUnitValue('512 MB')).toBe(true);
    expect(isUnitValue('180 lbs')).toBe(true);
    expect(isUnitValue('65 mph')).toBe(true);
    expect(isUnitValue('10 k')).toBe(false);
    expect(isUnitValue('hello world')).toBe(false);
  });

  it('detects JSON objects and arrays', () => {
    expect(isJson('{"a":1,"b":[true,false]}')).toBe(true);
    expect(isJson('[1, 2, 3]')).toBe(true);
    expect(isJson('{invalid}')).toBe(false);
    expect(isJson('"just a string"')).toBe(false);
    expect(isJson('42')).toBe(false);
  });

  it('detects ticket IDs with default and custom regexes', () => {
    expect(isTicketId('PROJ-123')).toBe(true);
    expect(isTicketId('ENG2-9942')).toBe(true);
    expect(isTicketId('proj-123')).toBe(false);
    expect(isTicketId('GH#42', '^GH#\\d+$')).toBe(true);
  });
});
