import type { WidgetConfig, WidgetTheme } from './use-widget-settings';

/**
 * The builder's working copy. Every control edits the draft, so the preview
 * re-renders instantly; `save` is what persists it.
 */
export interface Draft {
  enabled: boolean;
  title: string;
  subtitle: string;
  launcherLabel: string;
  greeting: string;
  placeholder: string;
  suggested: string;
  themeMode: string;
  primaryColor: string;
  fontFamily: string;
  position: string;
  model: string;
  showBranding: boolean;
  theme: WidgetTheme;
}

export function toDraft(config: WidgetConfig): Draft {
  return {
    enabled: config.enabled,
    title: config.title,
    subtitle: config.subtitle ?? '',
    launcherLabel: config.launcherLabel ?? '',
    greeting: config.greeting,
    placeholder: config.placeholder,
    suggested: config.suggestedQuestions.join('\n'),
    themeMode: config.themeMode,
    primaryColor: config.primaryColor,
    fontFamily: config.fontFamily,
    position: config.position,
    model: config.model ?? '',
    showBranding: config.showBranding,
    theme: config.theme,
  };
}

export const FONTS = [
  { label: 'System default', value: '' },
  {
    label: 'Modern (Inter)',
    value: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  { label: 'Friendly (Nunito)', value: "'Nunito', 'Segoe UI', system-ui, sans-serif" },
  { label: 'Classic sans', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Elegant serif', value: "Georgia, 'Times New Roman', serif" },
  { label: 'Monospace', value: "'SF Mono', 'Roboto Mono', Menlo, monospace" },
] as const;
