import { describe, expect, it } from 'vitest';
import {
  exportActions,
  exportSettings,
  importConfig,
} from '../src/core/configCodec';
import { createDefaultSettings } from '../src/core/defaults';

describe('JSON/YAML config import & export', () => {
  it('round-trips full settings in YAML while stripping API keys on export', () => {
    const settings = createDefaultSettings();
    settings.llm.apiKey = 'sk-secret-key';
    settings.theme = 'dark';

    const yamlText = exportSettings(settings, 'yaml', false);
    expect(yamlText).not.toContain('sk-secret-key');
    expect(yamlText).toContain('theme: dark');

    const imported = importConfig(yamlText, settings);
    expect(imported.importedActionsOnly).toBe(false);
    expect(imported.settings.theme).toBe('dark');
    // Existing API key is preserved when imported config omits it
    expect(imported.settings.llm.apiKey).toBe('sk-secret-key');
    expect(imported.settings.actions.length).toBe(settings.actions.length);
  });

  it('imports actions-only arrays in JSON', () => {
    const settings = createDefaultSettings();
    const subset = settings.actions.slice(0, 2);
    const jsonText = exportActions(subset, 'json');

    const imported = importConfig(jsonText, settings);
    expect(imported.importedActionsOnly).toBe(true);
    expect(imported.settings.actions).toHaveLength(2);
  });

  it('throws clear errors on invalid input', () => {
    const settings = createDefaultSettings();
    expect(() => importConfig('', settings)).toThrow(/empty/i);
    expect(() => importConfig('[{"bad": true}]', settings)).toThrow(
      /no valid actions/i
    );
  });
});
