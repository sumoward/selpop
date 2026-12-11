import {
  executeLocalAction,
  matchActions,
  resolveLlmPrompt,
  resolveUrlTemplate,
  shouldRunOnHost,
} from '../core/matcher';
import { loadSettings, onSettingsChanged } from '../storage';
import type {
  ExtensionSettings,
  LlmResponse,
  MatchedAction,
  RuntimeMessage,
} from '../types';
import { SelectionBarUI } from './bar';

let currentSettings: ExtensionSettings | null = null;
let currentSelectedText = '';
let ui: SelectionBarUI | null = null;
let debounceTimer: number | null = null;

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return true;
  if (target.isContentEditable) return true;
  return false;
}

function getSelectionRect(): DOMRect | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return null;
  }
  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    const rects = range.getClientRects();
    return rects.length > 0 ? rects[0] : null;
  }
  return rect;
}

function sendMessage<T = unknown>(message: RuntimeMessage): Promise<T> {
  return chrome.runtime.sendMessage(message);
}

async function handleActionClick(matched: MatchedAction): Promise<void> {
  if (!currentSettings || !ui) return;
  const { definition } = matched;

  if (definition.action.type === 'url') {
    const url = resolveUrlTemplate(
      definition.action.urlTemplate,
      matched,
      currentSelectedText,
      currentSettings
    );
    await sendMessage({ type: 'OPEN_URL', url });
    ui.hide();
    return;
  }

  if (definition.action.type === 'llm') {
    ui.showLoading(definition.name);
    const prompt = resolveLlmPrompt(
      definition.action.promptTemplate,
      matched,
      currentSelectedText
    );
    const res = await sendMessage<LlmResponse>({
      type: 'LLM_PROMPT',
      prompt,
      systemPrompt: definition.action.systemPrompt,
    });
    if (res?.ok) {
      ui.showResult({
        title: definition.name,
        subtitle: currentSettings.llm.model,
        content: res.text ?? '',
        copyText: res.text ?? '',
        isMono: false,
      });
    } else {
      ui.showResult({
        title: definition.name,
        content: '',
        error: res?.error ?? 'LLM request failed',
      });
    }
    return;
  }

  const result = executeLocalAction(matched, currentSelectedText, currentSettings);
  if (
    definition.action.type === 'transform' &&
    definition.action.outputMode === 'copy' &&
    !result.error
  ) {
    try {
      await navigator.clipboard.writeText(result.copyText ?? result.content);
      ui.showResult({
        title: definition.name,
        subtitle: 'Copied to clipboard',
        content: result.content,
        copyText: result.content,
        isMono: true,
      });
      return;
    } catch {
      // Fallback to popover display
    }
  }
  ui.showResult(result);
}

function evaluateSelection(): void {
  if (!currentSettings || !ui) return;
  if (!currentSettings.enabled) {
    ui.hide();
    return;
  }
  if (!shouldRunOnHost(window.location.hostname, currentSettings.siteRules)) {
    ui.hide();
    return;
  }

  const selection = window.getSelection();
  const text = selection?.toString() ?? '';
  if (!text.trim()) {
    ui.hide();
    return;
  }

  const rect = getSelectionRect();
  if (!rect) {
    ui.hide();
    return;
  }

  const matched = matchActions(text, currentSettings);
  if (matched.length === 0) {
    ui.hide();
    return;
  }

  currentSelectedText = text;
  ui.setTheme(currentSettings.theme);
  ui.showBar(rect, matched);
}

function scheduleEvaluate(): void {
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
  }
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    evaluateSelection();
  }, 90);
}

async function init(): Promise<void> {
  currentSettings = await loadSettings();

  ui = new SelectionBarUI({
    onActionClick: (matched) => {
      void handleActionClick(matched);
    },
    onOpenOptions: () => {
      void sendMessage({ type: 'OPEN_OPTIONS' });
    },
  });
  ui.setTheme(currentSettings.theme);

  onSettingsChanged((updated) => {
    currentSettings = updated;
    ui?.setTheme(updated.theme);
    if (
      !updated.enabled ||
      !shouldRunOnHost(window.location.hostname, updated.siteRules)
    ) {
      ui?.hide();
    }
  });

  document.addEventListener('mouseup', (e) => {
    if (ui?.containsEventTarget(e)) return;
    if (isEditableElement(e.target)) return;
    scheduleEvaluate();
  });

  document.addEventListener('keyup', (e) => {
    if (e.key === 'Escape') {
      ui?.hide();
      return;
    }
    if (ui?.containsEventTarget(e)) return;
    if (isEditableElement(e.target)) return;
    if (e.shiftKey || e.key === 'Shift') {
      scheduleEvaluate();
    }
  });

  document.addEventListener('mousedown', (e) => {
    if (ui?.containsEventTarget(e)) return;
    if (ui?.isVisible()) {
      ui.hide();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ui?.isVisible()) {
      ui.hide();
    }
  });

  window.addEventListener(
    'scroll',
    () => {
      if (ui?.isVisible()) ui.hide();
    },
    { passive: true }
  );
}

void init();
