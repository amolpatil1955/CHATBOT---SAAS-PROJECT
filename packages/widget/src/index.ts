/**
 * @chatbot-pro/widget — embeddable customer chat widget.
 *
 * ESM entry point (npm/bundler usage). For a plain <script> embed that exposes
 * `window.ChatBotPro`, use the `./embed` build (dist/chatbot-pro-widget.js).
 */
import { ChatWidget } from './widget';

import type { InitOptions, WidgetHandle } from './types';

export const VERSION = '0.1.0';

export { ChatWidget } from './widget';
export type {
  InitOptions,
  WidgetHandle,
  PublicWidgetConfig,
  WidgetMessage,
  WidgetCitation,
  ThemeMode,
  Position,
} from './types';

/** Mount the widget and return an imperative handle. */
export function init(options: InitOptions): WidgetHandle {
  const widget = new ChatWidget(options);
  void widget.mount();
  return {
    open: () => widget.setOpen(true),
    close: () => widget.setOpen(false),
    toggle: () => widget.toggle(),
    destroy: () => widget.destroy(),
  };
}
