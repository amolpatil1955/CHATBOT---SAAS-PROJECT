/**
 * Plain <script> embed entry — the vanilla JS SDK. Exposes `window.ChatBotPro`
 * and auto-initializes from the script tag's `data-*` attributes:
 *
 *   <script src="https://app.example.com/widget/chatbot-pro-widget.js"
 *           data-public-key="cbp_pub_…" data-theme="auto" async></script>
 *
 * Or manually:  ChatBotPro.init({ publicKey: 'cbp_pub_…' })
 */
import { init, VERSION, type InitOptions, type WidgetHandle } from '@chatbot-pro/widget-sdk';

interface ChatBotProGlobal {
  version: string;
  init(options: InitOptions): WidgetHandle;
  /** Queued calls from a stub loader (`ChatBotPro.q.push(['init', opts])`). */
  q?: Array<[string, InitOptions]>;
}

function readScriptOptions(): InitOptions | null {
  const script = document.currentScript as HTMLScriptElement | null;
  const data = script?.dataset;
  if (!data?.publicKey) return null;

  const options: InitOptions = { publicKey: data.publicKey };
  if (data.apiBase) options.apiBase = data.apiBase;
  if (data.theme === 'auto' || data.theme === 'light' || data.theme === 'dark')
    options.themeMode = data.theme;
  if (data.color) options.primaryColor = data.color;
  if (data.font) options.fontFamily = data.font;
  if (data.position === 'bottom-left' || data.position === 'bottom-right')
    options.position = data.position;
  if (data.locale) options.locale = data.locale;
  if (data.open === 'true') options.openOnLoad = true;
  return options;
}

const api: ChatBotProGlobal = {
  version: VERSION,
  init: (options) => init(options),
};

const globalScope = window as unknown as { ChatBotPro?: ChatBotProGlobal };
const queued = globalScope.ChatBotPro?.q;
globalScope.ChatBotPro = api;
if (queued) {
  for (const [method, arg] of queued) {
    if (method === 'init') api.init(arg);
  }
}

const auto = readScriptOptions();
const scriptEl = document.currentScript as HTMLScriptElement | null;
if (auto && scriptEl?.dataset.auto !== 'false') {
  api.init(auto);
}
