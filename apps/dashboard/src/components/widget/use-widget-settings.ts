'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Client mirrors of the `@chatbot-pro/core/widget` types. Mirrored rather than
 * imported because core pulls in Prisma, which must not reach the browser
 * bundle. Keep in sync with `packages/core/src/widget/theme.ts`.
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
export type LauncherIconName = 'chat' | 'message' | 'sparkles' | 'help' | 'bot';
export type LauncherSize = 'small' | 'medium' | 'large';
export type BackgroundType = 'color' | 'gradient' | 'image';
export type FocusStyle = 'ring' | 'glow' | 'underline' | 'none';
export type BubbleShadow = 'none' | 'soft' | 'medium' | 'strong';
export type MessageWidth = 'narrow' | 'medium' | 'wide';

export interface WidgetTheme {
  template: WidgetTemplate;
  botName: string;
  logos: { company: string | null; avatar: string | null; launcher: string | null };
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  borderRadius: number;
  background: {
    type: BackgroundType;
    color: string;
    gradientFrom: string;
    gradientTo: string;
    imageUrl: string;
    blur: number;
    opacity: number;
  };
  header: {
    style: HeaderStyle;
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
    bubbleStyle: BubbleStyle;
    bubbleRadius: number;
    bubbleShadow: BubbleShadow;
    messageWidth: MessageWidth;
    showTimestamp: boolean;
  };
  input: {
    borderColor: string;
    focusStyle: FocusStyle;
    sendButtonColor: string;
    buttonStyle: ButtonStyle;
    showAttachment: boolean;
  };
  launcher: {
    icon: LauncherIconName;
    size: LauncherSize;
    color: string;
    showBadge: boolean;
    badgeCount: number;
  };
  animations: {
    entrance: EntranceAnimation;
    message: MessageAnimation;
    buttonHover: ButtonHoverAnimation;
    loading: LoadingAnimation;
    background: BackgroundAnimation;
    cardHover: CardHoverAnimation;
  };
  avatarStyle: AvatarStyle;
  welcome: { enabled: boolean; headline: string; subtext: string };
}

export interface WidgetConfig {
  id: string;
  publicKey: string;
  enabled: boolean;
  title: string;
  subtitle: string | null;
  greeting: string;
  placeholder: string;
  suggestedQuestions: string[];
  themeMode: string;
  primaryColor: string;
  fontFamily: string;
  position: string;
  launcherLabel: string | null;
  locale: string;
  showBranding: boolean;
  model: string | null;
  /** Premium customization (always present; gated by `premium`). */
  theme: WidgetTheme;
  /** False on the Free plan — premium controls are locked. */
  premium: boolean;
}

export type WidgetPatch = Partial<Omit<WidgetConfig, 'id' | 'publicKey' | 'premium'>>;

export function useWidgetSettings() {
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/widget/settings')
      .then((res) => res.json())
      .then((data: { config?: WidgetConfig; error?: string }) => {
        if (data.config) setConfig(data.config);
        else setError(data.error ?? 'Failed to load settings.');
      })
      .catch(() => setError('Could not reach the server.'))
      .finally(() => setLoading(false));
  }, []);

  const save = useCallback(async (patch: WidgetPatch) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/widget/settings', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as { config?: WidgetConfig; error?: string };
      if (!res.ok || !data.config) {
        setError(data.error ?? 'Failed to save.');
        return false;
      }
      setConfig(data.config);
      return true;
    } catch {
      setError('Could not reach the server.');
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  const rotateKey = useCallback(async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/widget/settings', { method: 'POST' });
      const data = (await res.json()) as { config?: WidgetConfig };
      if (data.config) setConfig(data.config);
    } finally {
      setSaving(false);
    }
  }, []);

  return { config, loading, saving, error, save, rotateKey };
}

// ── Uploaded images ────────────────────────────────────────────────────────

export type WidgetAssetKind = 'BACKGROUND' | 'LOGO' | 'AVATAR' | 'LAUNCHER';

export interface WidgetAsset {
  id: string;
  kind: WidgetAssetKind;
  filename: string;
  contentType: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

/**
 * The store's uploaded widget images. One list for every kind — the gallery
 * filters client-side, so uploading a logo doesn't refetch the backgrounds.
 */
export function useWidgetAssets() {
  const [assets, setAssets] = useState<WidgetAsset[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/widget/assets')
      .then((res) => res.json())
      .then((data: { assets?: WidgetAsset[] }) => setAssets(data.assets ?? []))
      .catch(() => undefined);
  }, []);

  const upload = useCallback(
    async (file: File, kind: WidgetAssetKind): Promise<WidgetAsset | null> => {
      setUploading(true);
      setError(null);
      try {
        const body = new FormData();
        body.append('file', file);
        body.append('kind', kind);
        const res = await fetch('/api/widget/assets', { method: 'POST', body });
        const data = (await res.json()) as { asset?: WidgetAsset; error?: string };
        if (!res.ok || !data.asset) {
          setError(data.error ?? 'Upload failed.');
          return null;
        }
        setAssets((prev) => [data.asset as WidgetAsset, ...prev]);
        return data.asset;
      } catch {
        setError('Could not reach the server.');
        return null;
      } finally {
        setUploading(false);
      }
    },
    [],
  );

  const remove = useCallback(async (id: string): Promise<boolean> => {
    const res = await fetch(`/api/widget/assets/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      setError('Could not delete the image.');
      return false;
    }
    setAssets((prev) => prev.filter((asset) => asset.id !== id));
    return true;
  }, []);

  return { assets, uploading, error, upload, remove };
}
