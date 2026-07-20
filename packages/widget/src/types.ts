/**
 * Premium customization. Served only on paid plans (null otherwise).
 * Mirrors `@chatbot-pro/core/widget`'s `WidgetTheme` — the SDK cannot import it
 * (core pulls in Prisma), so keep the two in sync.
 */
export interface WidgetTheme {
  template: string;
  botName: string;
  /** Uploaded images, served from `/api/widget/assets/{id}/raw`. */
  logos: { company: string | null; avatar: string | null; launcher: string | null };
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  borderRadius: number;
  background: {
    type: 'color' | 'gradient' | 'image';
    color: string;
    gradientFrom: string;
    gradientTo: string;
    imageUrl: string;
    blur: number;
    opacity: number;
  };
  header: {
    style: 'solid' | 'gradient' | 'glass' | 'minimal';
    background: string;
    textColor: string;
    showLogo: boolean;
    showBotIcon: boolean;
    showOnlineStatus: boolean;
    onlineLabel: string;
  };
  chat: {
    userBubbleColor: string;
    userTextColor: string;
    botBubbleColor: string;
    botTextColor: string;
    bubbleStyle: 'rounded' | 'square' | 'tail' | 'flat';
    bubbleRadius: number;
    bubbleShadow: 'none' | 'soft' | 'medium' | 'strong';
    messageWidth: 'narrow' | 'medium' | 'wide';
    showTimestamp: boolean;
  };
  input: {
    borderColor: string;
    focusStyle: 'ring' | 'glow' | 'underline' | 'none';
    sendButtonColor: string;
    buttonStyle: 'solid' | 'outline' | 'ghost' | 'gradient';
    showAttachment: boolean;
  };
  launcher: {
    icon: string;
    size: 'small' | 'medium' | 'large';
    color: string;
    showBadge: boolean;
    badgeCount: number;
  };
  /** Six categories, one choice each. */
  animations: {
    entrance: 'fade-in' | 'slide-up' | 'zoom-in' | 'bounce-in';
    message: 'fade' | 'slide' | 'scale' | 'typewriter';
    buttonHover: 'glow' | 'ripple' | 'lift' | 'pulse';
    loading: 'typing' | 'dots' | 'pulse' | 'wave';
    background: 'none' | 'animated-gradient' | 'aurora' | 'particles' | 'mesh';
    cardHover: 'none' | 'glass' | 'lift' | 'shine' | 'tilt';
  };
  avatarStyle: 'circle' | 'rounded' | 'square' | 'none';
  welcome: { enabled: boolean; headline: string; subtext: string };
}

/** Public widget configuration served by `/api/widget/config`. */
export interface PublicWidgetConfig {
  publicKey: string;
  enabled: boolean;
  title: string;
  subtitle: string | null;
  greeting: string;
  placeholder: string;
  suggestedQuestions: string[];
  themeMode: string;
  primaryColor: string;
  fontFamily?: string;
  position: string;
  launcherLabel: string | null;
  locale: string;
  showBranding: boolean;
  /** Premium styling; null on free plans (widget renders its default look). */
  theme?: WidgetTheme | null;
}

export type ThemeMode = 'auto' | 'light' | 'dark';
export type Position = 'bottom-right' | 'bottom-left';

/** Options accepted by `ChatBotPro.init()`. */
export interface InitOptions {
  /** Public embed key (required). */
  publicKey: string;
  /** API origin. Defaults to the origin the embed script was served from. */
  apiBase?: string;
  /** Override the configured theme. */
  themeMode?: ThemeMode;
  /** Override the configured accent color (hex). */
  primaryColor?: string;
  /** Override the configured font stack (CSS font-family value). */
  fontFamily?: string;
  /** Override the configured launcher position. */
  position?: Position;
  /** Override the configured locale (BCP-47-ish). */
  locale?: string;
  /** Open the panel automatically on load. */
  openOnLoad?: boolean;
  /** Base stacking context (defaults to 2147483000). */
  zIndex?: number;
  onReady?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
  onMessage?: (message: { role: 'user' | 'assistant'; content: string }) => void;
  onError?: (error: string) => void;
}

export interface WidgetCitation {
  documentId: string;
  chunkId: string;
  title: string | null;
  url: string | null;
  source: string;
  score: number;
}

export interface WidgetMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: WidgetCitation[];
  pending?: boolean;
  streaming?: boolean;
  error?: boolean;
}

/** SSE update frames emitted by the chat endpoint. */
export type StreamUpdate =
  | { type: 'start'; conversationId?: string }
  | { type: 'retrieval'; citations?: WidgetCitation[] }
  | { type: 'token'; text?: string }
  | { type: 'done'; message?: { content: string } | string }
  | { type: 'error'; message?: string };

/** Imperative handle returned by `init()`. */
export interface WidgetHandle {
  open(): void;
  close(): void;
  toggle(): void;
  destroy(): void;
}
