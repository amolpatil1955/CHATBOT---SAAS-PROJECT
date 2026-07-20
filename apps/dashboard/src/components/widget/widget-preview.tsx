'use client';

import { cn } from '@chatbot-pro/ui';
import {
  Bot,
  HelpCircle,
  MessageCircle,
  MessageSquare,
  Paperclip,
  Send,
  Sparkles,
} from 'lucide-react';

import type { Draft } from './draft';
import type { WidgetTheme } from './use-widget-settings';
import type { CSSProperties } from 'react';

/**
 * Live preview of the widget. Renders straight from the draft, so every control
 * change is visible immediately — no save, no refresh. It mirrors the real SDK's
 * styling rather than embedding it, which keeps the preview instant while the
 * embedded widget stays a single cached bundle.
 */

export const DEVICES = [
  { id: 'desktop', label: 'Desktop', width: '100%' },
  { id: 'tablet', label: 'Tablet', width: '440px' },
  { id: 'mobile', label: 'Mobile', width: '340px' },
] as const;
export type DeviceId = (typeof DEVICES)[number]['id'];

const LAUNCHER_ICONS = {
  chat: MessageCircle,
  message: MessageSquare,
  sparkles: Sparkles,
  help: HelpCircle,
  bot: Bot,
} as const;

/** tw-animate-css classes per entrance animation, so the preview plays it live. */
const ENTRANCE: Record<WidgetTheme['animations']['entrance'], string> = {
  'fade-in': 'animate-in fade-in duration-300',
  'slide-up': 'animate-in slide-in-from-bottom-8 fade-in duration-300',
  'zoom-in': 'animate-in zoom-in-95 fade-in duration-300',
  'bounce-in': 'animate-in zoom-in-50 fade-in duration-500 ease-out',
};

const MESSAGE_IN: Record<WidgetTheme['animations']['message'], string> = {
  fade: 'animate-in fade-in duration-300',
  slide: 'animate-in slide-in-from-left-3 fade-in duration-300',
  scale: 'animate-in zoom-in-90 fade-in duration-300',
  typewriter: 'animate-in fade-in duration-500',
};

const BUBBLE_SHAPE: Record<WidgetTheme['chat']['bubbleStyle'], string> = {
  rounded: '',
  square: '!rounded-none',
  tail: 'rounded-bl-none',
  flat: '',
};

const BUBBLE_SHADOW: Record<WidgetTheme['chat']['bubbleShadow'], string> = {
  none: '',
  soft: 'shadow-sm',
  medium: 'shadow-md',
  strong: 'shadow-lg',
};

const MESSAGE_WIDTH: Record<WidgetTheme['chat']['messageWidth'], string> = {
  narrow: 'max-w-[70%]',
  medium: 'max-w-[85%]',
  wide: 'max-w-[96%]',
};

const AVATAR_RADIUS: Record<WidgetTheme['avatarStyle'], string> = {
  circle: 'rounded-full',
  rounded: 'rounded-md',
  square: 'rounded-none',
  none: 'hidden',
};

const LAUNCHER_SIZE: Record<WidgetTheme['launcher']['size'], string> = {
  small: 'size-11',
  medium: 'size-14',
  large: 'size-16',
};

const BUTTON_HOVER: Record<WidgetTheme['animations']['buttonHover'], string> = {
  glow: 'transition-shadow hover:shadow-[0_0_16px_var(--cbp-accent)]',
  ripple: 'transition-transform active:scale-90',
  lift: 'transition-transform hover:-translate-y-0.5',
  pulse: 'animate-pulse',
};

const CARD_HOVER: Record<WidgetTheme['animations']['cardHover'], string> = {
  none: '',
  glass: 'transition-colors hover:bg-white/20 hover:backdrop-blur-sm',
  lift: 'transition-transform hover:-translate-y-0.5 hover:shadow-md',
  shine: 'transition-all hover:brightness-110',
  tilt: 'transition-transform hover:rotate-[-1deg] hover:scale-[1.02]',
};

/** Ambient background motion (premium). Keyframes live in globals.css. */
const BACKGROUND_ANIM: Record<WidgetTheme['animations']['background'], string> = {
  none: '',
  'animated-gradient': 'cbp-anim-gradient',
  aurora: 'cbp-anim-aurora',
  particles: 'cbp-anim-particles',
  mesh: 'cbp-anim-mesh',
};

function Loader({ kind, color }: { kind: WidgetTheme['animations']['loading']; color: string }) {
  if (kind === 'pulse') {
    return <span className="size-2.5 animate-ping rounded-full" style={{ background: color }} />;
  }
  if (kind === 'wave') {
    return (
      <span className="flex items-end gap-0.5">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="w-0.5 animate-bounce rounded-full"
            style={{ background: color, height: 10, animationDelay: `${i * 100}ms` }}
          />
        ))}
      </span>
    );
  }
  // `typing` and `dots` are both three dots — typing bounces, dots fade.
  const animation = kind === 'typing' ? 'animate-bounce' : 'animate-pulse';
  return (
    <span className="flex items-center gap-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cn('size-1.5 rounded-full', animation)}
          style={{ background: color, animationDelay: `${i * 150}ms` }}
        />
      ))}
    </span>
  );
}

export interface WidgetPreviewProps {
  draft: Draft;
  /** Free plans preview the default look — matching what the live widget serves. */
  premium: boolean;
  device?: DeviceId;
  /** Height of the preview stage. */
  className?: string;
  /** Render the panel open (builder) or show only the launcher. */
  open?: boolean;
}

export function WidgetPreview({
  draft,
  premium,
  device = 'desktop',
  className,
  open = true,
}: WidgetPreviewProps) {
  const dark = draft.themeMode === 'dark';
  const frameWidth = DEVICES.find((d) => d.id === device)?.width ?? '100%';

  // Mirrors `toPublicConfig`, which withholds the premium theme on free plans.
  const theme = premium ? draft.theme : null;
  const t = draft.theme;
  const accent = theme?.accentColor ?? draft.primaryColor;
  const radius = theme ? theme.borderRadius : 16;
  const left = draft.position === 'bottom-left';

  const LauncherIcon = LAUNCHER_ICONS[theme?.launcher.icon ?? 'chat'];
  const launcherColor = theme?.launcher.color ?? accent;
  const bg = theme?.background;
  const surface = dark ? '#16181d' : '#ffffff';

  const panelBackground =
    bg?.type === 'gradient'
      ? `linear-gradient(135deg, ${bg.gradientFrom}, ${bg.gradientTo})`
      : bg?.type === 'image' && bg.imageUrl
        ? `url(${bg.imageUrl}) center/cover no-repeat`
        : (bg?.color ?? surface);

  const headerStyle = theme?.header.style ?? 'solid';
  const headerBase = theme?.header.background ?? accent;
  const headerBackground =
    headerStyle === 'gradient'
      ? `linear-gradient(135deg, ${headerBase}, ${bg?.gradientTo ?? headerBase})`
      : headerStyle === 'glass'
        ? `${headerBase}26`
        : headerStyle === 'minimal'
          ? 'transparent'
          : headerBase;
  const headerColor =
    headerStyle === 'glass' || headerStyle === 'minimal'
      ? (theme?.header.textColor ?? headerBase)
      : (theme?.header.textColor ?? '#fff');

  const sendStyle: CSSProperties =
    theme?.input.buttonStyle === 'outline'
      ? { border: `1.5px solid ${theme.input.sendButtonColor}`, color: theme.input.sendButtonColor }
      : theme?.input.buttonStyle === 'ghost'
        ? { color: theme.input.sendButtonColor, background: `${theme.input.sendButtonColor}1f` }
        : theme?.input.buttonStyle === 'gradient'
          ? {
              background: `linear-gradient(135deg, ${theme.input.sendButtonColor}, ${bg?.gradientTo ?? theme.input.sendButtonColor})`,
              color: '#fff',
            }
          : { background: theme?.input.sendButtonColor ?? accent, color: '#fff' };

  const bubbleRadius = theme ? theme.chat.bubbleRadius : 16;
  const botBubble = theme?.chat.botBubbleColor ?? (dark ? '#22252c' : '#f4f5f7');
  const botText = theme?.chat.botTextColor ?? (dark ? '#e7e9ee' : '#1f2430');
  const userBubble = theme?.chat.userBubbleColor ?? accent;
  const userText = theme?.chat.userTextColor ?? '#fff';
  const borderColor = theme?.input.borderColor ?? (dark ? '#2e323b' : '#e5e7eb');
  const timestamp = new Date().toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  const suggestions = draft.suggested
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 2);

  return (
    <div
      className={cn(
        'bg-muted/40 relative mx-auto w-full overflow-hidden rounded-xl border transition-[max-width] duration-300',
        className,
      )}
      style={
        {
          maxWidth: frameWidth,
          '--cbp-accent': accent,
          ...(draft.fontFamily ? { fontFamily: draft.fontFamily } : {}),
        } as CSSProperties
      }
    >
      {open ? (
        <div
          // Re-keying on the animation/template replays the entrance the moment
          // the merchant picks a different one.
          key={`${theme?.animations.entrance ?? 'none'}-${theme?.template ?? 'default'}`}
          className={cn(
            'absolute bottom-24 flex w-[330px] max-w-[calc(100%-2rem)] flex-col overflow-hidden border shadow-2xl',
            left ? 'left-5' : 'right-5',
            theme ? ENTRANCE[theme.animations.entrance] : 'animate-in fade-in duration-300',
          )}
          style={{
            borderRadius: radius,
            color: dark ? '#e7e9ee' : '#1f2430',
            borderColor: dark ? '#2e323b' : '#e5e7eb',
          }}
        >
          {/* Background layer — opacity/blur apply to the surface, not the content. */}
          <div
            className={cn(
              'absolute inset-0',
              theme ? BACKGROUND_ANIM[theme.animations.background] : '',
            )}
            style={{
              background: panelBackground,
              opacity: bg?.opacity ?? 1,
              ...(bg?.blur ? { backdropFilter: `blur(${bg.blur}px)` } : {}),
            }}
          />

          <div className="relative flex flex-col">
            {/* ── Header ── */}
            <div
              className="flex items-center gap-2.5 px-3.5 py-3"
              style={{
                background: headerBackground,
                color: headerColor,
                ...(headerStyle === 'glass' ? { backdropFilter: 'blur(8px)' } : {}),
                ...(headerStyle === 'minimal' ? { borderBottom: `1px solid ${borderColor}` } : {}),
              }}
            >
              {theme?.header.showLogo && t.logos.company ? (
                // Merchant uploads of unknown dimensions from a dynamic route —
                // next/image has nothing to optimize here.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={t.logos.company}
                  alt=""
                  className="max-w-18 h-5 shrink-0 object-contain"
                />
              ) : null}

              {(theme?.header.showBotIcon ?? true) && theme?.avatarStyle !== 'none' ? (
                t.logos.avatar && premium ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={t.logos.avatar}
                    alt=""
                    className={cn(
                      'size-7 shrink-0 object-cover',
                      AVATAR_RADIUS[theme?.avatarStyle ?? 'circle'],
                    )}
                  />
                ) : (
                  <span
                    className={cn(
                      'flex size-7 shrink-0 items-center justify-center bg-white/25',
                      AVATAR_RADIUS[theme?.avatarStyle ?? 'circle'],
                    )}
                  >
                    <Bot className="size-4" />
                  </span>
                )
              ) : null}

              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold">
                  {draft.title || 'Chat with us'}
                </span>
                {theme?.header.showOnlineStatus ? (
                  <span className="flex items-center gap-1 text-[11px] opacity-90">
                    <span className="size-1.5 rounded-full bg-emerald-400" />
                    {theme.header.onlineLabel}
                  </span>
                ) : draft.subtitle ? (
                  <span className="truncate text-[11px] opacity-90">{draft.subtitle}</span>
                ) : null}
              </div>
            </div>

            {/* ── Welcome ── */}
            {theme?.welcome.enabled ? (
              <div className="flex flex-col gap-1 px-3.5 pt-4 text-center">
                <span className="text-sm font-semibold">{theme.welcome.headline}</span>
                <span className="text-[11px] opacity-70">{theme.welcome.subtext}</span>
              </div>
            ) : null}

            {/* ── Messages ── */}
            <div className="flex flex-col gap-2.5 p-3.5">
              <div
                className={cn(
                  'flex flex-col gap-1',
                  MESSAGE_WIDTH[theme?.chat.messageWidth ?? 'medium'],
                )}
              >
                <div
                  className={cn(
                    'px-3 py-2 text-xs leading-relaxed',
                    theme ? MESSAGE_IN[theme.animations.message] : 'animate-in fade-in',
                    BUBBLE_SHAPE[theme?.chat.bubbleStyle ?? 'rounded'],
                    BUBBLE_SHADOW[theme?.chat.bubbleShadow ?? 'soft'],
                    theme ? CARD_HOVER[theme.animations.cardHover] : '',
                  )}
                  style={{ background: botBubble, color: botText, borderRadius: bubbleRadius }}
                >
                  {draft.greeting || 'Hi! How can I help you today?'}
                </div>
                {theme?.chat.showTimestamp ? (
                  <span className="px-1 text-[10px] opacity-50">{timestamp}</span>
                ) : null}
              </div>

              <div
                className={cn(
                  'flex flex-col items-end gap-1 self-end',
                  MESSAGE_WIDTH[theme?.chat.messageWidth ?? 'medium'],
                )}
              >
                <div
                  className={cn(
                    'px-3 py-2 text-xs leading-relaxed',
                    theme ? MESSAGE_IN[theme.animations.message] : 'animate-in fade-in',
                    theme?.chat.bubbleStyle === 'square' ? '!rounded-none' : '',
                    theme?.chat.bubbleStyle === 'tail' ? 'rounded-br-none' : '',
                    BUBBLE_SHADOW[theme?.chat.bubbleShadow ?? 'soft'],
                  )}
                  style={{ background: userBubble, color: userText, borderRadius: bubbleRadius }}
                >
                  Do you ship internationally?
                </div>
                {theme?.chat.showTimestamp ? (
                  <span className="px-1 text-[10px] opacity-50">{timestamp}</span>
                ) : null}
              </div>

              {/* Loading indicator — always shown so the choice is visible. */}
              <div
                className={cn(
                  'flex items-center px-3 py-2',
                  BUBBLE_SHADOW[theme?.chat.bubbleShadow ?? 'soft'],
                )}
                style={{
                  background: botBubble,
                  borderRadius: bubbleRadius,
                  alignSelf: 'flex-start',
                }}
              >
                <Loader kind={theme?.animations.loading ?? 'typing'} color={botText} />
              </div>

              {suggestions.map((question) => (
                <span
                  key={question}
                  className={cn(
                    'self-start border px-2.5 py-1 text-[11px]',
                    theme ? CARD_HOVER[theme.animations.cardHover] : '',
                  )}
                  style={{ borderRadius: radius, borderColor, color: botText }}
                >
                  {question}
                </span>
              ))}
            </div>

            {/* ── Composer ── */}
            <div
              className="mt-auto flex items-center gap-2 border-t px-3 py-2.5"
              style={{ borderColor }}
            >
              {theme?.input.showAttachment ? (
                <Paperclip className="size-4 shrink-0 opacity-50" />
              ) : null}
              <span
                className={cn(
                  'flex-1 truncate rounded-md px-2 py-1 text-xs opacity-60',
                  theme?.input.focusStyle === 'underline' ? 'border-b' : 'border',
                  theme?.input.focusStyle === 'glow' ? 'shadow-[0_0_8px_var(--cbp-accent)]' : '',
                  theme?.input.focusStyle === 'ring' ? 'ring-[var(--cbp-accent)]/30 ring-2' : '',
                  theme?.input.focusStyle === 'none' ? '!border-transparent' : '',
                )}
                style={{ borderColor }}
              >
                {draft.placeholder || 'Ask a question…'}
              </span>
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full',
                  theme ? BUTTON_HOVER[theme.animations.buttonHover] : '',
                )}
                style={sendStyle}
              >
                <Send className="size-3.5" />
              </span>
            </div>

            {draft.showBranding ? (
              <div
                className="border-t px-3 py-1.5 text-center text-[9px] opacity-50"
                style={{ borderColor }}
              >
                Powered by ChatBot Pro
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ── Launcher ── */}
      <div className={cn('absolute bottom-5', left ? 'left-5' : 'right-5')}>
        <span className="relative block">
          <span
            className={cn(
              'flex items-center justify-center rounded-full shadow-lg',
              LAUNCHER_SIZE[theme?.launcher.size ?? 'medium'],
              theme ? BUTTON_HOVER[theme.animations.buttonHover] : '',
            )}
            style={{ background: launcherColor, color: '#fff' }}
          >
            {premium && t.logos.launcher ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.logos.launcher} alt="" className="size-full rounded-full object-cover" />
            ) : (
              <LauncherIcon className="size-6" />
            )}
          </span>
          {theme?.launcher.showBadge ? (
            <span className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
              {theme.launcher.badgeCount}
            </span>
          ) : null}
        </span>
      </div>
    </div>
  );
}
