# SelPop — User-Scriptable Selection Action Bar

[![CI](https://github.com/sumoward/selpop/actions/workflows/ci.yml/badge.svg)](https://github.com/sumoward/selpop/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4.svg)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/sumoward)

A lightweight Manifest V3 Chrome extension inspired by [Omapop](https://omarchyarchive.com/plugins/). Highlight text on any webpage to get a fast, isolated Shadow DOM action bar with smart pattern-matched decoders, converters, ticket openers, CSP-safe transform pipelines, and optional BYOK LLM prompts.

![SelPop Options](store/assets/02-options.png)

## Features

- **Isolated Shadow DOM Selection Bar**: Auto-positioned inside the viewport beside highlighted text, light/dark theme-aware (`auto`, `light`, `dark`), dismissible on `Escape`, scroll, or click outside.
- **Smart Pattern-Matched Actions**:
  - Decode **JWT** headers, payloads, and `iat`/`nbf`/`exp` claims
  - Decode **Base64** / Base64URL and **URL-encoded** strings
  - Convert **Unix timestamps** (seconds & milliseconds) to UTC, local, and relative time
  - Convert **timezones** (abbreviations like `3:30 PM EST`, `14:00 UTC`, or ISO-8601 timestamps) across configurable IANA zones
  - Convert **units** (length, weight, temperature, data sizes, speed)
  - Format/prettify **JSON** and count **words/characters/lines/bytes**
  - Open **ticket IDs** (e.g. `PROJ-123`) in Jira or Linear, or search selected text with custom URL templates
- **User-Scriptable Actions (MV3 CSP-Safe)**:
  - Options page to add, edit, toggle, reorder, and live-test custom actions
  - Supports **URL templates** (`{{encoded}}`, `{{text}}`, `{{$1}}` regex capture groups), declarative **Transform Pipelines** (`trim`, `slugify`, `base64_decode`, `json_extract`, `regex_replace`, `template`, etc. — no `eval`), and **BYOK LLM prompts** (OpenAI, Anthropic, Ollama, or OpenAI-compatible endpoints via background service worker)
  - Full **JSON / YAML** import & export (API keys stripped on export)
- **Site Allowlist / Blocklist**: Mute or allow specific domains (`docs.google.com`, `*.figma.com`) from the toolbar popup or Options page.

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
```

## Load in Chrome

1. Run `npm run build` to generate `dist/`.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the `dist/` directory.
5. Highlight text on any `http://` or `https://` page (e.g. a JWT, `72 °F`, `1700000000`, or `PROJ-123`) to use the bar, or click the SelPop toolbar icon to mute sites and open Options.

## Chrome Web Store Packaging

```bash
npm run package:store
```

Outputs a validated Chrome Web Store ZIP under `release/`. Store listing copy, privacy answers, and 1280×800 screenshots live in [`store/`](store/). See [`PRIVACY.md`](PRIVACY.md) and [`LICENSE`](LICENSE).

## Documentation

- [Wiki](https://github.com/sumoward/selpop/wiki) — [Home](https://github.com/sumoward/selpop/wiki/Home), [Setup and Build](https://github.com/sumoward/selpop/wiki/Setup-and-Build), [Architecture](https://github.com/sumoward/selpop/wiki/Architecture), [Usage and FAQ](https://github.com/sumoward/selpop/wiki/Usage-and-FAQ)
- [AI & Agent Lessons Learned](https://github.com/sumoward/selpop/wiki/AI-Lessons-Learned)
- Part of Brian Ward's open learning lab at [sumoward.github.io](https://sumoward.github.io).

## Contributing & security

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Bug reports and feature requests: please use the issue templates.

## Licence

[MIT](LICENSE) © Brian Ward.
