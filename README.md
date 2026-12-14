# SelPop

[![CI](https://github.com/sumoward/selpop/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sumoward/selpop/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4.svg)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)

User-scriptable selection action bar Chrome extension (Manifest V3), inspired by Omapop.

> **Branch / status note:** This `master` branch is the initial placeholder (originally just a one-line README). The full extension implementation — source, tests, CI, store assets, `PRIVACY.md`, and `LICENSE` — lives on the [`main`](https://github.com/sumoward/selpop/tree/main) branch. Documentation below summarises that implementation from the project wiki; check out `main` to build or run it.

![SelPop options page](https://raw.githubusercontent.com/sumoward/selpop/main/store/assets/02-options.png)

_Screenshot from `store/assets/` on the `main` branch._

## About

A lightweight, user-scriptable Manifest V3 Chrome extension (TypeScript, esbuild, and js-yaml) that displays a fast, isolated Shadow DOM action bar whenever you highlight text on any webpage. Inspired by Omapop, it combines deterministic local decoders/converters with declarative CSP-safe transforms and optional BYOK LLM prompts.

Part of Brian Ward's open learning lab at [sumoward.github.io](https://sumoward.github.io).

## Features

- Smart pattern detection and local decoders for JWTs, Base64/Base64URL, URL encoding, Unix timestamps, IANA timezones, units, JSON, and ticket IDs.
- Declarative, MV3 CSP-safe transform pipelines (`trim`, `slugify`, `base64_decode`, `json_extract`, `regex_replace`, `template`, …) with zero `eval`.
- Optional BYOK LLM prompts (OpenAI, Anthropic, Ollama, or OpenAI-compatible) via the background worker; JSON/YAML config import/export with API keys stripped on export; site allowlists/blocklists.

## Install / build (from `main`)

Prerequisites: Node.js, npm, and Google Chrome (Manifest V3).

```bash
git checkout main
npm install
npm run typecheck
npm test
npm run build
```

Then load unpacked in Chrome:

1. Run `npm run build` to generate `dist/`.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the `dist/` directory.

## Usage

Highlight text on any `http://` or `https://` page (for example a JWT, `72 °F`, `1700000000`, or `PROJ-123`) to open the selection bar. Click the SelPop toolbar icon to mute sites and open Options, where custom actions can be added, reordered, toggled, and live-tested.

## Privacy

Permissions are `storage`, `activeTab`, and `http://*/*` / `https://*/*` so the bar can run where you select text. Local decoders run in-page; BYOK LLM prompts go from the background service worker only to the endpoint you configure (see `PRIVACY.md` on the `main` branch).

## Documentation

- [Wiki](https://github.com/sumoward/selpop/wiki) — [Home](https://github.com/sumoward/selpop/wiki/Home), [Setup and Build](https://github.com/sumoward/selpop/wiki/Setup-and-Build), [Architecture](https://github.com/sumoward/selpop/wiki/Architecture), [Usage and FAQ](https://github.com/sumoward/selpop/wiki/Usage-and-FAQ)
- [AI & Agent Lessons Learned](https://github.com/sumoward/selpop/wiki/AI-Lessons-Learned)
- [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

## Licence

[MIT](LICENSE) © Brian Ward.
