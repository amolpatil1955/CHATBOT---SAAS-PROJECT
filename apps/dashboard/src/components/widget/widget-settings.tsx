'use client';

import { Badge, Button, cn, Input, Switch, Textarea } from '@chatbot-pro/ui';
import {
  Check,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  LayoutTemplate,
  Loader2,
  MessageSquare,
  Monitor,
  Palette,
  PanelTop,
  Rocket,
  Settings2,
  Smartphone,
  Sparkles,
  Tablet,
  TerminalSquare,
  TextCursorInput,
  Wand2,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { Choice, ColorField, Field, Section, SliderField, ToggleField } from './controls';
import { FONTS, toDraft, type Draft } from './draft';
import { ImagePicker } from './image-picker';
import { useWidgetAssets, useWidgetSettings, type WidgetTheme } from './use-widget-settings';
import { DEVICES, WidgetPreview, type DeviceId } from './widget-preview';

const TEMPLATES = [
  { value: 'modern', label: 'Modern' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'glassmorphism', label: 'Glass' },
  { value: 'gradient', label: 'Gradient' },
  { value: 'dark', label: 'Dark' },
  { value: 'enterprise', label: 'Enterprise' },
  { value: 'ecommerce', label: 'E-commerce' },
  { value: 'support', label: 'Support' },
  { value: 'saas', label: 'SaaS' },
] as const;

const DEVICE_ICONS = { desktop: Monitor, tablet: Tablet, mobile: Smartphone } as const;

export function WidgetSettings() {
  const { config, loading, saving, error, save, rotateKey } = useWidgetSettings();
  const assets = useWidgetAssets();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState(false);
  const [device, setDevice] = useState<DeviceId>('desktop');
  const [applyingTemplate, setApplyingTemplate] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    if (config) setDraft(toDraft(config));
  }, [config]);

  if (loading || !draft || !config) {
    return (
      <div className="text-muted-foreground flex items-center gap-2 py-16 text-sm">
        <Loader2 className="size-4 animate-spin" /> Loading widget settings…
      </div>
    );
  }

  const premium = config.premium;
  const locked = !premium;
  const publicKey = config.publicKey;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]): void =>
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));

  /** Patch one top-level theme field. */
  const setTheme = <K extends keyof WidgetTheme>(key: K, value: WidgetTheme[K]): void =>
    setDraft((prev) => (prev ? { ...prev, theme: { ...prev.theme, [key]: value } } : prev));

  /** Patch a field inside one of the theme's sub-sections. */
  function setIn<
    S extends
      'logos' | 'background' | 'header' | 'chat' | 'input' | 'launcher' | 'animations' | 'welcome',
  >(section: S, patch: Partial<WidgetTheme[S]>): void {
    setDraft((prev) =>
      prev
        ? { ...prev, theme: { ...prev.theme, [section]: { ...prev.theme[section], ...patch } } }
        : prev,
    );
  }

  /**
   * Templates resolve server-side so the presets live in exactly one place
   * (core's TEMPLATE_PRESETS) instead of being mirrored into the bundle. The
   * response preserves the merchant's uploads, bot name, and welcome copy.
   */
  async function applyTemplate(template: WidgetTheme['template']) {
    if (!draft) return;
    setApplyingTemplate(true);
    try {
      const res = await fetch('/api/widget/template', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ template, theme: draft.theme }),
      });
      const data = (await res.json()) as { theme?: WidgetTheme };
      if (data.theme) {
        const next = data.theme;
        setDraft((prev) => (prev ? { ...prev, theme: next } : prev));
      }
    } catch {
      // Leave the current theme in place; the merchant can retry.
    } finally {
      setApplyingTemplate(false);
    }
  }

  async function onSave() {
    if (!draft) return;
    const ok = await save({
      enabled: draft.enabled,
      title: draft.title,
      subtitle: draft.subtitle.trim() === '' ? null : draft.subtitle,
      launcherLabel: draft.launcherLabel.trim() === '' ? null : draft.launcherLabel,
      greeting: draft.greeting,
      placeholder: draft.placeholder,
      suggestedQuestions: draft.suggested
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      themeMode: draft.themeMode,
      primaryColor: draft.primaryColor,
      fontFamily: draft.fontFamily,
      position: draft.position,
      model: draft.model.trim() === '' ? null : draft.model,
      showBranding: draft.showBranding,
      // Sent only on paid plans; the server rejects it otherwise anyway.
      ...(premium ? { theme: draft.theme } : {}),
    });
    if (ok) {
      setSavedAt(true);
      window.setTimeout(() => setSavedAt(false), 2000);
    }
  }

  function copy(text: string, id: string) {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1500);
    });
  }

  const t = draft.theme;
  const fontAttr = draft.fontFamily
    ? `\n  data-font="${draft.fontFamily.replace(/"/g, '&quot;')}"`
    : '';
  const embed = `<script\n  src="${origin || 'https://your-app.example.com'}/widget/chatbot-pro-widget.js"\n  data-public-key="${publicKey}"\n  data-theme="${draft.themeMode}"\n  data-position="${draft.position}"${fontAttr}\n  async\n></script>`;

  const picker = {
    assets: assets.assets,
    uploading: assets.uploading,
    error: assets.error,
    onUpload: assets.upload,
    onDelete: assets.remove,
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      {/* ══ LEFT — settings panel. The only thing on the page that scrolls. ══
          `*:shrink-0` is load-bearing: in a fixed-height flex column the
          children would otherwise shrink to fit, and since each section is
          overflow-hidden they'd silently squash their content instead of
          overflowing the panel — leaving nothing to scroll. */}
      <div className="flex flex-col gap-3 xl:h-[calc(100vh-11rem)] xl:overflow-y-auto xl:pr-2 xl:*:shrink-0">
        {/* Status */}
        <div className="bg-card flex items-center justify-between gap-3 rounded-lg border px-3.5 py-3">
          <span className="flex flex-col">
            <span className="text-sm font-semibold">Widget status</span>
            <span className="text-muted-foreground text-[11px]">
              Enable or disable across all embeds.
            </span>
          </span>
          <div className="flex items-center gap-2">
            <Badge variant={draft.enabled ? 'success' : 'secondary'}>
              {draft.enabled ? 'Live' : 'Disabled'}
            </Badge>
            <Switch
              checked={draft.enabled}
              onCheckedChange={(value) => set('enabled', value)}
              aria-label="Enabled"
            />
          </div>
        </div>

        {/* ── Templates ── */}
        <Section
          title="Templates"
          icon={<LayoutTemplate className="size-4" />}
          description="Start from a preset look."
          premium
          locked={locked}
          defaultOpen
        >
          <Choice
            label="Template"
            value={t.template}
            options={TEMPLATES}
            columns={3}
            disabled={locked || applyingTemplate}
            onChange={(template) => void applyTemplate(template)}
          />
        </Section>

        {/* ── General ── */}
        <Section
          title="General"
          icon={<Settings2 className="size-4" />}
          description="Name, logos, and welcome message."
          defaultOpen
        >
          <Field label="Widget name" hint="Shown in the header">
            <Input
              value={draft.title}
              onChange={(e) => set('title', e.target.value)}
              maxLength={80}
            />
          </Field>
          <Field label="Bot name" hint="Premium">
            <Input
              value={t.botName}
              disabled={locked}
              onChange={(e) => setTheme('botName', e.target.value)}
              maxLength={40}
            />
          </Field>
          <ImagePicker
            kind="LOGO"
            label="Company logo"
            hint="Header"
            value={t.logos.company}
            onChange={(url) => setIn('logos', { company: url })}
            disabled={locked}
            {...picker}
          />
          <ImagePicker
            kind="AVATAR"
            label="Bot avatar"
            hint="Chat + header"
            value={t.logos.avatar}
            onChange={(url) => setIn('logos', { avatar: url })}
            disabled={locked}
            round
            {...picker}
          />
          <Field label="Welcome message">
            <Textarea
              value={draft.greeting}
              onChange={(e) => set('greeting', e.target.value)}
              rows={2}
              maxLength={400}
            />
          </Field>
          <ToggleField
            label="Welcome screen"
            description="Show a headline above the first message."
            checked={t.welcome.enabled}
            disabled={locked}
            onChange={(enabled) => setIn('welcome', { enabled })}
          />
          {t.welcome.enabled ? (
            <>
              <Field label="Welcome headline">
                <Input
                  value={t.welcome.headline}
                  disabled={locked}
                  onChange={(e) => setIn('welcome', { headline: e.target.value })}
                  maxLength={80}
                />
              </Field>
              <Field label="Welcome subtext">
                <Input
                  value={t.welcome.subtext}
                  disabled={locked}
                  onChange={(e) => setIn('welcome', { subtext: e.target.value })}
                  maxLength={160}
                />
              </Field>
            </>
          ) : null}
          <Field label="Suggested questions" hint="One per line, up to 6">
            <Textarea
              value={draft.suggested}
              onChange={(e) => set('suggested', e.target.value)}
              rows={3}
            />
          </Field>
        </Section>

        {/* ── Branding ── */}
        <Section
          title="Branding"
          icon={<Palette className="size-4" />}
          description="Colors, fonts, and corner radius."
        >
          <ColorField
            label="Primary color"
            value={premium ? t.primaryColor : draft.primaryColor}
            onChange={(value) => {
              set('primaryColor', value);
              if (premium) setTheme('primaryColor', value);
            }}
          />
          <ColorField
            label="Secondary color"
            value={t.secondaryColor}
            disabled={locked}
            onChange={(value) => setTheme('secondaryColor', value)}
          />
          <ColorField
            label="Accent color"
            value={t.accentColor}
            disabled={locked}
            onChange={(value) => setTheme('accentColor', value)}
          />
          <Field label="Font">
            <select
              value={draft.fontFamily}
              onChange={(e) => set('fontFamily', e.target.value)}
              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
              style={draft.fontFamily ? { fontFamily: draft.fontFamily } : undefined}
              aria-label="Font"
            >
              {FONTS.map((font) => (
                <option key={font.label} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>
          </Field>
          <SliderField
            label="Border radius"
            value={t.borderRadius}
            min={0}
            max={28}
            disabled={locked}
            onChange={(value) => setTheme('borderRadius', value)}
          />
          <Choice
            label="Color mode"
            value={draft.themeMode}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            columns={3}
            onChange={(value) => set('themeMode', value)}
          />
        </Section>

        {/* ── Background ── */}
        <Section
          title="Background"
          icon={<ImageIcon className="size-4" />}
          description="Color, gradient, or an uploaded image."
          premium
          locked={locked}
        >
          <Choice
            label="Background type"
            value={t.background.type}
            options={[
              { value: 'color', label: 'Color' },
              { value: 'gradient', label: 'Gradient' },
              { value: 'image', label: 'Image' },
            ]}
            columns={3}
            disabled={locked}
            onChange={(type) => setIn('background', { type })}
          />
          {t.background.type === 'color' ? (
            <ColorField
              label="Background color"
              value={t.background.color}
              disabled={locked}
              onChange={(color) => setIn('background', { color })}
            />
          ) : null}
          {t.background.type === 'gradient' ? (
            <div className="grid grid-cols-2 gap-3">
              <ColorField
                label="Gradient from"
                value={t.background.gradientFrom}
                disabled={locked}
                onChange={(gradientFrom) => setIn('background', { gradientFrom })}
              />
              <ColorField
                label="Gradient to"
                value={t.background.gradientTo}
                disabled={locked}
                onChange={(gradientTo) => setIn('background', { gradientTo })}
              />
            </div>
          ) : null}
          {/* Upload only — deliberately no URL field. */}
          <ImagePicker
            kind="BACKGROUND"
            label="Background image"
            value={t.background.imageUrl || null}
            onChange={(url) =>
              setIn('background', {
                imageUrl: url ?? '',
                ...(url ? { type: 'image' as const } : {}),
              })
            }
            disabled={locked}
            {...picker}
          />
          <SliderField
            label="Blur"
            value={t.background.blur}
            min={0}
            max={40}
            disabled={locked}
            onChange={(blur) => setIn('background', { blur })}
          />
          <SliderField
            label="Opacity"
            value={t.background.opacity}
            min={0}
            max={1}
            step={0.05}
            unit=""
            disabled={locked}
            onChange={(opacity) => setIn('background', { opacity })}
          />
        </Section>

        {/* ── Header ── */}
        <Section
          title="Header"
          icon={<PanelTop className="size-4" />}
          description="Style, logo, status, and subtitle."
          premium
          locked={locked}
        >
          <Choice
            label="Header style"
            value={t.header.style}
            options={[
              { value: 'solid', label: 'Solid' },
              { value: 'gradient', label: 'Gradient' },
              { value: 'glass', label: 'Glass' },
              { value: 'minimal', label: 'Minimal' },
            ]}
            disabled={locked}
            onChange={(style) => setIn('header', { style })}
          />
          <ColorField
            label="Header background"
            value={t.header.background}
            disabled={locked}
            onChange={(background) => setIn('header', { background })}
          />
          <ColorField
            label="Header text"
            value={t.header.textColor}
            disabled={locked}
            onChange={(textColor) => setIn('header', { textColor })}
          />
          <Field label="Subtitle">
            <Input
              value={draft.subtitle}
              onChange={(e) => set('subtitle', e.target.value)}
              maxLength={120}
              placeholder="Replaced by the status line when it's on"
            />
          </Field>
          <ToggleField
            label="Show company logo"
            checked={t.header.showLogo}
            disabled={locked}
            onChange={(showLogo) => setIn('header', { showLogo })}
          />
          <ToggleField
            label="Show bot icon"
            checked={t.header.showBotIcon}
            disabled={locked}
            onChange={(showBotIcon) => setIn('header', { showBotIcon })}
          />
          <ToggleField
            label="Show online status"
            checked={t.header.showOnlineStatus}
            disabled={locked}
            onChange={(showOnlineStatus) => setIn('header', { showOnlineStatus })}
          />
          {t.header.showOnlineStatus ? (
            <Field label="Status label">
              <Input
                value={t.header.onlineLabel}
                disabled={locked}
                onChange={(e) => setIn('header', { onlineLabel: e.target.value })}
                maxLength={24}
              />
            </Field>
          ) : null}
          <Choice
            label="Bot icon shape"
            value={t.avatarStyle}
            options={[
              { value: 'circle', label: 'Circle' },
              { value: 'rounded', label: 'Rounded' },
              { value: 'square', label: 'Square' },
              { value: 'none', label: 'None' },
            ]}
            disabled={locked}
            onChange={(avatarStyle) => setTheme('avatarStyle', avatarStyle)}
          />
        </Section>

        {/* ── Chat Area ── */}
        <Section
          title="Chat area"
          icon={<MessageSquare className="size-4" />}
          description="Bubbles, shadow, width, and timestamps."
          premium
          locked={locked}
        >
          <div className="grid grid-cols-2 gap-3">
            <ColorField
              label="User bubble"
              value={t.chat.userBubbleColor}
              disabled={locked}
              onChange={(userBubbleColor) => setIn('chat', { userBubbleColor })}
            />
            <ColorField
              label="User text"
              value={t.chat.userTextColor}
              disabled={locked}
              onChange={(userTextColor) => setIn('chat', { userTextColor })}
            />
            <ColorField
              label="Bot bubble"
              value={t.chat.botBubbleColor}
              disabled={locked}
              onChange={(botBubbleColor) => setIn('chat', { botBubbleColor })}
            />
            <ColorField
              label="Bot text"
              value={t.chat.botTextColor}
              disabled={locked}
              onChange={(botTextColor) => setIn('chat', { botTextColor })}
            />
          </div>
          <Choice
            label="Bubble style"
            value={t.chat.bubbleStyle}
            options={[
              { value: 'rounded', label: 'Rounded' },
              { value: 'square', label: 'Square' },
              { value: 'tail', label: 'Tail' },
              { value: 'flat', label: 'Flat' },
            ]}
            disabled={locked}
            onChange={(bubbleStyle) => setIn('chat', { bubbleStyle })}
          />
          <SliderField
            label="Bubble radius"
            value={t.chat.bubbleRadius}
            min={0}
            max={24}
            disabled={locked}
            onChange={(bubbleRadius) => setIn('chat', { bubbleRadius })}
          />
          <Choice
            label="Bubble shadow"
            value={t.chat.bubbleShadow}
            options={[
              { value: 'none', label: 'None' },
              { value: 'soft', label: 'Soft' },
              { value: 'medium', label: 'Medium' },
              { value: 'strong', label: 'Strong' },
            ]}
            disabled={locked}
            onChange={(bubbleShadow) => setIn('chat', { bubbleShadow })}
          />
          <Choice
            label="Message width"
            value={t.chat.messageWidth}
            options={[
              { value: 'narrow', label: 'Narrow' },
              { value: 'medium', label: 'Medium' },
              { value: 'wide', label: 'Wide' },
            ]}
            columns={3}
            disabled={locked}
            onChange={(messageWidth) => setIn('chat', { messageWidth })}
          />
          <ToggleField
            label="Show timestamps"
            checked={t.chat.showTimestamp}
            disabled={locked}
            onChange={(showTimestamp) => setIn('chat', { showTimestamp })}
          />
        </Section>

        {/* ── Input Area ── */}
        <Section
          title="Input area"
          icon={<TextCursorInput className="size-4" />}
          description="Placeholder, send button, and focus style."
          premium
          locked={locked}
        >
          <Field label="Placeholder">
            <Input
              value={draft.placeholder}
              onChange={(e) => set('placeholder', e.target.value)}
              maxLength={80}
            />
          </Field>
          <ColorField
            label="Input border"
            value={t.input.borderColor}
            disabled={locked}
            onChange={(borderColor) => setIn('input', { borderColor })}
          />
          <ColorField
            label="Send button"
            value={t.input.sendButtonColor}
            disabled={locked}
            onChange={(sendButtonColor) => setIn('input', { sendButtonColor })}
          />
          <Choice
            label="Button style"
            value={t.input.buttonStyle}
            options={[
              { value: 'solid', label: 'Solid' },
              { value: 'outline', label: 'Outline' },
              { value: 'ghost', label: 'Ghost' },
              { value: 'gradient', label: 'Gradient' },
            ]}
            disabled={locked}
            onChange={(buttonStyle) => setIn('input', { buttonStyle })}
          />
          <Choice
            label="Focus style"
            value={t.input.focusStyle}
            options={[
              { value: 'ring', label: 'Ring' },
              { value: 'glow', label: 'Glow' },
              { value: 'underline', label: 'Underline' },
              { value: 'none', label: 'None' },
            ]}
            disabled={locked}
            onChange={(focusStyle) => setIn('input', { focusStyle })}
          />
          <ToggleField
            label="Attachment button"
            description="Show a paperclip in the composer."
            checked={t.input.showAttachment}
            disabled={locked}
            onChange={(showAttachment) => setIn('input', { showAttachment })}
          />
        </Section>

        {/* ── Launcher ── */}
        <Section
          title="Launcher"
          icon={<Rocket className="size-4" />}
          description="Icon, size, position, color, and badge."
          premium
          locked={locked}
        >
          <Choice
            label="Launcher icon"
            value={t.launcher.icon}
            options={[
              { value: 'chat', label: 'Chat' },
              { value: 'message', label: 'Message' },
              { value: 'sparkles', label: 'Sparkles' },
              { value: 'help', label: 'Help' },
              { value: 'bot', label: 'Bot' },
            ]}
            columns={3}
            disabled={locked}
            onChange={(icon) => setIn('launcher', { icon })}
          />
          {/* A custom image overrides the icon above. */}
          <ImagePicker
            kind="LAUNCHER"
            label="Custom launcher icon"
            hint="Overrides the icon"
            value={t.logos.launcher}
            onChange={(url) => setIn('logos', { launcher: url })}
            disabled={locked}
            round
            {...picker}
          />
          <Choice
            label="Launcher size"
            value={t.launcher.size}
            options={[
              { value: 'small', label: 'Small' },
              { value: 'medium', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
            columns={3}
            disabled={locked}
            onChange={(size) => setIn('launcher', { size })}
          />
          <Choice
            label="Launcher position"
            value={draft.position}
            options={[
              { value: 'bottom-right', label: 'Bottom right' },
              { value: 'bottom-left', label: 'Bottom left' },
            ]}
            onChange={(value) => set('position', value)}
          />
          <ColorField
            label="Launcher color"
            value={t.launcher.color}
            disabled={locked}
            onChange={(color) => setIn('launcher', { color })}
          />
          <Field label="Launcher label" hint="Optional text beside the icon">
            <Input
              value={draft.launcherLabel}
              onChange={(e) => set('launcherLabel', e.target.value)}
              maxLength={40}
            />
          </Field>
          <ToggleField
            label="Notification badge"
            checked={t.launcher.showBadge}
            disabled={locked}
            onChange={(showBadge) => setIn('launcher', { showBadge })}
          />
          {t.launcher.showBadge ? (
            <SliderField
              label="Badge count"
              value={t.launcher.badgeCount}
              min={0}
              max={99}
              unit=""
              disabled={locked}
              onChange={(badgeCount) => setIn('launcher', { badgeCount })}
            />
          ) : null}
        </Section>

        {/* ── Animations — six categories, one choice each. ── */}
        <Section
          title="Animations"
          icon={<Wand2 className="size-4" />}
          description="Six categories, one choice each."
          premium
          locked={locked}
        >
          <Choice
            label="Widget entrance"
            value={t.animations.entrance}
            options={[
              { value: 'fade-in', label: 'Fade In' },
              { value: 'slide-up', label: 'Slide Up' },
              { value: 'zoom-in', label: 'Zoom In' },
              { value: 'bounce-in', label: 'Bounce In' },
            ]}
            disabled={locked}
            onChange={(entrance) => setIn('animations', { entrance })}
          />
          <Choice
            label="Message animation"
            value={t.animations.message}
            options={[
              { value: 'fade', label: 'Fade' },
              { value: 'slide', label: 'Slide' },
              { value: 'scale', label: 'Scale' },
              { value: 'typewriter', label: 'Typewriter' },
            ]}
            disabled={locked}
            onChange={(message) => setIn('animations', { message })}
          />
          <Choice
            label="Button hover"
            value={t.animations.buttonHover}
            options={[
              { value: 'glow', label: 'Glow' },
              { value: 'ripple', label: 'Ripple' },
              { value: 'lift', label: 'Lift' },
              { value: 'pulse', label: 'Pulse' },
            ]}
            disabled={locked}
            onChange={(buttonHover) => setIn('animations', { buttonHover })}
          />
          <Choice
            label="Loading animation"
            value={t.animations.loading}
            options={[
              { value: 'typing', label: 'Typing' },
              { value: 'dots', label: 'Dots' },
              { value: 'pulse', label: 'Pulse' },
              { value: 'wave', label: 'Wave' },
            ]}
            disabled={locked}
            onChange={(loading) => setIn('animations', { loading })}
          />
          <Choice
            label="Background animation"
            value={t.animations.background}
            options={[
              { value: 'none', label: 'None' },
              { value: 'animated-gradient', label: 'Gradient' },
              { value: 'aurora', label: 'Aurora' },
              { value: 'particles', label: 'Particles' },
              { value: 'mesh', label: 'Mesh' },
            ]}
            columns={3}
            disabled={locked}
            onChange={(background) => setIn('animations', { background })}
          />
          <Choice
            label="Card hover effects"
            value={t.animations.cardHover}
            options={[
              { value: 'none', label: 'None' },
              { value: 'glass', label: 'Glass' },
              { value: 'lift', label: 'Lift' },
              { value: 'shine', label: 'Shine' },
              { value: 'tilt', label: 'Tilt' },
            ]}
            columns={3}
            disabled={locked}
            onChange={(cardHover) => setIn('animations', { cardHover })}
          />
        </Section>

        {/* ── Behavior ── */}
        <Section
          title="Behavior"
          icon={<Sparkles className="size-4" />}
          description="Model override and branding."
        >
          <Field label="Model" hint="Optional — overrides the store default">
            <Input
              value={draft.model}
              onChange={(e) => set('model', e.target.value)}
              placeholder="claude-sonnet-5"
              className="font-mono"
            />
          </Field>
          <ToggleField
            label="Show “Powered by ChatBot Pro”"
            checked={draft.showBranding}
            onChange={(value) => set('showBranding', value)}
          />
        </Section>

        {/* ── Install ── */}
        <Section
          title="Install"
          icon={<TerminalSquare className="size-4" />}
          description="Embed snippet and public key."
        >
          <pre className="bg-muted overflow-x-auto rounded-lg border p-3 font-mono text-[11px] leading-relaxed">
            {embed}
          </pre>
          <Button
            variant="outline"
            size="sm"
            onClick={() => copy(embed, 'embed')}
            className="w-fit gap-1.5"
          >
            {copied === 'embed' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            Copy snippet
          </Button>
          {/* Not a Field — there is no control here for a label to name. */}
          <span className="text-xs font-medium">Public key</span>
          <code className="bg-muted -mt-2 block overflow-x-auto rounded-md border px-2.5 py-2 font-mono text-xs">
            {publicKey}
          </code>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => copy(publicKey, 'key')}
              className="gap-1.5"
            >
              {copied === 'key' ? (
                <Check className="size-3.5" />
              ) : (
                <KeyRound className="size-3.5" />
              )}
              Copy key
            </Button>
            <Button variant="outline" size="sm" onClick={() => void rotateKey()} disabled={saving}>
              Rotate
            </Button>
          </div>
        </Section>

        <div className="h-2" />
      </div>

      {/* ══ RIGHT — sticky live preview. Always visible, never scrolls away. ══ */}
      <div className="xl:sticky xl:top-6 xl:h-fit">
        <div className="bg-card flex flex-col gap-3 rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-sm font-semibold">Live preview</span>
              <span className="text-muted-foreground text-[11px]">
                Updates instantly — no save needed.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {DEVICES.map((d) => {
                  const Icon = DEVICE_ICONS[d.id];
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDevice(d.id)}
                      aria-label={d.label}
                      title={d.label}
                      className={cn(
                        'rounded-md border p-1.5 transition-colors',
                        device === d.id
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border text-muted-foreground hover:bg-accent',
                      )}
                    >
                      <Icon className="size-3.5" />
                    </button>
                  );
                })}
              </div>
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href="/widget-preview" target="_blank" rel="noreferrer">
                  <ExternalLink className="size-3.5" /> Show Preview
                </a>
              </Button>
            </div>
          </div>

          <WidgetPreview
            draft={draft}
            premium={premium}
            device={device}
            className="min-h-130 h-[calc(100vh-19rem)]"
          />

          <div className="flex items-center gap-3">
            <Button onClick={() => void onSave()} disabled={saving} className="min-w-32">
              {saving ? <Loader2 className="animate-spin" /> : savedAt ? <Check /> : null}
              {saving ? 'Saving' : savedAt ? 'Saved' : 'Save settings'}
            </Button>
            {error ? <span className="text-destructive text-sm">{error}</span> : null}
            {!premium ? (
              <span className="text-muted-foreground text-xs">
                Preview shows the default look — premium styling is locked on Free.
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
