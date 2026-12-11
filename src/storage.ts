import type { ExtensionSettings } from './types';
import { createDefaultSettings } from './core/defaults';

const STORAGE_KEY = 'selpop_settings_v1';

export async function loadSettings(): Promise<ExtensionSettings> {
  const defaults = createDefaultSettings();
  try {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    const saved = result[STORAGE_KEY] as Partial<ExtensionSettings> | undefined;
    if (!saved) return defaults;
    return {
      ...defaults,
      ...saved,
      siteRules: {
        ...defaults.siteRules,
        ...(saved.siteRules ?? {}),
      },
      llm: {
        ...defaults.llm,
        ...(saved.llm ?? {}),
      },
      actions: Array.isArray(saved.actions) ? saved.actions : defaults.actions,
    };
  } catch {
    return defaults;
  }
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}

export function onSettingsChanged(
  callback: (settings: ExtensionSettings) => void
): () => void {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string
  ) => {
    if (area === 'local' && changes[STORAGE_KEY]) {
      loadSettings().then(callback);
    }
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
