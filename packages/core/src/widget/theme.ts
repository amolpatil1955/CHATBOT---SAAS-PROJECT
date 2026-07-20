import { Plan } from '@chatbot-pro/database';

/**
 * Premium widget customization (paid plans only), organized to mirror the
 * Widget Builder's sections: General, Branding, Background, Header, Chat Area,
 * Input Area, Launcher, Animations.
 *
 * Stored as one JSON column on WidgetConfig. Everything coming from a client is
 * run through {@link sanitizeTheme} — values are whitelisted and clamped, never
 * trusted, because this styling is served to third-party sites.
 */

export type WidgetTemplate =
  | 'modern'
  | 'minimal'
  | 'glassmorphism'
  | 'gradient'
  | 'dark'
  | 'enterprise'
  | 'ecommerce'
  | 'support'
  | 'saas';

// ── Animation categories (one choice each — no dozens of tiny toggles) ──────
export type EntranceAnimation = 'fade-in' | 'slide-up' | 'zoom-in' | 'bounce-in';
export type MessageAnimation = 'fade' | 'slide' | 'scale' | 'typewriter';
export type ButtonHoverAnimation = 'glow' | 'ripple' | 'lift' | 'pulse';
export type LoadingAnimation = 'typing' | 'dots' | 'pulse' | 'wave';
export type BackgroundAnimation = 'none' | 'animated-gradient' | 'aurora' | 'particles' | 'mesh';
export type CardHoverAnimation = 'none' | 'glass' | 'lift' | 'shine' | 'tilt';

export type HeaderStyle = 'solid' | 'gradient' | 'glass' | 'minimal';
export type BubbleStyle = 'rounded' | 'square' | 'tail' | 'flat';
export type AvatarStyle = 'circle' | 'rounded' | 'square' | 'none';
export type ButtonStyle = 'solid' | 'outline' | 'ghost' | 'gradient';
export type LauncherIcon = 'chat' | 'message' | 'sparkles' | 'help' | 'bot';
export type LauncherSize = 'small' | 'medium' | 'large';
export type BackgroundType = 'color' | 'gradient' | 'image';
export type FocusStyle = 'ring' | 'glow' | 'underline' | 'none';
export type BubbleShadow = 'none' | 'soft' | 'medium' | 'strong';
export type MessageWidth = 'narrow' | 'medium' | 'wide';

/** Uploaded images, referenced by public asset URL (never a raw user URL). */
export interface WidgetLogos {
  /** Company logo shown in the header. */
  company: string | null;
  /** Bot avatar shown next to assistant messages / in the header. */
  avatar: string | null;
  /** Custom launcher icon image (overrides `launcher.icon`). */
  launcher: string | null;
}

export interface WidgetBackground {
  type: BackgroundType;
  color: string;
  gradientFrom: string;
  gradientTo: string;
  /** Public asset URL of an uploaded background image. */
  imageUrl: string;
  /** Backdrop blur in px (0–40). */
  blur: number;
  /** Background opacity (0–1). */
  opacity: number;
}

export interface WidgetHeaderTheme {
  style: HeaderStyle;
  background: string;
  textColor: string;
  showLogo: boolean;
  showBotIcon: boolean;
  showOnlineStatus: boolean;
  onlineLabel: string;
}

export interface WidgetChatTheme {
  userBubbleColor: string;
  userTextColor: string;
  botBubbleColor: string;
  botTextColor: string;
  bubbleStyle: BubbleStyle;
  bubbleRadius: number;
  bubbleShadow: BubbleShadow;
  messageWidth: MessageWidth;
  showTimestamp: boolean;
}

export interface WidgetInputTheme {
  borderColor: string;
  focusStyle: FocusStyle;
  sendButtonColor: string;
  buttonStyle: ButtonStyle;
  showAttachment: boolean;
}

export interface WidgetLauncherTheme {
  icon: LauncherIcon;
  size: LauncherSize;
  color: string;
  showBadge: boolean;
  badgeCount: number;
}

export interface WidgetAnimationsTheme {
  entrance: EntranceAnimation;
  message: MessageAnimation;
  buttonHover: ButtonHoverAnimation;
  loading: LoadingAnimation;
  /** Premium ambient background motion. */
  background: BackgroundAnimation;
  cardHover: CardHoverAnimation;
}

export interface WidgetTheme {
  template: WidgetTemplate;
  /** General */
  botName: string;
  logos: WidgetLogos;
  /** Branding */
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  borderRadius: number;
  background: WidgetBackground;
  header: WidgetHeaderTheme;
  chat: WidgetChatTheme;
  input: WidgetInputTheme;
  launcher: WidgetLauncherTheme;
  animations: WidgetAnimationsTheme;
  avatarStyle: AvatarStyle;
  welcome: { enabled: boolean; headline: string; subtext: string };
}

export const WIDGET_TEMPLATES: { id: WidgetTemplate; label: string; description: string }[] = [
  { id: 'modern', label: 'Modern', description: 'Clean, rounded, indigo accent.' },
  { id: 'minimal', label: 'Minimal', description: 'Flat, quiet, no gradients.' },
  { id: 'glassmorphism', label: 'Glassmorphism', description: 'Frosted glass with blur.' },
  { id: 'gradient', label: 'Gradient', description: 'Vivid gradient header + launcher.' },
  { id: 'dark', label: 'Dark', description: 'Dark surface, high contrast.' },
  { id: 'enterprise', label: 'Enterprise', description: 'Square, sober, corporate blue.' },
  { id: 'ecommerce', label: 'E-commerce', description: 'Product-forward with bold CTAs.' },
  { id: 'support', label: 'Support', description: 'Friendly helpdesk styling.' },
  { id: 'saas', label: 'SaaS', description: 'Product-led violet with soft depth.' },
];

export const ENTRANCE_ANIMATIONS: EntranceAnimation[] = [
  'fade-in',
  'slide-up',
  'zoom-in',
  'bounce-in',
];
export const MESSAGE_ANIMATIONS: MessageAnimation[] = ['fade', 'slide', 'scale', 'typewriter'];
export const BUTTON_HOVER_ANIMATIONS: ButtonHoverAnimation[] = ['glow', 'ripple', 'lift', 'pulse'];
export const LOADING_ANIMATIONS: LoadingAnimation[] = ['typing', 'dots', 'pulse', 'wave'];
export const BACKGROUND_ANIMATIONS: BackgroundAnimation[] = [
  'none',
  'animated-gradient',
  'aurora',
  'particles',
  'mesh',
];
export const CARD_HOVER_ANIMATIONS: CardHoverAnimation[] = [
  'none',
  'glass',
  'lift',
  'shine',
  'tilt',
];

export const DEFAULT_WIDGET_THEME: WidgetTheme = {
  template: 'modern',
  botName: 'Assistant',
  logos: { company: null, avatar: null, launcher: null },
  primaryColor: '#4f46e5',
  secondaryColor: '#f4f5f7',
  accentColor: '#4f46e5',
  borderRadius: 16,
  background: {
    type: 'color',
    color: '#ffffff',
    gradientFrom: '#4f46e5',
    gradientTo: '#7c3aed',
    imageUrl: '',
    blur: 0,
    opacity: 1,
  },
  header: {
    style: 'solid',
    background: '#4f46e5',
    textColor: '#ffffff',
    showLogo: true,
    showBotIcon: true,
    showOnlineStatus: true,
    onlineLabel: 'Online',
  },
  chat: {
    userBubbleColor: '#4f46e5',
    userTextColor: '#ffffff',
    botBubbleColor: '#f4f5f7',
    botTextColor: '#1f2430',
    bubbleStyle: 'rounded',
    bubbleRadius: 16,
    bubbleShadow: 'soft',
    messageWidth: 'medium',
    showTimestamp: false,
  },
  input: {
    borderColor: '#e5e7eb',
    focusStyle: 'ring',
    sendButtonColor: '#4f46e5',
    buttonStyle: 'solid',
    showAttachment: false,
  },
  launcher: {
    icon: 'chat',
    size: 'medium',
    color: '#4f46e5',
    showBadge: false,
    badgeCount: 1,
  },
  animations: {
    entrance: 'zoom-in',
    message: 'fade',
    buttonHover: 'lift',
    loading: 'typing',
    background: 'none',
    cardHover: 'none',
  },
  avatarStyle: 'circle',
  welcome: {
    enabled: false,
    headline: 'Welcome 👋',
    subtext: 'Ask us anything — we reply instantly.',
  },
};

/** Per-template presets applied when the merchant picks a template. */
export const TEMPLATE_PRESETS: Record<WidgetTemplate, () => WidgetTheme> = {
  modern: () => DEFAULT_WIDGET_THEME,
  minimal: () => ({
    ...DEFAULT_WIDGET_THEME,
    accentColor: '#111827',
    primaryColor: '#111827',
    borderRadius: 6,
    header: {
      ...DEFAULT_WIDGET_THEME.header,
      style: 'minimal',
      background: '#ffffff',
      textColor: '#111827',
    },
    chat: {
      ...DEFAULT_WIDGET_THEME.chat,
      bubbleStyle: 'flat',
      bubbleRadius: 6,
      bubbleShadow: 'none',
      userBubbleColor: '#111827',
    },
    input: { ...DEFAULT_WIDGET_THEME.input, sendButtonColor: '#111827', buttonStyle: 'outline' },
    launcher: { ...DEFAULT_WIDGET_THEME.launcher, color: '#111827' },
  }),
  glassmorphism: () => ({
    ...DEFAULT_WIDGET_THEME,
    accentColor: '#0ea5e9',
    primaryColor: '#0ea5e9',
    borderRadius: 22,
    background: { ...DEFAULT_WIDGET_THEME.background, blur: 18, opacity: 0.72 },
    header: {
      ...DEFAULT_WIDGET_THEME.header,
      style: 'glass',
      background: '#0ea5e9',
      textColor: '#0b3b52',
    },
    chat: {
      ...DEFAULT_WIDGET_THEME.chat,
      bubbleRadius: 20,
      bubbleShadow: 'soft',
      userBubbleColor: '#0ea5e9',
    },
    input: { ...DEFAULT_WIDGET_THEME.input, sendButtonColor: '#0ea5e9' },
    launcher: { ...DEFAULT_WIDGET_THEME.launcher, color: '#0ea5e9' },
    animations: { ...DEFAULT_WIDGET_THEME.animations, cardHover: 'glass' },
  }),
  gradient: () => ({
    ...DEFAULT_WIDGET_THEME,
    accentColor: '#7c3aed',
    primaryColor: '#7c3aed',
    borderRadius: 20,
    background: {
      ...DEFAULT_WIDGET_THEME.background,
      type: 'gradient',
      gradientFrom: '#6366f1',
      gradientTo: '#ec4899',
    },
    header: { ...DEFAULT_WIDGET_THEME.header, style: 'gradient', background: '#7c3aed' },
    chat: { ...DEFAULT_WIDGET_THEME.chat, userBubbleColor: '#7c3aed', bubbleRadius: 18 },
    input: { ...DEFAULT_WIDGET_THEME.input, buttonStyle: 'gradient', sendButtonColor: '#7c3aed' },
    launcher: { ...DEFAULT_WIDGET_THEME.launcher, color: '#7c3aed' },
    animations: { ...DEFAULT_WIDGET_THEME.animations, background: 'animated-gradient' },
  }),
  dark: () => ({
    ...DEFAULT_WIDGET_THEME,
    accentColor: '#22d3ee',
    primaryColor: '#22d3ee',
    secondaryColor: '#22252c',
    borderRadius: 14,
    background: { ...DEFAULT_WIDGET_THEME.background, color: '#0f172a' },
    header: { ...DEFAULT_WIDGET_THEME.header, background: '#0f172a', textColor: '#e7e9ee' },
    chat: {
      ...DEFAULT_WIDGET_THEME.chat,
      userBubbleColor: '#22d3ee',
      userTextColor: '#04252b',
      botBubbleColor: '#1e293b',
      botTextColor: '#e7e9ee',
    },
    input: { ...DEFAULT_WIDGET_THEME.input, borderColor: '#2e323b', sendButtonColor: '#22d3ee' },
    launcher: { ...DEFAULT_WIDGET_THEME.launcher, color: '#22d3ee' },
  }),
  enterprise: () => ({
    ...DEFAULT_WIDGET_THEME,
    accentColor: '#1d4ed8',
    primaryColor: '#1d4ed8',
    borderRadius: 4,
    avatarStyle: 'square',
    header: { ...DEFAULT_WIDGET_THEME.header, background: '#1d4ed8' },
    chat: {
      ...DEFAULT_WIDGET_THEME.chat,
      bubbleStyle: 'square',
      bubbleRadius: 2,
      bubbleShadow: 'none',
      userBubbleColor: '#1d4ed8',
    },
    input: { ...DEFAULT_WIDGET_THEME.input, buttonStyle: 'outline', sendButtonColor: '#1d4ed8' },
    launcher: { ...DEFAULT_WIDGET_THEME.launcher, color: '#1d4ed8', size: 'small' },
  }),
  ecommerce: () => ({
    ...DEFAULT_WIDGET_THEME,
    accentColor: '#f97316',
    primaryColor: '#f97316',
    borderRadius: 18,
    header: { ...DEFAULT_WIDGET_THEME.header, style: 'gradient', background: '#f97316' },
    chat: {
      ...DEFAULT_WIDGET_THEME.chat,
      bubbleStyle: 'tail',
      userBubbleColor: '#f97316',
      bubbleShadow: 'medium',
    },
    input: { ...DEFAULT_WIDGET_THEME.input, sendButtonColor: '#f97316' },
    launcher: {
      ...DEFAULT_WIDGET_THEME.launcher,
      color: '#f97316',
      size: 'large',
      showBadge: true,
    },
    animations: { ...DEFAULT_WIDGET_THEME.animations, cardHover: 'lift' },
  }),
  support: () => ({
    ...DEFAULT_WIDGET_THEME,
    accentColor: '#059669',
    primaryColor: '#059669',
    borderRadius: 18,
    header: { ...DEFAULT_WIDGET_THEME.header, background: '#059669', showOnlineStatus: true },
    chat: {
      ...DEFAULT_WIDGET_THEME.chat,
      bubbleStyle: 'tail',
      userBubbleColor: '#059669',
      showTimestamp: true,
    },
    input: { ...DEFAULT_WIDGET_THEME.input, sendButtonColor: '#059669' },
    launcher: { ...DEFAULT_WIDGET_THEME.launcher, color: '#059669' },
  }),
  saas: () => ({
    ...DEFAULT_WIDGET_THEME,
    accentColor: '#8b5cf6',
    primaryColor: '#8b5cf6',
    borderRadius: 18,
    header: {
      ...DEFAULT_WIDGET_THEME.header,
      style: 'glass',
      background: '#8b5cf6',
      textColor: '#3b1f75',
    },
    chat: { ...DEFAULT_WIDGET_THEME.chat, userBubbleColor: '#8b5cf6' },
    input: { ...DEFAULT_WIDGET_THEME.input, buttonStyle: 'gradient', sendButtonColor: '#8b5cf6' },
    launcher: { ...DEFAULT_WIDGET_THEME.launcher, color: '#8b5cf6' },
    animations: { ...DEFAULT_WIDGET_THEME.animations, background: 'mesh', cardHover: 'shine' },
  }),
};

/** Premium customization is a paid-plan feature. */
export function isPremiumPlan(plan: Plan): boolean {
  return plan !== Plan.FREE;
}

const HEX_RE = /^#[0-9a-f]{6}$/i;
/** Images must be assets we host — never an arbitrary user-supplied URL. */
const ASSET_URL_RE = /^\/api\/widget\/assets\/[A-Za-z0-9_-]+\/raw$/;

function pickEnum<T extends string>(raw: unknown, allowed: readonly T[], fallback: T): T {
  return typeof raw === 'string' && (allowed as readonly string[]).includes(raw)
    ? (raw as T)
    : fallback;
}

function pickHex(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && HEX_RE.test(raw) ? raw : fallback;
}

function clamp(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, raw));
}

function pickBool(raw: unknown, fallback: boolean): boolean {
  return typeof raw === 'boolean' ? raw : fallback;
}

function pickText(raw: unknown, fallback: string, max: number): string {
  return typeof raw === 'string' ? raw.slice(0, max) : fallback;
}

/**
 * Only URLs pointing at our own asset endpoint are accepted. Uploads are the
 * only way to set an image, so arbitrary remote/`javascript:` URLs can't slip
 * into styling that renders on a merchant's site.
 */
function pickAssetUrl(raw: unknown, fallback: string | null): string | null {
  if (raw === null || raw === '') return null;
  if (typeof raw === 'string' && ASSET_URL_RE.test(raw)) return raw;
  return fallback;
}

/**
 * Whitelist + clamp an untrusted theme payload into a valid {@link WidgetTheme}.
 * Unknown/invalid values silently fall back to the default.
 */
export function sanitizeTheme(raw: unknown): WidgetTheme {
  const input = (raw ?? {}) as Record<string, unknown>;
  const d = DEFAULT_WIDGET_THEME;
  const obj = (key: string): Record<string, unknown> =>
    ((input[key] ?? {}) as Record<string, unknown>) ?? {};
  const bg = obj('background');
  const header = obj('header');
  const chat = obj('chat');
  const inp = obj('input');
  const launcher = obj('launcher');
  const anim = obj('animations');
  const logos = obj('logos');
  const welcome = obj('welcome');

  return {
    template: pickEnum(
      input.template,
      WIDGET_TEMPLATES.map((t) => t.id),
      d.template,
    ),
    botName: pickText(input.botName, d.botName, 40),
    logos: {
      company: pickAssetUrl(logos.company, d.logos.company),
      avatar: pickAssetUrl(logos.avatar, d.logos.avatar),
      launcher: pickAssetUrl(logos.launcher, d.logos.launcher),
    },
    primaryColor: pickHex(input.primaryColor, d.primaryColor),
    secondaryColor: pickHex(input.secondaryColor, d.secondaryColor),
    accentColor: pickHex(input.accentColor, d.accentColor),
    borderRadius: clamp(input.borderRadius, 0, 28, d.borderRadius),
    background: {
      type: pickEnum(bg.type, ['color', 'gradient', 'image'] as const, d.background.type),
      color: pickHex(bg.color, d.background.color),
      gradientFrom: pickHex(bg.gradientFrom, d.background.gradientFrom),
      gradientTo: pickHex(bg.gradientTo, d.background.gradientTo),
      imageUrl: pickAssetUrl(bg.imageUrl, d.background.imageUrl || null) ?? '',
      blur: clamp(bg.blur, 0, 40, d.background.blur),
      opacity: clamp(bg.opacity, 0, 1, d.background.opacity),
    },
    header: {
      style: pickEnum(
        header.style,
        ['solid', 'gradient', 'glass', 'minimal'] as const,
        d.header.style,
      ),
      background: pickHex(header.background, d.header.background),
      textColor: pickHex(header.textColor, d.header.textColor),
      showLogo: pickBool(header.showLogo, d.header.showLogo),
      showBotIcon: pickBool(header.showBotIcon, d.header.showBotIcon),
      showOnlineStatus: pickBool(header.showOnlineStatus, d.header.showOnlineStatus),
      onlineLabel: pickText(header.onlineLabel, d.header.onlineLabel, 24),
    },
    chat: {
      userBubbleColor: pickHex(chat.userBubbleColor, d.chat.userBubbleColor),
      userTextColor: pickHex(chat.userTextColor, d.chat.userTextColor),
      botBubbleColor: pickHex(chat.botBubbleColor, d.chat.botBubbleColor),
      botTextColor: pickHex(chat.botTextColor, d.chat.botTextColor),
      bubbleStyle: pickEnum(
        chat.bubbleStyle,
        ['rounded', 'square', 'tail', 'flat'] as const,
        d.chat.bubbleStyle,
      ),
      bubbleRadius: clamp(chat.bubbleRadius, 0, 24, d.chat.bubbleRadius),
      bubbleShadow: pickEnum(
        chat.bubbleShadow,
        ['none', 'soft', 'medium', 'strong'] as const,
        d.chat.bubbleShadow,
      ),
      messageWidth: pickEnum(
        chat.messageWidth,
        ['narrow', 'medium', 'wide'] as const,
        d.chat.messageWidth,
      ),
      showTimestamp: pickBool(chat.showTimestamp, d.chat.showTimestamp),
    },
    input: {
      borderColor: pickHex(inp.borderColor, d.input.borderColor),
      focusStyle: pickEnum(
        inp.focusStyle,
        ['ring', 'glow', 'underline', 'none'] as const,
        d.input.focusStyle,
      ),
      sendButtonColor: pickHex(inp.sendButtonColor, d.input.sendButtonColor),
      buttonStyle: pickEnum(
        inp.buttonStyle,
        ['solid', 'outline', 'ghost', 'gradient'] as const,
        d.input.buttonStyle,
      ),
      showAttachment: pickBool(inp.showAttachment, d.input.showAttachment),
    },
    launcher: {
      icon: pickEnum(
        launcher.icon,
        ['chat', 'message', 'sparkles', 'help', 'bot'] as const,
        d.launcher.icon,
      ),
      size: pickEnum(launcher.size, ['small', 'medium', 'large'] as const, d.launcher.size),
      color: pickHex(launcher.color, d.launcher.color),
      showBadge: pickBool(launcher.showBadge, d.launcher.showBadge),
      badgeCount: clamp(launcher.badgeCount, 0, 99, d.launcher.badgeCount),
    },
    animations: {
      entrance: pickEnum(anim.entrance, ENTRANCE_ANIMATIONS, d.animations.entrance),
      message: pickEnum(anim.message, MESSAGE_ANIMATIONS, d.animations.message),
      buttonHover: pickEnum(anim.buttonHover, BUTTON_HOVER_ANIMATIONS, d.animations.buttonHover),
      loading: pickEnum(anim.loading, LOADING_ANIMATIONS, d.animations.loading),
      background: pickEnum(anim.background, BACKGROUND_ANIMATIONS, d.animations.background),
      cardHover: pickEnum(anim.cardHover, CARD_HOVER_ANIMATIONS, d.animations.cardHover),
    },
    avatarStyle: pickEnum(
      input.avatarStyle,
      ['circle', 'rounded', 'square', 'none'] as const,
      d.avatarStyle,
    ),
    welcome: {
      enabled: pickBool(welcome.enabled, d.welcome.enabled),
      headline: pickText(welcome.headline, d.welcome.headline, 80),
      subtext: pickText(welcome.subtext, d.welcome.subtext, 160),
    },
  };
}

/**
 * Apply a template preset, preserving the merchant's own uploads and bot name —
 * switching a look shouldn't wipe their logos.
 */
export function applyTemplate(theme: WidgetTheme, template: WidgetTemplate): WidgetTheme {
  const preset = TEMPLATE_PRESETS[template]();
  return sanitizeTheme({
    ...preset,
    template,
    botName: theme.botName,
    logos: theme.logos,
    welcome: theme.welcome,
    background: { ...preset.background, imageUrl: theme.background.imageUrl },
  });
}
