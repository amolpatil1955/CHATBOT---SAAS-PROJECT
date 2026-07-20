import { Plan } from '@chatbot-pro/database';
import { describe, expect, it } from 'vitest';

import { DEFAULT_WIDGET_THEME, applyTemplate, isPremiumPlan, sanitizeTheme } from './theme';

const ASSET = '/api/widget/assets/ckabc123/raw';

describe('isPremiumPlan', () => {
  it('locks premium customization to paid plans', () => {
    expect(isPremiumPlan(Plan.FREE)).toBe(false);
    expect(isPremiumPlan(Plan.STARTER)).toBe(true);
    expect(isPremiumPlan(Plan.PRO)).toBe(true);
    expect(isPremiumPlan(Plan.BUSINESS)).toBe(true);
    expect(isPremiumPlan(Plan.ENTERPRISE)).toBe(true);
  });
});

describe('sanitizeTheme', () => {
  it('falls back to defaults for missing/garbage input', () => {
    expect(sanitizeTheme(null)).toEqual(DEFAULT_WIDGET_THEME);
    expect(sanitizeTheme({ template: 'hacker', botName: 42 })).toEqual(DEFAULT_WIDGET_THEME);
  });

  it('keeps valid values across sections', () => {
    const theme = sanitizeTheme({
      template: 'glassmorphism',
      botName: 'Aurora',
      header: { style: 'glass', showOnlineStatus: false, onlineLabel: 'Away' },
      chat: {
        bubbleStyle: 'tail',
        bubbleShadow: 'strong',
        messageWidth: 'wide',
        showTimestamp: true,
      },
      input: { focusStyle: 'glow', showAttachment: true },
      launcher: { size: 'large', showBadge: true, badgeCount: 7 },
    });
    expect(theme.template).toBe('glassmorphism');
    expect(theme.botName).toBe('Aurora');
    expect(theme.header.style).toBe('glass');
    expect(theme.header.showOnlineStatus).toBe(false);
    expect(theme.chat.bubbleShadow).toBe('strong');
    expect(theme.chat.messageWidth).toBe('wide');
    expect(theme.input.focusStyle).toBe('glow');
    expect(theme.launcher.badgeCount).toBe(7);
  });

  it('accepts all six animation categories', () => {
    const theme = sanitizeTheme({
      animations: {
        entrance: 'bounce-in',
        message: 'typewriter',
        buttonHover: 'ripple',
        loading: 'wave',
        background: 'aurora',
        cardHover: 'tilt',
      },
    });
    expect(theme.animations).toEqual({
      entrance: 'bounce-in',
      message: 'typewriter',
      buttonHover: 'ripple',
      loading: 'wave',
      background: 'aurora',
      cardHover: 'tilt',
    });
  });

  it('rejects unknown animation values', () => {
    const theme = sanitizeTheme({ animations: { entrance: 'explode', loading: 'nope' } });
    expect(theme.animations.entrance).toBe(DEFAULT_WIDGET_THEME.animations.entrance);
    expect(theme.animations.loading).toBe(DEFAULT_WIDGET_THEME.animations.loading);
  });

  it('rejects non-hex colors and clamps numbers', () => {
    const theme = sanitizeTheme({
      accentColor: 'javascript:alert(1)',
      borderRadius: 9999,
      background: { blur: -5, opacity: 42 },
      launcher: { badgeCount: 1000 },
    });
    expect(theme.accentColor).toBe(DEFAULT_WIDGET_THEME.accentColor);
    expect(theme.borderRadius).toBe(28);
    expect(theme.background.blur).toBe(0);
    expect(theme.background.opacity).toBe(1);
    expect(theme.launcher.badgeCount).toBe(99);
  });

  // Images may only come from our own upload endpoint — this styling renders on
  // third-party sites, so arbitrary remote URLs must never be accepted.
  it('only accepts hosted asset URLs for images/logos', () => {
    expect(sanitizeTheme({ background: { imageUrl: ASSET } }).background.imageUrl).toBe(ASSET);
    expect(sanitizeTheme({ logos: { company: ASSET } }).logos.company).toBe(ASSET);

    expect(
      sanitizeTheme({ background: { imageUrl: 'https://evil.example/x.png' } }).background.imageUrl,
    ).toBe('');
    expect(
      sanitizeTheme({ logos: { avatar: 'https://evil.example/x.png' } }).logos.avatar,
    ).toBeNull();
    expect(sanitizeTheme({ logos: { launcher: 'javascript:alert(1)' } }).logos.launcher).toBeNull();
    expect(
      sanitizeTheme({ logos: { company: '/api/widget/assets/../../etc/passwd/raw' } }).logos
        .company,
    ).toBeNull();
  });

  it('allows clearing an image', () => {
    expect(sanitizeTheme({ logos: { company: null } }).logos.company).toBeNull();
    expect(sanitizeTheme({ background: { imageUrl: '' } }).background.imageUrl).toBe('');
  });

  it('truncates welcome copy', () => {
    const theme = sanitizeTheme({ welcome: { enabled: true, headline: 'x'.repeat(200) } });
    expect(theme.welcome.enabled).toBe(true);
    expect(theme.welcome.headline).toHaveLength(80);
  });
});

describe('applyTemplate', () => {
  it('applies the preset and records the template', () => {
    const theme = applyTemplate(DEFAULT_WIDGET_THEME, 'dark');
    expect(theme.template).toBe('dark');
    expect(theme.background.color).toBe('#0f172a');
    expect(theme.accentColor).toBe('#22d3ee');
  });

  // Switching a look must not throw away the merchant's uploads.
  it('preserves uploads, bot name, and welcome copy', () => {
    const custom = sanitizeTheme({
      botName: 'Aurora',
      logos: { company: ASSET, avatar: ASSET, launcher: ASSET },
      background: { imageUrl: ASSET },
      welcome: { enabled: true, headline: 'Hey there' },
    });
    const theme = applyTemplate(custom, 'enterprise');
    expect(theme.template).toBe('enterprise');
    expect(theme.botName).toBe('Aurora');
    expect(theme.logos.company).toBe(ASSET);
    expect(theme.logos.launcher).toBe(ASSET);
    expect(theme.background.imageUrl).toBe(ASSET);
    expect(theme.welcome.headline).toBe('Hey there');
    // …while still adopting the preset's look.
    expect(theme.accentColor).toBe('#1d4ed8');
    expect(theme.chat.bubbleStyle).toBe('square');
  });

  it('produces a valid theme for every template', () => {
    for (const template of [
      'modern',
      'minimal',
      'glassmorphism',
      'gradient',
      'dark',
      'enterprise',
      'ecommerce',
      'support',
      'saas',
    ] as const) {
      const theme = applyTemplate(DEFAULT_WIDGET_THEME, template);
      expect(theme.template).toBe(template);
      expect(theme).toEqual(sanitizeTheme(theme));
    }
  });
});
