import type {
  ActionDefinition,
  ActionExecutionResult,
  ExtensionSettings,
  MatchedAction,
  SiteRules,
} from '../types';
import {
  convertTimezone,
  convertUnit,
  convertUnixTimestamp,
  countStats,
  decodeBase64,
  decodeJwt,
  decodeUrl,
  formatJson,
} from './decoders';
import { runBuiltinDetector } from './detectors';
import { applyTemplate, runTransformPipeline } from './pipeline';

export function domainMatchesPattern(hostname: string, rawPattern: string): boolean {
  const host = hostname.trim().toLowerCase();
  const pattern = rawPattern.trim().toLowerCase();
  if (!host || !pattern) return false;

  if (pattern.startsWith('*.')) {
    const base = pattern.slice(2);
    return host === base || host.endsWith('.' + base);
  }

  if (pattern.includes('*')) {
    const escaped = pattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`).test(host);
  }

  return host === pattern || host.endsWith('.' + pattern);
}

export function shouldRunOnHost(hostname: string, rules: SiteRules): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return false;

  const matched = rules.domains.some((pattern) =>
    domainMatchesPattern(host, pattern)
  );

  if (rules.mode === 'allowlist') {
    return matched;
  }
  // blocklist mode: run everywhere except matched domains
  return !matched;
}

export function matchAction(
  action: ActionDefinition,
  text: string,
  settings: Pick<ExtensionSettings, 'ticketRegex' | 'llm'>
): MatchedAction | null {
  if (!action.enabled) return null;
  if (action.action.type === 'llm' && !settings.llm.enabled) return null;

  const trimmed = text.trim();
  if (!trimmed) return null;

  const matcher = action.matcher;
  switch (matcher.type) {
    case 'always': {
      const min = matcher.minLength ?? 1;
      const max = matcher.maxLength ?? Infinity;
      if (trimmed.length < min || trimmed.length > max) return null;
      return { definition: action, match: trimmed, groups: [] };
    }
    case 'detector': {
      const hit = runBuiltinDetector(matcher.detector, trimmed, {
        ticketRegex: settings.ticketRegex,
      });
      if (!hit) return null;
      return { definition: action, match: trimmed, groups: [] };
    }
    case 'regex': {
      try {
        const re = new RegExp(matcher.pattern, matcher.flags ?? '');
        const m = trimmed.match(re);
        if (!m) return null;
        return {
          definition: action,
          match: m[0],
          groups: m.slice(1).map((g) => g ?? ''),
        };
      } catch {
        return null;
      }
    }
  }
}

export function matchActions(
  text: string,
  settings: ExtensionSettings
): MatchedAction[] {
  const trimmed = text.trim();
  if (trimmed.length < (settings.minSelectionLength ?? 1)) {
    return [];
  }

  const results: MatchedAction[] = [];
  for (const action of settings.actions) {
    const matched = matchAction(action, text, settings);
    if (matched) results.push(matched);
  }
  return results;
}

export function resolveUrlTemplate(
  urlTemplate: string,
  matched: MatchedAction,
  rawText: string,
  settings: Pick<ExtensionSettings, 'ticketBaseUrl'>
): string {
  const withBase = urlTemplate.replace(
    /\{\{ticketBaseUrl\}\}/g,
    settings.ticketBaseUrl.replace(/\/+$/, '')
  );
  return applyTemplate(withBase, rawText.trim(), {
    match: matched.match,
    groups: matched.groups,
  });
}

export function resolveLlmPrompt(
  promptTemplate: string,
  matched: MatchedAction,
  rawText: string
): string {
  return applyTemplate(promptTemplate, rawText.trim(), {
    match: matched.match,
    groups: matched.groups,
  });
}

export function executeLocalAction(
  matched: MatchedAction,
  rawText: string,
  settings: Pick<ExtensionSettings, 'targetTimezones'>
): ActionExecutionResult {
  const { definition } = matched;

  if (definition.action.type === 'builtin') {
    switch (definition.action.handler) {
      case 'decode_jwt':
        return decodeJwt(rawText);
      case 'decode_base64':
        return decodeBase64(rawText);
      case 'decode_url':
        return decodeUrl(rawText);
      case 'convert_timestamp':
        return convertUnixTimestamp(rawText);
      case 'convert_timezone':
        return convertTimezone(rawText, settings.targetTimezones);
      case 'convert_unit':
        return convertUnit(rawText);
      case 'format_json':
        return formatJson(rawText);
      case 'count_stats':
        return countStats(rawText);
    }
  }

  if (definition.action.type === 'transform') {
    try {
      const output = runTransformPipeline(rawText, definition.action.steps, {
        match: matched.match,
        groups: matched.groups,
      });
      return {
        title: definition.name,
        content: output,
        copyText: output,
        isMono: true,
      };
    } catch (err) {
      return {
        title: definition.name,
        content: '',
        error: (err as Error).message,
      };
    }
  }

  return {
    title: definition.name,
    content: '',
    error: `Action type "${definition.action.type}" cannot be executed locally`,
  };
}
