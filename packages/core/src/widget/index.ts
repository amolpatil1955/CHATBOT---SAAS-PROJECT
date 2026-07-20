/**
 * Widget use-case: per-store public widget configuration for the embeddable
 * customer chat widget. Apps resolve config by public key (widget runtime) or
 * manage it for the dashboard store (settings UI).
 */
export {
  getWidgetByPublicKey,
  resolveDashboardWidget,
  updateDashboardWidget,
  rotateWidgetKey,
  toPublicConfig,
} from './config';
export type { WidgetConfigView, PublicWidgetConfig, WidgetConfigPatch } from './config';
export {
  DEFAULT_WIDGET_THEME,
  WIDGET_TEMPLATES,
  TEMPLATE_PRESETS,
  ENTRANCE_ANIMATIONS,
  MESSAGE_ANIMATIONS,
  BUTTON_HOVER_ANIMATIONS,
  LOADING_ANIMATIONS,
  BACKGROUND_ANIMATIONS,
  CARD_HOVER_ANIMATIONS,
  applyTemplate,
  sanitizeTheme,
  isPremiumPlan,
} from './theme';
export type {
  WidgetTheme,
  WidgetTemplate,
  WidgetLogos,
  WidgetBackground,
  WidgetHeaderTheme,
  WidgetChatTheme,
  WidgetInputTheme,
  WidgetLauncherTheme,
  WidgetAnimationsTheme,
  EntranceAnimation,
  MessageAnimation,
  ButtonHoverAnimation,
  LoadingAnimation,
  BackgroundAnimation,
  CardHoverAnimation,
  HeaderStyle,
  BubbleStyle,
  BubbleShadow,
  MessageWidth,
  AvatarStyle,
  ButtonStyle,
  FocusStyle,
  LauncherIcon,
  LauncherSize,
  BackgroundType,
} from './theme';
export {
  ALLOWED_ASSET_TYPES,
  MAX_ASSET_BYTES,
  WidgetAssetKind,
  assetUrl,
  uploadWidgetAsset,
  listWidgetAssets,
  readWidgetAsset,
  deleteWidgetAsset,
} from './assets';
export type { WidgetAssetView, UploadWidgetAssetInput } from './assets';
