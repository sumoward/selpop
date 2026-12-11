import { loadSettings } from '../storage';
import type { LlmConfig, LlmResponse, RuntimeMessage } from '../types';

async function callLlm(
  config: LlmConfig,
  prompt: string,
  systemPrompt?: string
): Promise<LlmResponse> {
  if (!config.enabled) {
    return { ok: false, error: 'LLM actions are disabled in SelPop Options.' };
  }
  if (!config.endpoint.trim()) {
    return { ok: false, error: 'No LLM endpoint configured in SelPop Options.' };
  }
  if (config.provider !== 'ollama' && !config.apiKey.trim()) {
    return {
      ok: false,
      error: `Missing API key for ${config.provider}. Add it in SelPop Options.`,
    };
  }

  try {
    if (config.provider === 'anthropic') {
      const res = await fetch(config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': config.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: config.model,
          max_tokens: config.maxTokens || 400,
          temperature: config.temperature ?? 0.2,
          ...(systemPrompt ? { system: systemPrompt } : {}),
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        return { ok: false, error: `Anthropic API ${res.status}: ${body.slice(0, 200)}` };
      }
      const data = await res.json();
      const text =
        Array.isArray(data.content)
          ? data.content
              .filter((c: { type: string }) => c.type === 'text')
              .map((c: { text: string }) => c.text)
              .join('\n')
          : '';
      return { ok: true, text: text || '(empty response)' };
    }

    if (config.provider === 'ollama' && config.endpoint.includes('/api/chat')) {
      const messages = [
        ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
        { role: 'user', content: prompt },
      ];
      const res = await fetch(config.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: config.model,
          messages,
          stream: false,
          options: { temperature: config.temperature ?? 0.2 },
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        return { ok: false, error: `Ollama API ${res.status}: ${body.slice(0, 200)}` };
      }
      const data = await res.json();
      return { ok: true, text: data.message?.content ?? '(empty response)' };
    }

    // OpenAI / OpenAI-compatible (including Ollama /v1/chat/completions)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (config.apiKey.trim()) {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }
    const messages = [
      ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
      { role: 'user', content: prompt },
    ];
    const res = await fetch(config.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: config.temperature ?? 0.2,
        max_tokens: config.maxTokens || 400,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      return { ok: false, error: `LLM API ${res.status}: ${body.slice(0, 200)}` };
    }
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content ?? '(empty response)';
    return { ok: true, text };
  } catch (err) {
    return { ok: false, error: `Request failed: ${(err as Error).message}` };
  }
}

chrome.runtime.onMessage.addListener(
  (message: RuntimeMessage, _sender, sendResponse) => {
    if (message.type === 'OPEN_URL') {
      try {
        const parsed = new URL(message.url);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          chrome.tabs.create({ url: parsed.toString() });
        }
      } catch {
        // Ignore invalid URLs
      }
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'OPEN_OPTIONS') {
      chrome.runtime.openOptionsPage();
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'LLM_PROMPT') {
      loadSettings()
        .then((settings) =>
          callLlm(settings.llm, message.prompt, message.systemPrompt)
        )
        .then(sendResponse);
      return true; // keep channel open for async response
    }

    return false;
  }
);
