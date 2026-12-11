import { domainMatchesPattern, shouldRunOnHost } from '../core/matcher';
import { loadSettings, saveSettings } from '../storage';
import type { ExtensionSettings } from '../types';

const globalEnabledEl = document.getElementById('global-enabled') as HTMLInputElement;
const currentHostEl = document.getElementById('current-host') as HTMLDivElement;
const siteStatusEl = document.getElementById('site-status') as HTMLDivElement;
const toggleSiteBtn = document.getElementById('toggle-site-btn') as HTMLButtonElement;
const openOptionsBtn = document.getElementById('open-options-btn') as HTMLButtonElement;

let settings: ExtensionSettings;
let currentHost = '';

function render(): void {
  globalEnabledEl.checked = settings.enabled;

  if (!currentHost) {
    currentHostEl.textContent = 'Unsupported page';
    siteStatusEl.textContent = 'SelPop runs on http/https pages.';
    siteStatusEl.className = 'site-status';
    toggleSiteBtn.disabled = true;
    return;
  }

  currentHostEl.textContent = currentHost;
  toggleSiteBtn.disabled = false;

  const allowed = shouldRunOnHost(currentHost, settings.siteRules);
  if (!settings.enabled) {
    siteStatusEl.textContent = 'Disabled globally';
    siteStatusEl.className = 'site-status muted';
  } else if (allowed) {
    siteStatusEl.textContent = 'Active on this site';
    siteStatusEl.className = 'site-status active';
  } else {
    siteStatusEl.textContent = 'Muted on this site';
    siteStatusEl.className = 'site-status muted';
  }

  if (settings.siteRules.mode === 'blocklist') {
    toggleSiteBtn.textContent = allowed ? 'Mute on this site' : 'Unmute on this site';
  } else {
    toggleSiteBtn.textContent = allowed
      ? 'Remove from allowlist'
      : 'Allow on this site';
  }
}

async function init(): Promise<void> {
  settings = await loadSettings();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.url) {
      const parsed = new URL(tab.url);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        currentHost = parsed.hostname;
      }
    }
  } catch {
    currentHost = '';
  }

  render();

  globalEnabledEl.addEventListener('change', async () => {
    settings.enabled = globalEnabledEl.checked;
    await saveSettings(settings);
    render();
  });

  toggleSiteBtn.addEventListener('click', async () => {
    if (!currentHost) return;
    const isListed = settings.siteRules.domains.some((d) =>
      domainMatchesPattern(currentHost, d)
    );
    if (isListed) {
      settings.siteRules.domains = settings.siteRules.domains.filter(
        (d) => !domainMatchesPattern(currentHost, d)
      );
    } else {
      settings.siteRules.domains.push(currentHost);
    }
    await saveSettings(settings);
    render();
  });

  openOptionsBtn.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
}

void init();
