# Privacy Policy — SelPop

SelPop is **local-first and privacy-respecting**: built-in decoders, converters, formatters, and custom transform pipelines run 100% locally in your browser with zero external network requests.

## How Your Data Is Handled

- **Settings, custom actions & API keys:** Stored locally in `chrome.storage.local` on your browser profile. Exporting configuration as JSON/YAML automatically strips API keys.
- **Selected text:** Read only when you highlight text on an enabled page so SelPop can match patterns locally and show the Shadow DOM action bar. Text is never logged, stored remotely, or sent to any developer-operated server.
- **Optional BYOK LLM actions:** Disabled by default. Only if you explicitly enable BYOK LLM actions and click an LLM action in the bar is the highlighted text sent directly from the background service worker to the provider endpoint you configured (OpenAI, Anthropic, Ollama, or custom OpenAI-compatible URL).
- **Zero tracking:** No third-party analytics, telemetry, ads, or accounts exist.
