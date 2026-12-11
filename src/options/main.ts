import {
  exportActions,
  exportSettings,
  importConfig,
  type ConfigFormat,
} from '../core/configCodec';
import { createDefaultSettings } from '../core/defaults';
import {
  executeLocalAction,
  matchActions,
  resolveLlmPrompt,
  resolveUrlTemplate,
} from '../core/matcher';
import { loadSettings, saveSettings } from '../storage';
import type {
  ActionDefinition,
  ActionKind,
  ActionMatcher,
  BuiltinDetectorType,
  ExtensionSettings,
  LlmProvider,
  ThemeMode,
  TransformStep,
} from '../types';

let settings: ExtensionSettings;

const PROVIDER_DEFAULTS: Record<LlmProvider, { endpoint: string; model: string }> = {
  openai: {
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
  },
  anthropic: {
    endpoint: 'https://api.anthropic.com/v1/messages',
    model: 'claude-3-5-haiku-latest',
  },
  ollama: {
    endpoint: 'http://localhost:11434/api/chat',
    model: 'llama3.2',
  },
  custom: {
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
  },
};

function showToast(msg: string): void {
  const toast = document.getElementById('save-toast')!;
  toast.textContent = msg;
  window.setTimeout(() => {
    if (toast.textContent === msg) toast.textContent = '';
  }, 2200);
}

async function persist(msg = 'Saved'): Promise<void> {
  await saveSettings(settings);
  showToast(msg);
  renderSandbox();
}

function describeMatcher(m: ActionMatcher): string {
  if (m.type === 'detector') return `Detector: ${m.detector}`;
  if (m.type === 'regex') return `Regex: /${m.pattern}/${m.flags ?? ''}`;
  const parts: string[] = ['Always'];
  if (m.minLength) parts.push(`min ${m.minLength}`);
  if (m.maxLength) parts.push(`max ${m.maxLength}`);
  return parts.join(' · ');
}

function renderActions(): void {
  const list = document.getElementById('actions-list')!;
  list.innerHTML = '';

  settings.actions.forEach((act, index) => {
    const row = document.createElement('div');
    row.className = `action-row${act.enabled ? '' : ' disabled'}`;

    const main = document.createElement('div');
    main.className = 'action-main';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = act.enabled;
    checkbox.title = 'Toggle action';
    checkbox.addEventListener('change', async () => {
      act.enabled = checkbox.checked;
      await persist();
      renderActions();
    });

    const info = document.createElement('div');
    info.className = 'action-info';

    const titleLine = document.createElement('div');
    titleLine.className = 'action-title-line';

    const nameEl = document.createElement('span');
    nameEl.className = 'action-name';
    nameEl.textContent = act.name;

    const kindBadge = document.createElement('span');
    kindBadge.className = 'badge';
    kindBadge.textContent = act.action.type.toUpperCase();

    titleLine.append(nameEl, kindBadge);

    if (act.builtin) {
      const b = document.createElement('span');
      b.className = 'badge badge-muted';
      b.textContent = 'Built-in';
      titleLine.appendChild(b);
    }

    const meta = document.createElement('div');
    meta.className = 'action-meta';
    meta.textContent = `${describeMatcher(act.matcher)}${act.description ? ` — ${act.description}` : ''}`;

    info.append(titleLine, meta);
    main.append(checkbox, info);

    const controls = document.createElement('div');
    controls.className = 'action-controls';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'icon-btn';
    upBtn.textContent = '↑';
    upBtn.title = 'Move up';
    upBtn.disabled = index === 0;
    upBtn.addEventListener('click', async () => {
      const [item] = settings.actions.splice(index, 1);
      settings.actions.splice(index - 1, 0, item);
      await persist('Reordered');
      renderActions();
    });

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'icon-btn';
    downBtn.textContent = '↓';
    downBtn.title = 'Move down';
    downBtn.disabled = index === settings.actions.length - 1;
    downBtn.addEventListener('click', async () => {
      const [item] = settings.actions.splice(index, 1);
      settings.actions.splice(index + 1, 0, item);
      await persist('Reordered');
      renderActions();
    });

    controls.append(upBtn, downBtn);

    if (act.action.type !== 'builtin') {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-btn';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => openActionModal(act));
      controls.appendChild(editBtn);
    }

    if (!act.builtin) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        settings.actions.splice(index, 1);
        await persist('Deleted action');
        renderActions();
      });
      controls.appendChild(delBtn);
    }

    row.append(main, controls);
    list.appendChild(row);
  });
}

function renderSandbox(): void {
  const input = document.getElementById('sandbox-input') as HTMLInputElement;
  const matchesEl = document.getElementById('sandbox-matches')!;
  const outputEl = document.getElementById('sandbox-output')!;

  const text = input.value;
  matchesEl.innerHTML = '';

  if (!text.trim()) {
    outputEl.classList.add('hidden');
    return;
  }

  const matched = matchActions(text, settings);
  if (matched.length === 0) {
    matchesEl.innerHTML = '<span class="hint">No actions matched this selection.</span>';
    outputEl.classList.add('hidden');
    return;
  }

  for (const m of matched) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      m.definition.matcher.type !== 'always'
        ? 'btn btn-primary'
        : 'btn btn-secondary';
    btn.textContent = m.definition.shortLabel || m.definition.name;
    btn.addEventListener('click', () => {
      outputEl.classList.remove('hidden');
      if (m.definition.action.type === 'url') {
        const url = resolveUrlTemplate(
          m.definition.action.urlTemplate,
          m,
          text,
          settings
        );
        outputEl.textContent = `Opens URL:\n${url}`;
      } else if (m.definition.action.type === 'llm') {
        const prompt = resolveLlmPrompt(
          m.definition.action.promptTemplate,
          m,
          text
        );
        outputEl.textContent = `LLM Prompt (${settings.llm.model}):\n${prompt}`;
      } else {
        const res = executeLocalAction(m, text, settings);
        outputEl.textContent = res.error
          ? `Error: ${res.error}`
          : `${res.title}${res.subtitle ? ` (${res.subtitle})` : ''}\n\n${res.content}`;
      }
    });
    matchesEl.appendChild(btn);
  }
}

function renderSiteRules(): void {
  const modeSelect = document.getElementById('site-mode') as HTMLSelectElement;
  const list = document.getElementById('site-domain-list')!;
  modeSelect.value = settings.siteRules.mode;
  list.innerHTML = '';

  if (settings.siteRules.domains.length === 0) {
    const li = document.createElement('li');
    li.className = 'hint';
    li.textContent =
      settings.siteRules.mode === 'blocklist'
        ? 'No muted domains yet — SelPop runs on all websites.'
        : 'Allowlist is empty — add at least one domain to activate SelPop.';
    list.appendChild(li);
    return;
  }

  settings.siteRules.domains.forEach((domain, idx) => {
    const li = document.createElement('li');
    li.className = 'domain-item';
    const span = document.createElement('span');
    span.textContent = domain;
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'icon-btn';
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', async () => {
      settings.siteRules.domains.splice(idx, 1);
      await persist('Updated site rules');
      renderSiteRules();
    });
    li.append(span, removeBtn);
    list.appendChild(li);
  });
}

function renderLlmForm(): void {
  (document.getElementById('llm-enabled') as HTMLInputElement).checked =
    settings.llm.enabled;
  (document.getElementById('llm-provider') as HTMLSelectElement).value =
    settings.llm.provider;
  (document.getElementById('llm-model') as HTMLInputElement).value =
    settings.llm.model;
  (document.getElementById('llm-endpoint') as HTMLInputElement).value =
    settings.llm.endpoint;
  (document.getElementById('llm-apikey') as HTMLInputElement).value =
    settings.llm.apiKey;
  (document.getElementById('llm-temp') as HTMLInputElement).value = String(
    settings.llm.temperature
  );
  (document.getElementById('llm-max-tokens') as HTMLInputElement).value = String(
    settings.llm.maxTokens
  );
}

function renderGeneralForm(): void {
  (document.getElementById('opt-global-enabled') as HTMLInputElement).checked =
    settings.enabled;
  (document.getElementById('gen-theme') as HTMLSelectElement).value =
    settings.theme;
  (document.getElementById('gen-min-len') as HTMLInputElement).value = String(
    settings.minSelectionLength
  );
  (document.getElementById('gen-ticket-url') as HTMLInputElement).value =
    settings.ticketBaseUrl;
  (document.getElementById('gen-ticket-regex') as HTMLInputElement).value =
    settings.ticketRegex;
  (document.getElementById('gen-timezones') as HTMLTextAreaElement).value =
    settings.targetTimezones.join('\n');
}

function refreshExportBox(): void {
  const format = (document.getElementById('io-format') as HTMLSelectElement)
    .value as ConfigFormat;
  const scope = (document.getElementById('io-scope') as HTMLSelectElement).value;
  const textarea = document.getElementById('io-textarea') as HTMLTextAreaElement;
  textarea.value =
    scope === 'actions'
      ? exportActions(settings.actions, format)
      : exportSettings(settings, format, false);
}

// Modal logic
const modal = document.getElementById('action-modal') as HTMLDialogElement;
const matcherTypeEl = document.getElementById('act-matcher-type') as HTMLSelectElement;
const kindTypeEl = document.getElementById('act-kind-type') as HTMLSelectElement;

function syncModalVisibility(): void {
  const m = matcherTypeEl.value;
  document.getElementById('matcher-always-fields')!.classList.toggle('hidden', m !== 'always');
  document.getElementById('matcher-regex-fields')!.classList.toggle('hidden', m !== 'regex');
  document.getElementById('matcher-detector-fields')!.classList.toggle('hidden', m !== 'detector');

  const k = kindTypeEl.value;
  document.getElementById('kind-url-fields')!.classList.toggle('hidden', k !== 'url');
  document.getElementById('kind-transform-fields')!.classList.toggle('hidden', k !== 'transform');
  document.getElementById('kind-llm-fields')!.classList.toggle('hidden', k !== 'llm');
}

function openActionModal(existing?: ActionDefinition): void {
  const modalError = document.getElementById('modal-error')!;
  modalError.textContent = '';

  (document.getElementById('modal-title') as HTMLElement).textContent = existing
    ? `Edit: ${existing.name}`
    : 'New Custom Action';

  (document.getElementById('act-id') as HTMLInputElement).value = existing?.id ?? '';
  (document.getElementById('act-name') as HTMLInputElement).value = existing?.name ?? '';
  (document.getElementById('act-short') as HTMLInputElement).value = existing?.shortLabel ?? '';
  (document.getElementById('act-desc') as HTMLInputElement).value = existing?.description ?? '';

  matcherTypeEl.value = existing?.matcher.type ?? 'always';
  if (existing?.matcher.type === 'always') {
    (document.getElementById('act-min-len') as HTMLInputElement).value = String(
      existing.matcher.minLength ?? 2
    );
    (document.getElementById('act-max-len') as HTMLInputElement).value =
      existing.matcher.maxLength ? String(existing.matcher.maxLength) : '';
  } else if (existing?.matcher.type === 'regex') {
    (document.getElementById('act-regex-pattern') as HTMLInputElement).value =
      existing.matcher.pattern;
    (document.getElementById('act-regex-flags') as HTMLInputElement).value =
      existing.matcher.flags ?? '';
  } else if (existing?.matcher.type === 'detector') {
    (document.getElementById('act-detector') as HTMLSelectElement).value =
      existing.matcher.detector;
  }

  kindTypeEl.value =
    existing && existing.action.type !== 'builtin' ? existing.action.type : 'url';
  if (existing?.action.type === 'url') {
    (document.getElementById('act-url-template') as HTMLInputElement).value =
      existing.action.urlTemplate;
  } else {
    (document.getElementById('act-url-template') as HTMLInputElement).value = '';
  }

  if (existing?.action.type === 'transform') {
    (document.getElementById('act-transform-steps') as HTMLTextAreaElement).value =
      JSON.stringify(existing.action.steps, null, 2);
  } else {
    (document.getElementById('act-transform-steps') as HTMLTextAreaElement).value =
      '[\n  { "op": "trim" },\n  { "op": "slugify" }\n]';
  }

  if (existing?.action.type === 'llm') {
    (document.getElementById('act-llm-prompt') as HTMLTextAreaElement).value =
      existing.action.promptTemplate;
    (document.getElementById('act-llm-system') as HTMLInputElement).value =
      existing.action.systemPrompt ?? '';
  } else {
    (document.getElementById('act-llm-prompt') as HTMLTextAreaElement).value = '';
    (document.getElementById('act-llm-system') as HTMLInputElement).value = '';
  }

  syncModalVisibility();
  modal.showModal();
}

function wireEvents(): void {
  // Tabs
  document.querySelectorAll<HTMLButtonElement>('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
      document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.dataset.tab!;
      document.getElementById(`tab-${target}`)!.classList.add('active');
      if (target === 'io') refreshExportBox();
    });
  });

  // Global toggle
  document.getElementById('opt-global-enabled')!.addEventListener('change', async (e) => {
    settings.enabled = (e.target as HTMLInputElement).checked;
    await persist();
  });

  // Sandbox
  const sandboxInput = document.getElementById('sandbox-input') as HTMLInputElement;
  sandboxInput.addEventListener('input', renderSandbox);
  document.querySelectorAll<HTMLButtonElement>('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      sandboxInput.value = chip.dataset.sample ?? '';
      renderSandbox();
    });
  });

  // New action modal
  document.getElementById('btn-new-action')!.addEventListener('click', () => openActionModal());
  document.getElementById('modal-close')!.addEventListener('click', () => modal.close());
  document.getElementById('modal-cancel')!.addEventListener('click', () => modal.close());
  matcherTypeEl.addEventListener('change', syncModalVisibility);
  kindTypeEl.addEventListener('change', syncModalVisibility);

  document.getElementById('action-form')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('modal-error')!;
    errorEl.textContent = '';

    const id = (document.getElementById('act-id') as HTMLInputElement).value.trim();
    const name = (document.getElementById('act-name') as HTMLInputElement).value.trim();
    const shortLabel =
      (document.getElementById('act-short') as HTMLInputElement).value.trim() || name;
    const description = (document.getElementById('act-desc') as HTMLInputElement).value.trim();

    let matcher: ActionMatcher;
    if (matcherTypeEl.value === 'regex') {
      const pattern = (document.getElementById('act-regex-pattern') as HTMLInputElement).value.trim();
      const flags = (document.getElementById('act-regex-flags') as HTMLInputElement).value.trim();
      if (!pattern) {
        errorEl.textContent = 'Regex pattern is required.';
        return;
      }
      try {
        new RegExp(pattern, flags);
      } catch (err) {
        errorEl.textContent = `Invalid regex: ${(err as Error).message}`;
        return;
      }
      matcher = { type: 'regex', pattern, ...(flags ? { flags } : {}) };
    } else if (matcherTypeEl.value === 'detector') {
      const detector = (document.getElementById('act-detector') as HTMLSelectElement)
        .value as BuiltinDetectorType;
      matcher = { type: 'detector', detector };
    } else {
      const minLength = Number((document.getElementById('act-min-len') as HTMLInputElement).value) || 1;
      const maxRaw = (document.getElementById('act-max-len') as HTMLInputElement).value.trim();
      matcher = {
        type: 'always',
        minLength,
        ...(maxRaw ? { maxLength: Number(maxRaw) } : {}),
      };
    }

    let action: ActionKind;
    if (kindTypeEl.value === 'url') {
      const urlTemplate = (document.getElementById('act-url-template') as HTMLInputElement).value.trim();
      if (!urlTemplate) {
        errorEl.textContent = 'URL template is required.';
        return;
      }
      action = { type: 'url', urlTemplate };
    } else if (kindTypeEl.value === 'transform') {
      const rawSteps = (document.getElementById('act-transform-steps') as HTMLTextAreaElement).value;
      try {
        const steps = JSON.parse(rawSteps) as TransformStep[];
        if (!Array.isArray(steps) || steps.length === 0) {
          errorEl.textContent = 'Transform steps must be a non-empty JSON array.';
          return;
        }
        action = { type: 'transform', steps };
      } catch (err) {
        errorEl.textContent = `Invalid JSON steps: ${(err as Error).message}`;
        return;
      }
    } else {
      const promptTemplate = (document.getElementById('act-llm-prompt') as HTMLTextAreaElement).value.trim();
      const systemPrompt = (document.getElementById('act-llm-system') as HTMLInputElement).value.trim();
      if (!promptTemplate) {
        errorEl.textContent = 'Prompt template is required.';
        return;
      }
      action = {
        type: 'llm',
        promptTemplate,
        ...(systemPrompt ? { systemPrompt } : {}),
      };
    }

    const existingIdx = id ? settings.actions.findIndex((a) => a.id === id) : -1;
    if (existingIdx >= 0) {
      settings.actions[existingIdx] = {
        ...settings.actions[existingIdx],
        name,
        shortLabel,
        description,
        matcher,
        action,
      };
    } else {
      settings.actions.push({
        id: `custom-${Date.now()}`,
        name,
        shortLabel,
        description,
        enabled: true,
        builtin: false,
        matcher,
        action,
      });
    }

    await persist('Saved action');
    renderActions();
    modal.close();
  });

  // Site rules
  document.getElementById('site-mode')!.addEventListener('change', async (e) => {
    settings.siteRules.mode = (e.target as HTMLSelectElement).value as
      | 'blocklist'
      | 'allowlist';
    await persist('Updated site rule mode');
    renderSiteRules();
  });

  document.getElementById('btn-add-domain')!.addEventListener('click', async () => {
    const input = document.getElementById('site-domain-input') as HTMLInputElement;
    const raw = input.value.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!raw) return;
    if (!settings.siteRules.domains.includes(raw)) {
      settings.siteRules.domains.push(raw);
      await persist('Added domain');
      renderSiteRules();
    }
    input.value = '';
  });

  // LLM
  document.getElementById('llm-provider')!.addEventListener('change', (e) => {
    const provider = (e.target as HTMLSelectElement).value as LlmProvider;
    const defaults = PROVIDER_DEFAULTS[provider];
    (document.getElementById('llm-endpoint') as HTMLInputElement).value = defaults.endpoint;
    (document.getElementById('llm-model') as HTMLInputElement).value = defaults.model;
  });

  document.getElementById('btn-save-llm')!.addEventListener('click', async () => {
    settings.llm = {
      enabled: (document.getElementById('llm-enabled') as HTMLInputElement).checked,
      provider: (document.getElementById('llm-provider') as HTMLSelectElement).value as LlmProvider,
      endpoint: (document.getElementById('llm-endpoint') as HTMLInputElement).value.trim(),
      apiKey: (document.getElementById('llm-apikey') as HTMLInputElement).value.trim(),
      model: (document.getElementById('llm-model') as HTMLInputElement).value.trim(),
      temperature: Number((document.getElementById('llm-temp') as HTMLInputElement).value) || 0.2,
      maxTokens: Number((document.getElementById('llm-max-tokens') as HTMLInputElement).value) || 400,
    };
    await persist('Saved LLM settings');
  });

  // General
  document.getElementById('btn-save-general')!.addEventListener('click', async () => {
    settings.theme = (document.getElementById('gen-theme') as HTMLSelectElement)
      .value as ThemeMode;
    settings.minSelectionLength = Math.max(
      1,
      Number((document.getElementById('gen-min-len') as HTMLInputElement).value) || 2
    );
    settings.ticketBaseUrl = (document.getElementById('gen-ticket-url') as HTMLInputElement).value.trim();
    settings.ticketRegex = (document.getElementById('gen-ticket-regex') as HTMLInputElement).value.trim();
    settings.targetTimezones = (document.getElementById('gen-timezones') as HTMLTextAreaElement).value
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    await persist('Saved general settings');
  });

  // Import / Export
  document.getElementById('io-format')!.addEventListener('change', refreshExportBox);
  document.getElementById('io-scope')!.addEventListener('change', refreshExportBox);
  document.getElementById('btn-refresh-export')!.addEventListener('click', refreshExportBox);

  document.getElementById('btn-copy-export')!.addEventListener('click', async () => {
    const val = (document.getElementById('io-textarea') as HTMLTextAreaElement).value;
    await navigator.clipboard.writeText(val);
    showToast('Copied config');
  });

  document.getElementById('btn-download-export')!.addEventListener('click', () => {
    const format = (document.getElementById('io-format') as HTMLSelectElement).value;
    const val = (document.getElementById('io-textarea') as HTMLTextAreaElement).value;
    const blob = new Blob([val], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `selpop-config.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('btn-import-config')!.addEventListener('click', async () => {
    const status = document.getElementById('io-status')!;
    const raw = (document.getElementById('io-textarea') as HTMLTextAreaElement).value;
    try {
      const res = importConfig(raw, settings);
      settings = res.settings;
      await persist('Imported config');
      renderAll();
      status.textContent = res.importedActionsOnly
        ? `Imported ${settings.actions.length} actions.`
        : 'Imported full configuration successfully.';
    } catch (err) {
      status.textContent = `Import error: ${(err as Error).message}`;
    }
  });

  document.getElementById('io-file')!.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const text = await file.text();
    (document.getElementById('io-textarea') as HTMLTextAreaElement).value = text;
  });

  document.getElementById('btn-reset-defaults')!.addEventListener('click', async () => {
    settings = createDefaultSettings();
    await persist('Reset to defaults');
    renderAll();
    refreshExportBox();
  });
}

function renderAll(): void {
  renderActions();
  renderSiteRules();
  renderLlmForm();
  renderGeneralForm();
  renderSandbox();
}

async function init(): Promise<void> {
  settings = await loadSettings();
  wireEvents();
  renderAll();
}

void init();
