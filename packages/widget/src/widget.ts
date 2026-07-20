import { WidgetClient } from './client';
import { strings, type Strings } from './i18n';
import { renderMarkdown } from './markdown';
import { STYLES } from './styles';

import type { InitOptions, PublicWidgetConfig, ThemeMode, WidgetMessage } from './types';

const SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';

const ICONS = {
  chat: `${SVG}<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  close: `${SVG}<path d="M18 6 6 18M6 6l12 12"/></svg>`,
  send: `${SVG}<path d="M12 19V5M5 12l7-7 7 7"/></svg>`,
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  paperclip: `${SVG}<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>`,
};

/** Launcher glyphs — one per `theme.launcher.icon`. */
const LAUNCHER_ICONS: Record<string, string> = {
  chat: ICONS.chat,
  message: `${SVG}<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/></svg>`,
  sparkles: `${SVG}<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z"/></svg>`,
  help: `${SVG}<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>`,
  bot: `${SVG}<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4M8 16h.01M16 16h.01"/></svg>`,
};

let idCounter = 0;
function uid(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  html?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

interface MessageRefs {
  row: HTMLElement;
  bubble: HTMLElement;
  citations: HTMLElement;
}

/** The embeddable chat widget — self-contained, rendered in a shadow root. */
export class ChatWidget {
  private readonly options: InitOptions;
  private readonly apiBase: string;
  private readonly client: WidgetClient;
  private readonly visitorId: string;

  private config: PublicWidgetConfig | null = null;
  private t: Strings;

  private host!: HTMLElement;
  private shadow!: ShadowRoot;
  private root!: HTMLElement;
  private launcher!: HTMLButtonElement;
  private launcherIconEl!: HTMLSpanElement;
  private badgeEl!: HTMLSpanElement;
  private panel!: HTMLElement;
  private header!: HTMLElement;
  private avatarEl!: HTMLSpanElement;
  private subtitleEl!: HTMLElement;
  private messagesEl!: HTMLElement;
  private suggestionsEl!: HTMLElement;
  private offlineEl!: HTMLElement;
  private input!: HTMLTextAreaElement;
  private sendBtn!: HTMLButtonElement;
  private attachBtn!: HTMLButtonElement;

  private readonly messages: WidgetMessage[] = [];
  private readonly refs = new Map<string, MessageRefs>();
  private conversationId: string | null = null;
  private open = false;
  private streaming = false;
  private controller: AbortController | null = null;
  private lastUserMessage = '';
  private historyLoaded = false;

  constructor(options: InitOptions) {
    this.options = options;
    this.apiBase = (options.apiBase ?? defaultApiBase()).replace(/\/$/, '');
    this.client = new WidgetClient(this.apiBase, options.publicKey);
    this.visitorId = resolveVisitorId();
    this.t = strings(options.locale ?? 'en');
  }

  // ── Lifecycle ────────────────────────────────────────────────────────
  async mount(): Promise<void> {
    this.host = el('div');
    this.host.setAttribute('data-chatbot-pro', '');
    this.shadow = this.host.attachShadow({ mode: 'open' });
    document.body.appendChild(this.host);

    try {
      this.config = await this.client.getConfig();
    } catch {
      // Config unavailable — do not render the launcher.
      return;
    }
    if (!this.config.enabled) return;

    this.t = strings(this.options.locale ?? this.config.locale);
    this.build();
    this.applyTheme();
    this.bindGlobalEvents();

    this.conversationId = localStorage.getItem(this.convKey());
    this.options.onReady?.();
    if (this.options.openOnLoad) this.setOpen(true);
  }

  destroy(): void {
    this.controller?.abort();
    window.removeEventListener('online', this.onNetworkChange);
    window.removeEventListener('offline', this.onNetworkChange);
    this.host?.remove();
  }

  // ── DOM construction ─────────────────────────────────────────────────
  private build(): void {
    const config = this.config!;
    const style = el('style');
    style.textContent = STYLES;
    this.shadow.appendChild(style);

    this.root = el('div', 'cbp-root');
    this.root.setAttribute('data-pos', normalizePosition(this.options.position ?? config.position));
    this.root.setAttribute('data-open', 'false');
    if (this.options.zIndex) this.root.style.setProperty('--cbp-z', String(this.options.zIndex));

    // Launcher. The icon lives in its own span so a themed glyph or uploaded
    // image can replace it without disturbing the label or the badge.
    this.launcher = el('button', 'cbp-launcher');
    this.launcher.type = 'button';
    this.launcher.setAttribute('aria-label', this.t.open);
    this.launcherIconEl = el('span', 'cbp-launcher-icon', ICONS.chat);
    const launcherLabel = el('span', 'cbp-launcher-label', escapeText(config.launcherLabel ?? ''));
    this.badgeEl = el('span', 'cbp-badge');
    this.badgeEl.style.display = 'none';
    this.launcher.append(this.launcherIconEl, launcherLabel, this.badgeEl);
    this.launcher.addEventListener('click', () => this.setOpen(true));

    // Panel
    this.panel = el('div', 'cbp-panel');
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-modal', 'true');
    this.panel.setAttribute('aria-label', config.title);

    this.header = el('div', 'cbp-header');
    // Assistant avatar — shape is driven by the premium `avatarStyle`
    // (`data-avatar`), and hidden entirely when set to "none".
    this.avatarEl = el('span', 'cbp-avatar', ICONS.chat);
    this.avatarEl.setAttribute('aria-hidden', 'true');
    const headerText = el('div', 'cbp-header-text');
    headerText.appendChild(el('div', 'cbp-title', escapeText(config.title)));
    // Always present so the premium status line can take it over later.
    this.subtitleEl = el('div', 'cbp-subtitle', escapeText(config.subtitle ?? ''));
    if (!config.subtitle) this.subtitleEl.style.display = 'none';
    headerText.appendChild(this.subtitleEl);
    const closeBtn = el('button', 'cbp-icon-btn', ICONS.close);
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', this.t.close);
    closeBtn.addEventListener('click', () => this.setOpen(false));
    this.header.append(this.avatarEl, headerText, closeBtn);

    this.offlineEl = el('div', 'cbp-offline', escapeText(this.t.offline));
    this.offlineEl.style.display = 'none';

    this.messagesEl = el('div', 'cbp-messages');
    this.messagesEl.setAttribute('role', 'log');
    this.messagesEl.setAttribute('aria-live', 'polite');
    this.messagesEl.setAttribute('aria-atomic', 'false');

    this.suggestionsEl = el('div', 'cbp-suggestions');

    const composer = el('div', 'cbp-composer');
    // Attachment affordance — hidden unless the premium theme enables it.
    this.attachBtn = el('button', 'cbp-attach', ICONS.paperclip);
    this.attachBtn.type = 'button';
    this.attachBtn.setAttribute('aria-label', this.t.attach);
    this.attachBtn.style.display = 'none';
    this.input = el('textarea', 'cbp-input');
    this.input.rows = 1;
    this.input.placeholder = config.placeholder;
    this.input.setAttribute('aria-label', this.t.inputAria);
    this.input.addEventListener('input', () => this.autosize());
    this.input.addEventListener('keydown', (event) => this.onInputKey(event));
    this.sendBtn = el('button', 'cbp-send', ICONS.send);
    this.sendBtn.type = 'button';
    this.sendBtn.setAttribute('aria-label', this.t.send);
    this.sendBtn.addEventListener('click', () => this.onSendClick());
    composer.append(this.attachBtn, this.input, this.sendBtn);

    this.panel.append(this.header, this.offlineEl, this.messagesEl, this.suggestionsEl, composer);

    if (config.showBranding) {
      const footer = el(
        'div',
        'cbp-footer',
        `<a href="https://chatbotpro.ai" target="_blank" rel="noopener noreferrer">${escapeText(this.t.poweredBy)}</a>`,
      );
      this.panel.appendChild(footer);
    }

    this.root.append(this.launcher, this.panel);
    this.shadow.appendChild(this.root);

    this.panel.addEventListener('keydown', (event) => this.onPanelKey(event));
    this.messagesEl.addEventListener('scroll', () => this.trackScroll());
    this.updateOfflineState();
  }

  private renderGreetingAndSuggestions(): void {
    const config = this.config!;
    if (this.messages.length === 0 && config.greeting) {
      this.appendMessage({ id: uid('a'), role: 'assistant', content: config.greeting });
    }
    this.suggestionsEl.innerHTML = '';
    if (this.messages.length <= 1) {
      for (const question of config.suggestedQuestions) {
        const chip = el('button', 'cbp-chip', escapeText(question));
        chip.type = 'button';
        chip.addEventListener('click', () => this.send(question));
        this.suggestionsEl.appendChild(chip);
      }
    }
  }

  // ── Open / close ─────────────────────────────────────────────────────
  setOpen(next: boolean): void {
    this.open = next;
    this.root.setAttribute('data-open', String(next));
    if (next) {
      if (!this.historyLoaded) void this.loadHistory();
      else if (this.messages.length === 0) this.renderGreetingAndSuggestions();
      this.options.onOpen?.();
      window.setTimeout(() => this.input.focus(), 60);
      this.scrollToBottom();
    } else {
      this.options.onClose?.();
      this.launcher.focus();
    }
  }

  toggle(): void {
    this.setOpen(!this.open);
  }

  private async loadHistory(): Promise<void> {
    this.historyLoaded = true;
    if (this.conversationId) {
      const history = await this.client.getHistory(this.conversationId);
      if (history.length > 0) {
        for (const message of history) this.appendMessage(message);
        this.suggestionsEl.innerHTML = '';
        this.scrollToBottom();
        return;
      }
      // Stale conversation id — start fresh.
      this.conversationId = null;
      localStorage.removeItem(this.convKey());
    }
    this.renderGreetingAndSuggestions();
  }

  // ── Sending ──────────────────────────────────────────────────────────
  private onSendClick(): void {
    if (this.streaming) {
      this.controller?.abort();
      return;
    }
    this.send(this.input.value);
  }

  private onInputKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send(this.input.value);
    }
  }

  private send(text: string): void {
    const message = text.trim();
    if (message === '' || this.streaming) return;
    if (!navigator.onLine) {
      this.updateOfflineState();
      return;
    }

    this.lastUserMessage = message;
    this.input.value = '';
    this.autosize();
    this.suggestionsEl.innerHTML = '';

    this.appendMessage({ id: uid('u'), role: 'user', content: message });
    const assistant: WidgetMessage = {
      id: uid('a'),
      role: 'assistant',
      content: '',
      pending: true,
    };
    this.appendMessage(assistant);

    void this.stream(message, assistant);
  }

  private async stream(message: string, assistant: WidgetMessage): Promise<void> {
    this.setStreaming(true);
    this.controller = new AbortController();
    let content = '';

    try {
      await this.client.streamChat(
        {
          message,
          ...(this.conversationId ? { conversationId: this.conversationId } : {}),
          visitorId: this.visitorId,
          signal: this.controller.signal,
        },
        (update) => {
          switch (update.type) {
            case 'start':
              if (update.conversationId) {
                this.conversationId = update.conversationId;
                localStorage.setItem(this.convKey(), update.conversationId);
              }
              break;
            case 'retrieval':
              assistant.citations = update.citations ?? [];
              break;
            case 'token':
              content += update.text ?? '';
              assistant.content = content;
              assistant.pending = false;
              assistant.streaming = true;
              this.patchMessage(assistant);
              break;
            case 'done': {
              const done = typeof update.message === 'object' ? update.message : undefined;
              assistant.content = done?.content ?? content;
              assistant.pending = false;
              assistant.streaming = false;
              this.patchMessage(assistant);
              this.options.onMessage?.({ role: 'assistant', content: assistant.content });
              break;
            }
            case 'error':
              throw new Error(update.message ?? this.t.errorGeneric);
          }
        },
      );
    } catch (error) {
      if (this.controller?.signal.aborted) {
        assistant.pending = false;
        assistant.streaming = false;
        if (assistant.content === '') this.removeMessage(assistant.id);
        else this.patchMessage(assistant);
      } else {
        const messageText = error instanceof Error ? error.message : this.t.errorGeneric;
        assistant.content = messageText;
        assistant.pending = false;
        assistant.streaming = false;
        assistant.error = true;
        this.patchMessage(assistant);
        this.renderRetry();
        this.options.onError?.(messageText);
      }
    } finally {
      this.setStreaming(false);
      this.controller = null;
    }
  }

  private renderRetry(): void {
    this.suggestionsEl.innerHTML = '';
    const retry = el('button', 'cbp-chip', escapeText(this.t.retry));
    retry.type = 'button';
    retry.addEventListener('click', () => {
      this.suggestionsEl.innerHTML = '';
      this.send(this.lastUserMessage);
    });
    this.suggestionsEl.appendChild(retry);
  }

  private setStreaming(next: boolean): void {
    this.streaming = next;
    this.sendBtn.innerHTML = next ? ICONS.stop : ICONS.send;
    this.sendBtn.setAttribute('aria-label', next ? this.t.minimize : this.t.send);
  }

  // ── Message rendering ────────────────────────────────────────────────
  private appendMessage(message: WidgetMessage): void {
    this.messages.push(message);
    const row = el('div', `cbp-row cbp-${message.role}`);
    const bubble = el('div', 'cbp-bubble');
    const citations = el('div', 'cbp-citations');
    const wrap = el('div');
    wrap.appendChild(bubble);
    wrap.appendChild(citations);
    row.appendChild(wrap);
    this.messagesEl.appendChild(row);
    this.refs.set(message.id, { row, bubble, citations });
    this.patchMessage(message);
    this.scrollToBottom();
  }

  private patchMessage(message: WidgetMessage): void {
    const ref = this.refs.get(message.id);
    if (!ref) return;

    ref.bubble.classList.toggle('cbp-error', Boolean(message.error));

    if (message.pending && message.content === '') {
      ref.bubble.innerHTML =
        '<div class="cbp-typing" aria-label="' +
        escapeAttr(this.t.typing) +
        '"><i></i><i></i><i></i></div>';
    } else if (message.role === 'user') {
      ref.bubble.textContent = message.content;
      ref.bubble.style.whiteSpace = 'pre-wrap';
    } else {
      ref.bubble.innerHTML =
        renderMarkdown(message.content) +
        (message.streaming ? '<span class="cbp-cursor"></span>' : '');
    }

    ref.citations.innerHTML = '';
    if (!message.streaming && message.citations && message.citations.length > 0) {
      message.citations.forEach((citation, index) => {
        const label = citation.title ?? citation.url ?? citation.documentId;
        const inner = `<b>${index + 1}</b><span>${escapeText(label)}</span>`;
        const node = citation.url ? el('a', 'cbp-cite', inner) : el('span', 'cbp-cite', inner);
        if (citation.url && node instanceof HTMLAnchorElement) {
          node.href = citation.url;
          node.target = '_blank';
          node.rel = 'noopener noreferrer';
        }
        ref.citations.appendChild(node);
      });
    }
    this.scrollToBottom();
  }

  private removeMessage(id: string): void {
    const ref = this.refs.get(id);
    ref?.row.remove();
    this.refs.delete(id);
    const index = this.messages.findIndex((message) => message.id === id);
    if (index >= 0) this.messages.splice(index, 1);
  }

  // ── Behavior helpers ─────────────────────────────────────────────────
  private atBottom = true;
  private trackScroll(): void {
    const target = this.messagesEl;
    this.atBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 60;
  }

  private scrollToBottom(): void {
    if (!this.atBottom) return;
    window.requestAnimationFrame(() => {
      this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
    });
  }

  private autosize(): void {
    this.input.style.height = 'auto';
    this.input.style.height = `${Math.min(this.input.scrollHeight, 120)}px`;
  }

  private onPanelKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.setOpen(false);
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = this.panel.querySelectorAll<HTMLElement>(
      'button, [href], textarea, input, [tabindex]:not([tabindex="-1"])',
    );
    if (focusable.length === 0) return;
    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;
    const active = this.shadow.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private readonly onNetworkChange = (): void => this.updateOfflineState();

  private bindGlobalEvents(): void {
    window.addEventListener('online', this.onNetworkChange);
    window.addEventListener('offline', this.onNetworkChange);
  }

  private updateOfflineState(): void {
    const offline = !navigator.onLine;
    this.offlineEl.style.display = offline ? 'block' : 'none';
    this.offlineEl.textContent = offline ? this.t.offline : '';
    this.sendBtn.disabled = offline && !this.streaming;
  }

  // ── Theme ────────────────────────────────────────────────────────────
  private applyTheme(): void {
    const config = this.config!;
    const mode = normalizeTheme(this.options.themeMode ?? (config.themeMode as ThemeMode));
    const resolved =
      mode === 'auto'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
        : mode;
    this.root.setAttribute('data-theme', resolved);
    const primary = this.options.primaryColor ?? config.primaryColor;
    if (primary) this.root.style.setProperty('--cbp-primary', primary);
    const font = this.options.fontFamily ?? config.fontFamily;
    if (font) this.root.style.setProperty('--cbp-font', font);

    this.applyPremiumTheme();

    if (mode === 'auto') {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => {
        this.root.setAttribute('data-theme', event.matches ? 'dark' : 'light');
      });
    }
  }

  /**
   * Map the premium theme onto CSS variables + data attributes. `theme` is only
   * served on paid plans, so a free (or downgraded) store simply keeps the
   * widget's default look with no extra branching here.
   */
  private applyPremiumTheme(): void {
    const theme = this.config?.theme;
    if (!theme) return;
    const style = this.root.style;

    // Accent overrides the legacy primary color unless the embed pins one.
    if (!this.options.primaryColor) style.setProperty('--cbp-primary', theme.accentColor);
    style.setProperty('--cbp-accent', theme.accentColor);
    style.setProperty('--cbp-secondary', theme.secondaryColor);
    style.setProperty('--cbp-radius', `${theme.borderRadius}px`);

    // ── Background ──
    const bg = theme.background;
    const surface =
      bg.type === 'gradient'
        ? `linear-gradient(135deg, ${bg.gradientFrom}, ${bg.gradientTo})`
        : bg.type === 'image' && bg.imageUrl
          ? `url("${bg.imageUrl}") center/cover no-repeat`
          : bg.color;
    style.setProperty('--cbp-bg', surface);
    style.setProperty('--cbp-gradient-from', bg.gradientFrom);
    style.setProperty('--cbp-gradient-to', bg.gradientTo);
    style.setProperty('--cbp-panel-opacity', String(bg.opacity));
    style.setProperty('--cbp-panel-blur', bg.blur > 0 ? `blur(${bg.blur}px)` : 'none');

    // ── Header ──
    const header = theme.header;
    style.setProperty(
      '--cbp-header-bg',
      header.style === 'gradient'
        ? `linear-gradient(135deg, ${header.background}, ${bg.gradientTo})`
        : header.style === 'glass'
          ? `${header.background}26`
          : header.style === 'minimal'
            ? 'transparent'
            : header.background,
    );
    style.setProperty('--cbp-header-fg', header.textColor);

    // ── Chat ──
    const chat = theme.chat;
    style.setProperty('--cbp-user-bg', chat.userBubbleColor);
    style.setProperty('--cbp-user-fg', chat.userTextColor);
    style.setProperty('--cbp-bot-bg', chat.botBubbleColor);
    style.setProperty('--cbp-bot-fg', chat.botTextColor);
    style.setProperty('--cbp-bubble-radius', `${chat.bubbleRadius}px`);

    // ── Input + launcher ──
    style.setProperty('--cbp-input-border', theme.input.borderColor);
    style.setProperty('--cbp-send-bg', theme.input.sendButtonColor);
    style.setProperty('--cbp-launcher-bg', theme.launcher.color);

    // Data attributes let the stylesheet key off the chosen styles/animations.
    const root = this.root;
    root.setAttribute('data-template', theme.template);
    root.setAttribute('data-header', header.style);
    root.setAttribute('data-bubble', chat.bubbleStyle);
    root.setAttribute('data-shadow', chat.bubbleShadow);
    root.setAttribute('data-width', chat.messageWidth);
    root.setAttribute('data-avatar', theme.avatarStyle);
    root.setAttribute('data-button', theme.input.buttonStyle);
    root.setAttribute('data-focus', theme.input.focusStyle);
    root.setAttribute('data-launcher-size', theme.launcher.size);
    root.setAttribute('data-anim-entrance', theme.animations.entrance);
    root.setAttribute('data-anim-message', theme.animations.message);
    root.setAttribute('data-anim-hover', theme.animations.buttonHover);
    root.setAttribute('data-anim-loading', theme.animations.loading);
    root.setAttribute('data-anim-bg', theme.animations.background);
    root.setAttribute('data-anim-card', theme.animations.cardHover);

    this.applyThemeContent(theme);
  }

  /**
   * Theme bits that are markup, not CSS: uploaded logos, the bot name, the
   * online status line, and the attachment/timestamp affordances.
   */
  private applyThemeContent(theme: NonNullable<PublicWidgetConfig['theme']>): void {
    // Company logo in the header — inserted once, before the avatar.
    const existingLogo = this.header.querySelector('.cbp-logo');
    existingLogo?.remove();
    if (theme.header.showLogo && theme.logos.company) {
      const logo = document.createElement('img');
      logo.className = 'cbp-logo';
      logo.src = theme.logos.company;
      logo.alt = '';
      this.header.insertBefore(logo, this.header.firstChild);
    }

    // Bot avatar: an uploaded image replaces the built-in glyph.
    this.avatarEl.style.display = theme.header.showBotIcon ? '' : 'none';
    if (theme.logos.avatar) {
      this.avatarEl.replaceChildren();
      const img = document.createElement('img');
      img.src = theme.logos.avatar;
      img.alt = '';
      this.avatarEl.appendChild(img);
    }

    // Custom launcher image overrides the chosen glyph. Only the icon span is
    // replaced, so the label and badge survive.
    if (theme.logos.launcher) {
      const img = document.createElement('img');
      img.className = 'cbp-launcher-img';
      img.src = theme.logos.launcher;
      img.alt = '';
      this.launcherIconEl.replaceChildren(img);
    } else {
      this.launcherIconEl.innerHTML = LAUNCHER_ICONS[theme.launcher.icon] ?? ICONS.chat;
    }

    // Notification badge.
    this.badgeEl.style.display = theme.launcher.showBadge ? '' : 'none';
    this.badgeEl.textContent = String(theme.launcher.badgeCount);

    // The status line takes over the subtitle slot when it's on.
    if (theme.header.showOnlineStatus) {
      this.subtitleEl.className = 'cbp-subtitle cbp-status';
      this.subtitleEl.textContent = theme.header.onlineLabel;
      this.subtitleEl.style.display = '';
    } else {
      this.subtitleEl.className = 'cbp-subtitle';
      this.subtitleEl.textContent = this.config?.subtitle ?? '';
      this.subtitleEl.style.display = this.config?.subtitle ? '' : 'none';
    }

    this.attachBtn.style.display = theme.input.showAttachment ? '' : 'none';
  }

  private convKey(): string {
    return `cbp_conv_${this.options.publicKey}`;
  }
}

function defaultApiBase(): string {
  const current = document.currentScript as HTMLScriptElement | null;
  if (current?.src) {
    try {
      return new URL(current.src).origin;
    } catch {
      /* fall through */
    }
  }
  return window.location.origin;
}

function resolveVisitorId(): string {
  const key = 'cbp_visitor';
  let value = localStorage.getItem(key);
  if (!value) {
    value =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `v-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
    localStorage.setItem(key, value);
  }
  return value;
}

function normalizeTheme(value: string): ThemeMode {
  return value === 'light' || value === 'dark' ? value : 'auto';
}

function normalizePosition(value: string): 'bottom-right' | 'bottom-left' {
  return value === 'bottom-left' ? 'bottom-left' : 'bottom-right';
}

function escapeText(input: string): string {
  return input.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(input: string): string {
  return escapeText(input).replace(/"/g, '&quot;');
}
