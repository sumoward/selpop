# Chrome Web Store Privacy Practices — SelPop

## Single Purpose Statement
Display an isolated Shadow DOM action bar beside text highlighted by the user on webpages, providing local pattern-matched decoders/converters, user-configured URL/transform actions, and optional user-triggered BYOK LLM actions.

## Permission Justifications
- **`storage`**: Stores user-configured actions, site allowlist/blocklist rules, theme preference, and optional BYOK LLM settings locally in `chrome.storage.local`.
- **`activeTab`**: Reads the active tab's hostname when the user opens the toolbar popup so they can mute or allow the current site in one click.
- **Host permissions (`http://*/*`, `https://*/*`)**: Required so the selection-bar content script can operate on any webpage where the user highlights text (subject to the user's allowlist/blocklist), and so the background service worker can reach user-configured BYOK LLM endpoints when explicitly invoked.

## Remote Code
No. All extension JavaScript is bundled locally; custom user transforms use a declarative pipeline engine with no `eval` or remote scripts.

## Data Usage Disclosures
- **User data collected by the developer**: None. No developer-operated backend, analytics, or telemetry exists.
- **Optional external calls**: Only when the user enables BYOK LLM actions and clicks an LLM action does the extension send the selected text directly to the user's configured LLM endpoint.
- **Privacy Policy URL**: https://github.com/sumoward/selpop/blob/main/PRIVACY.md
