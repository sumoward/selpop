import { describe, expect, it } from 'vitest';
import { runTransformPipeline } from '../src/core/pipeline';

describe('CSP-safe transform pipeline', () => {
  it('chains trim, slugify, and prefix_suffix steps', () => {
    const out = runTransformPipeline('  Hello, World! 2026  ', [
      { op: 'trim' },
      { op: 'slugify' },
      { op: 'prefix_suffix', prefix: '/posts/', suffix: '/' },
    ]);
    expect(out).toBe('/posts/hello-world-2026/');
  });

  it('supports base64 and url encode/decode round-trips', () => {
    const encoded = runTransformPipeline('SelPop Rocks!', [
      { op: 'base64_encode' },
      { op: 'url_encode' },
    ]);
    const decoded = runTransformPipeline(encoded, [
      { op: 'url_decode' },
      { op: 'base64_decode' },
    ]);
    expect(decoded).toBe('SelPop Rocks!');
  });

  it('extracts nested values from JSON by dot path', () => {
    const input = '{"user":{"roles":["admin","editor"]}}';
    const out = runTransformPipeline(input, [
      { op: 'json_extract', path: 'user.roles.0' },
      { op: 'uppercase' },
    ]);
    expect(out).toBe('ADMIN');
  });

  it('runs regex_extract, regex_replace, split_join, and template with capture groups', () => {
    const out = runTransformPipeline(
      'ticket: PROJ-42',
      [
        { op: 'regex_extract', pattern: '([A-Z]+-\\d+)', group: 1 },
        { op: 'regex_replace', pattern: '-', replacement: '/' },
        { op: 'template', template: 'https://issues.local/{{text}}?raw={{$1}}' },
      ],
      { groups: ['42'] }
    );
    expect(out).toBe('https://issues.local/PROJ/42?raw=42');
  });

  it('supports split_join and titlecase', () => {
    const out = runTransformPipeline('foo_bar_baz', [
      { op: 'split_join', splitBy: '_', joinWith: ' ' },
      { op: 'titlecase' },
    ]);
    expect(out).toBe('Foo Bar Baz');
  });
});
