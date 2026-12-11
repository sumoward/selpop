import { describe, expect, it } from 'vitest';
import { createDefaultSettings } from '../src/core/defaults';
import {
  executeLocalAction,
  matchActions,
  resolveUrlTemplate,
  shouldRunOnHost,
} from '../src/core/matcher';

describe('Action matcher & site rules', () => {
  it('matches only relevant smart actions plus always actions', () => {
    const settings = createDefaultSettings();
    const matched = matchActions('PROJ-123', settings);
    const ids = matched.map((m) => m.definition.id);

    expect(ids).toContain('builtin-ticket');
    expect(ids).toContain('builtin-stats');
    expect(ids).toContain('builtin-search-web');
    expect(ids).not.toContain('builtin-jwt');
    expect(ids).not.toContain('builtin-json');
    expect(ids).not.toContain('builtin-llm-explain'); // LLM disabled by default
  });

  it('includes LLM actions when BYOK LLM is enabled', () => {
    const settings = createDefaultSettings();
    settings.llm.enabled = true;
    const matched = matchActions('Explain this concept please', settings);
    const ids = matched.map((m) => m.definition.id);
    expect(ids).toContain('builtin-llm-explain');
    expect(ids).not.toContain('builtin-llm-summarize'); // below 120 chars
  });

  it('resolves URL templates with ticketBaseUrl and regex capture groups', () => {
    const settings = createDefaultSettings();
    settings.ticketBaseUrl = 'https://acme.atlassian.net/browse/';
    settings.actions.push({
      id: 'custom-gh-pr',
      name: 'Open GitHub PR',
      enabled: true,
      matcher: { type: 'regex', pattern: '^([a-z0-9-]+/[a-z0-9-]+)#(\\d+)$', flags: 'i' },
      action: { type: 'url', urlTemplate: 'https://github.com/{{$1}}/pull/{{$2}}' },
    });

    const ticketMatch = matchActions('PROJ-42', settings).find(
      (m) => m.definition.id === 'builtin-ticket'
    )!;
    expect(
      resolveUrlTemplate(
        (ticketMatch.definition.action as { type: 'url'; urlTemplate: string }).urlTemplate,
        ticketMatch,
        'PROJ-42',
        settings
      )
    ).toBe('https://acme.atlassian.net/browse/PROJ-42');

    const prMatch = matchActions('sumoward/selpop#7', settings).find(
      (m) => m.definition.id === 'custom-gh-pr'
    )!;
    expect(
      resolveUrlTemplate(
        (prMatch.definition.action as { type: 'url'; urlTemplate: string }).urlTemplate,
        prMatch,
        'sumoward/selpop#7',
        settings
      )
    ).toBe('https://github.com/sumoward/selpop/pull/7');
  });

  it('executes custom transform pipeline actions locally', () => {
    const settings = createDefaultSettings();
    settings.actions.push({
      id: 'custom-slug',
      name: 'Slugify',
      enabled: true,
      matcher: { type: 'always', minLength: 2 },
      action: {
        type: 'transform',
        steps: [{ op: 'trim' }, { op: 'slugify' }],
      },
    });
    const matched = matchActions('My Blog Post!', settings).find(
      (m) => m.definition.id === 'custom-slug'
    )!;
    const res = executeLocalAction(matched, 'My Blog Post!', settings);
    expect(res.error).toBeUndefined();
    expect(res.content).toBe('my-blog-post');
  });

  it('evaluates site blocklist and allowlist with exact and wildcard domains', () => {
    expect(
      shouldRunOnHost('docs.google.com', {
        mode: 'blocklist',
        domains: ['docs.google.com'],
      })
    ).toBe(false);
    expect(
      shouldRunOnHost('mail.google.com', {
        mode: 'blocklist',
        domains: ['docs.google.com'],
      })
    ).toBe(true);
    expect(
      shouldRunOnHost('app.figma.com', {
        mode: 'blocklist',
        domains: ['*.figma.com'],
      })
    ).toBe(false);
    expect(
      shouldRunOnHost('github.com', {
        mode: 'allowlist',
        domains: ['github.com', '*.linear.app'],
      })
    ).toBe(true);
    expect(
      shouldRunOnHost('example.com', {
        mode: 'allowlist',
        domains: ['github.com', '*.linear.app'],
      })
    ).toBe(false);
  });
});
