import type {
  ActionExecutionResult,
  MatchedAction,
  ThemeMode,
} from '../types';

const BAR_STYLES = `
:host {
  all: initial;
  position: fixed;
  top: 0;
  left: 0;
  z-index: 2147483647;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
}

.sp-root {
  --sp-bg: rgba(255, 255, 255, 0.96);
  --sp-bg-hover: #f1f5f9;
  --sp-border: rgba(15, 23, 42, 0.14);
  --sp-text: #0f172a;
  --sp-muted: #64748b;
  --sp-accent: #4f46e5;
  --sp-accent-bg: rgba(79, 70, 229, 0.1);
  --sp-error: #dc2626;
  --sp-code-bg: #f8fafc;
  --sp-shadow: 0 10px 30px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(15, 23, 42, 0.08);
  color: var(--sp-text);
  font-size: 13px;
  line-height: 1.4;
}

.sp-root.sp-dark {
  --sp-bg: rgba(24, 24, 27, 0.96);
  --sp-bg-hover: #27272a;
  --sp-border: rgba(255, 255, 255, 0.14);
  --sp-text: #f4f4f5;
  --sp-muted: #a1a1aa;
  --sp-accent: #818cf8;
  --sp-accent-bg: rgba(129, 140, 248, 0.16);
  --sp-error: #f87171;
  --sp-code-bg: #111114;
  --sp-shadow: 0 12px 32px rgba(0, 0, 0, 0.5), 0 2px 8px rgba(0, 0, 0, 0.35);
}

.sp-bar {
  position: fixed;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 10px;
  background: var(--sp-bg);
  border: 1px solid var(--sp-border);
  box-shadow: var(--sp-shadow);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  max-width: calc(100vw - 16px);
  overflow-x: auto;
  scrollbar-width: none;
  animation: sp-fade-in 110ms ease-out;
}

.sp-bar::-webkit-scrollbar {
  display: none;
}

@keyframes sp-fade-in {
  from { opacity: 0; transform: translateY(3px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.sp-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--sp-text);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 5px 9px;
  border-radius: 7px;
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transition: background 100ms ease, color 100ms ease;
}

.sp-btn:hover {
  background: var(--sp-bg-hover);
}

.sp-btn.sp-primary {
  color: var(--sp-accent);
  background: var(--sp-accent-bg);
}

.sp-btn.sp-primary:hover {
  filter: brightness(0.96);
}

.sp-divider {
  width: 1px;
  height: 16px;
  background: var(--sp-border);
  margin: 0 2px;
  flex-shrink: 0;
}

.sp-icon-btn {
  padding: 5px 7px;
  color: var(--sp-muted);
}

.sp-popover {
  position: fixed;
  pointer-events: auto;
  width: min(440px, calc(100vw - 16px));
  max-height: min(360px, calc(100vh - 24px));
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  background: var(--sp-bg);
  border: 1px solid var(--sp-border);
  box-shadow: var(--sp-shadow);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  overflow: hidden;
  animation: sp-fade-in 110ms ease-out;
}

.sp-pop-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border-bottom: 1px solid var(--sp-border);
}

.sp-pop-title-wrap {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.sp-pop-title {
  font-weight: 600;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sp-pop-sub {
  font-size: 11px;
  color: var(--sp-muted);
  white-space: nowrap;
}

.sp-pop-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.sp-pop-body {
  padding: 10px 12px;
  overflow: auto;
  background: var(--sp-code-bg);
  color: var(--sp-text);
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12.5px;
  line-height: 1.5;
}

.sp-pop-body.sp-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}

.sp-pop-error {
  color: var(--sp-error);
}

.sp-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--sp-muted);
}

.sp-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--sp-border);
  border-top-color: var(--sp-accent);
  border-radius: 50%;
  animation: sp-spin 0.7s linear infinite;
}

@keyframes sp-spin {
  to { transform: rotate(360deg); }
}
`;

export interface BarCallbacks {
  onActionClick: (matched: MatchedAction) => void;
  onOpenOptions: () => void;
}

export class SelectionBarUI {
  private host: HTMLElement;
  private shadow: ShadowRoot;
  private rootEl: HTMLDivElement;
  private barEl: HTMLDivElement | null = null;
  private popoverEl: HTMLDivElement | null = null;
  private anchorRect: DOMRect | null = null;
  private theme: ThemeMode = 'auto';

  constructor(private callbacks: BarCallbacks) {
    this.host = document.createElement('selpop-root');
    this.shadow = this.host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = BAR_STYLES;
    this.shadow.appendChild(style);

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'sp-root';
    this.shadow.appendChild(this.rootEl);

    document.documentElement.appendChild(this.host);
  }

  public setTheme(theme: ThemeMode): void {
    this.theme = theme;
    this.applyTheme();
  }

  private applyTheme(): void {
    const isDark =
      this.theme === 'dark' ||
      (this.theme === 'auto' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
    this.rootEl.classList.toggle('sp-dark', isDark);
  }

  public containsEventTarget(event: Event): boolean {
    const path = event.composedPath();
    return path.includes(this.host);
  }

  public isVisible(): boolean {
    return this.barEl !== null || this.popoverEl !== null;
  }

  public showBar(rect: DOMRect, actions: MatchedAction[]): void {
    this.hide();
    this.applyTheme();
    this.anchorRect = rect;

    const bar = document.createElement('div');
    bar.className = 'sp-bar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'SelPop selection actions');

    // Prevent mouse events inside the bar from clearing the page's text selection
    bar.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    const smartActions = actions.filter(
      (a) => a.definition.matcher.type !== 'always'
    );
    const generalActions = actions.filter(
      (a) => a.definition.matcher.type === 'always'
    );

    const addButton = (matched: MatchedAction, isSmart: boolean) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = isSmart ? 'sp-btn sp-primary' : 'sp-btn';
      btn.textContent = matched.definition.shortLabel || matched.definition.name;
      btn.title = matched.definition.description || matched.definition.name;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.callbacks.onActionClick(matched);
      });
      bar.appendChild(btn);
    };

    smartActions.forEach((m) => addButton(m, true));
    if (smartActions.length > 0 && generalActions.length > 0) {
      const div = document.createElement('div');
      div.className = 'sp-divider';
      bar.appendChild(div);
    }
    generalActions.forEach((m) => addButton(m, false));

    // Settings gear button
    const div = document.createElement('div');
    div.className = 'sp-divider';
    bar.appendChild(div);

    const gear = document.createElement('button');
    gear.type = 'button';
    gear.className = 'sp-btn sp-icon-btn';
    gear.textContent = '⚙';
    gear.title = 'SelPop Options';
    gear.setAttribute('aria-label', 'Open SelPop Options');
    gear.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onOpenOptions();
      this.hide();
    });
    bar.appendChild(gear);

    this.rootEl.appendChild(bar);
    this.barEl = bar;
    this.positionElement(bar, rect, true);
  }

  public showLoading(title: string): void {
    this.showPopoverFrame(title, undefined, (body) => {
      const wrap = document.createElement('div');
      wrap.className = 'sp-loading';
      const spin = document.createElement('span');
      spin.className = 'sp-spinner';
      const label = document.createElement('span');
      label.textContent = 'Running...';
      wrap.append(spin, label);
      body.appendChild(wrap);
    });
  }

  public showResult(result: ActionExecutionResult): void {
    this.showPopoverFrame(
      result.title,
      result.subtitle,
      (body) => {
        if (result.error) {
          body.classList.add('sp-pop-error');
          body.textContent = result.error;
        } else {
          if (result.isMono) body.classList.add('sp-mono');
          body.textContent = result.content;
        }
      },
      result.error ? undefined : (result.copyText ?? result.content)
    );
  }

  private showPopoverFrame(
    title: string,
    subtitle: string | undefined,
    renderBody: (body: HTMLElement) => void,
    copyText?: string
  ): void {
    if (this.popoverEl) {
      this.popoverEl.remove();
      this.popoverEl = null;
    }

    const pop = document.createElement('div');
    pop.className = 'sp-popover';
    pop.setAttribute('role', 'dialog');
    pop.addEventListener('mousedown', (e) => e.stopPropagation());

    const header = document.createElement('div');
    header.className = 'sp-pop-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'sp-pop-title-wrap';
    const titleEl = document.createElement('span');
    titleEl.className = 'sp-pop-title';
    titleEl.textContent = title;
    titleWrap.appendChild(titleEl);

    if (subtitle) {
      const subEl = document.createElement('span');
      subEl.className = 'sp-pop-sub';
      subEl.textContent = subtitle;
      titleWrap.appendChild(subEl);
    }

    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'sp-pop-actions';

    if (copyText !== undefined && copyText.length > 0) {
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'sp-btn sp-primary';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(copyText);
          copyBtn.textContent = 'Copied';
          setTimeout(() => {
            copyBtn.textContent = 'Copy';
          }, 1400);
        } catch {
          copyBtn.textContent = 'Failed';
        }
      });
      actionsWrap.appendChild(copyBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-btn sp-icon-btn';
    closeBtn.textContent = '✕';
    closeBtn.title = 'Close (Esc)';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hide();
    });
    actionsWrap.appendChild(closeBtn);

    header.append(titleWrap, actionsWrap);

    const body = document.createElement('pre');
    body.className = 'sp-pop-body';
    renderBody(body);

    pop.append(header, body);
    this.rootEl.appendChild(pop);
    this.popoverEl = pop;

    const anchor = this.barEl?.getBoundingClientRect() ?? this.anchorRect;
    if (anchor) {
      this.positionElement(pop, anchor, false);
    }
  }

  private positionElement(
    el: HTMLElement,
    anchor: DOMRect,
    preferAbove: boolean
  ): void {
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = el.getBoundingClientRect();

    let left = anchor.left + anchor.width / 2 - rect.width / 2;
    left = Math.max(margin, Math.min(left, vw - rect.width - margin));

    let top: number;
    if (preferAbove) {
      const aboveTop = anchor.top - rect.height - margin;
      if (aboveTop >= margin) {
        top = aboveTop;
      } else {
        top = Math.min(anchor.bottom + margin, vh - rect.height - margin);
      }
    } else {
      const belowTop = anchor.bottom + margin;
      if (belowTop + rect.height <= vh - margin) {
        top = belowTop;
      } else {
        top = Math.max(margin, anchor.top - rect.height - margin);
      }
    }

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  public hide(): void {
    if (this.barEl) {
      this.barEl.remove();
      this.barEl = null;
    }
    if (this.popoverEl) {
      this.popoverEl.remove();
      this.popoverEl = null;
    }
  }
}
