import yaml from 'js-yaml';
import type { ActionDefinition, ExtensionSettings } from '../types';
import { createDefaultSettings } from './defaults';

export type ConfigFormat = 'json' | 'yaml';

export function exportSettings(
  settings: ExtensionSettings,
  format: ConfigFormat,
  includeSecrets = false
): string {
  const clone: ExtensionSettings = structuredClone(settings);
  if (!includeSecrets) {
    clone.llm.apiKey = '';
  }
  if (format === 'yaml') {
    return yaml.dump(clone, { lineWidth: 100, noRefs: true });
  }
  return JSON.stringify(clone, null, 2);
}

export function exportActions(
  actions: ActionDefinition[],
  format: ConfigFormat
): string {
  if (format === 'yaml') {
    return yaml.dump(actions, { lineWidth: 100, noRefs: true });
  }
  return JSON.stringify(actions, null, 2);
}

function isValidAction(item: unknown): item is ActionDefinition {
  if (!item || typeof item !== 'object') return false;
  const obj = item as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id.trim()) return false;
  if (typeof obj.name !== 'string' || !obj.name.trim()) return false;
  if (typeof obj.enabled !== 'boolean') return false;
  if (!obj.matcher || typeof obj.matcher !== 'object') return false;
  if (!obj.action || typeof obj.action !== 'object') return false;

  const matcher = obj.matcher as Record<string, unknown>;
  if (!['always', 'detector', 'regex'].includes(String(matcher.type))) return false;
  if (matcher.type === 'regex' && typeof matcher.pattern !== 'string') return false;
  if (matcher.type === 'detector' && typeof matcher.detector !== 'string') return false;

  const action = obj.action as Record<string, unknown>;
  if (!['builtin', 'url', 'transform', 'llm'].includes(String(action.type))) {
    return false;
  }
  if (action.type === 'url' && typeof action.urlTemplate !== 'string') return false;
  if (action.type === 'transform' && !Array.isArray(action.steps)) return false;
  if (action.type === 'llm' && typeof action.promptTemplate !== 'string') return false;
  if (action.type === 'builtin' && typeof action.handler !== 'string') return false;

  return true;
}

export interface ImportResult {
  settings: ExtensionSettings;
  importedActionsOnly: boolean;
}

export function importConfig(
  raw: string,
  currentSettings: ExtensionSettings
): ImportResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Configuration input is empty');
  }

  let parsed: unknown;
  try {
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      parsed = JSON.parse(trimmed);
    } else {
      parsed = yaml.load(trimmed);
    }
  } catch (err) {
    throw new Error(`Failed to parse JSON/YAML: ${(err as Error).message}`);
  }

  // Case 1: Array of ActionDefinition
  if (Array.isArray(parsed)) {
    const valid = parsed.filter(isValidAction);
    if (valid.length === 0) {
      throw new Error('No valid actions found in array');
    }
    return {
      settings: {
        ...structuredClone(currentSettings),
        actions: valid,
      },
      importedActionsOnly: true,
    };
  }

  // Case 2: Full or partial ExtensionSettings object
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Partial<ExtensionSettings>;
    const defaults = createDefaultSettings();
    const merged: ExtensionSettings = {
      ...defaults,
      ...structuredClone(currentSettings),
      ...(typeof obj.enabled === 'boolean' ? { enabled: obj.enabled } : {}),
      ...(obj.theme && ['auto', 'light', 'dark'].includes(obj.theme)
        ? { theme: obj.theme }
        : {}),
      ...(typeof obj.minSelectionLength === 'number'
        ? { minSelectionLength: Math.max(1, obj.minSelectionLength) }
        : {}),
      ...(typeof obj.ticketBaseUrl === 'string'
        ? { ticketBaseUrl: obj.ticketBaseUrl }
        : {}),
      ...(typeof obj.ticketRegex === 'string' ? { ticketRegex: obj.ticketRegex } : {}),
      ...(Array.isArray(obj.targetTimezones)
        ? { targetTimezones: obj.targetTimezones.map(String) }
        : {}),
      siteRules: obj.siteRules
        ? {
            mode:
              obj.siteRules.mode === 'allowlist' ? 'allowlist' : 'blocklist',
            domains: Array.isArray(obj.siteRules.domains)
              ? obj.siteRules.domains.map(String)
              : currentSettings.siteRules.domains,
          }
        : currentSettings.siteRules,
      llm: obj.llm
        ? {
            ...currentSettings.llm,
            ...obj.llm,
            // Keep existing API key if imported config stripped it
            apiKey: obj.llm.apiKey || currentSettings.llm.apiKey,
          }
        : currentSettings.llm,
      actions: Array.isArray(obj.actions)
        ? obj.actions.filter(isValidAction)
        : currentSettings.actions,
    };

    if (Array.isArray(obj.actions) && merged.actions.length === 0) {
      throw new Error('Imported settings contained no valid actions');
    }

    return { settings: merged, importedActionsOnly: false };
  }

  throw new Error('Expected a JSON/YAML object or array of actions');
}
