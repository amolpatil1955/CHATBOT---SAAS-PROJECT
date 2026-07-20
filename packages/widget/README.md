# @chatbot-pro/widget-sdk

Framework-agnostic customer chat widget core for ChatBot Pro AI. Grounded,
streaming answers from the merchant's knowledge base, rendered in an isolated
Shadow DOM (no CSS collisions with the host page).

The standalone `<script>` embed bundle is built by `@chatbot-pro/widget` (Vite →
`chatbot-pro-widget.js`); the React binding is `@chatbot-pro/widget-react`.

## Script embed (vanilla)

```html
<script
  src="https://your-app.example.com/widget/chatbot-pro-widget.js"
  data-public-key="cbp_pub_xxx"
  data-theme="auto"
  data-position="bottom-right"
  async
></script>
```

Supported `data-*` attributes: `data-public-key` (required), `data-api-base`,
`data-theme` (`auto|light|dark`), `data-color` (hex), `data-position`
(`bottom-right|bottom-left`), `data-locale`, `data-open` (`true`), `data-auto`
(`false` to skip auto-init).

### Programmatic API

```js
const widget = ChatBotPro.init({ publicKey: 'cbp_pub_xxx' });
widget.open();
widget.close();
widget.toggle();
widget.destroy();
```

## NPM (bundler / SPA)

```bash
npm install @chatbot-pro/widget-sdk
```

```ts
import { init } from '@chatbot-pro/widget-sdk';

const widget = init({
  publicKey: 'cbp_pub_xxx',
  themeMode: 'auto',
  onOpen: () => console.log('opened'),
});
```

## React

```tsx
import { ChatBotProWidget } from '@chatbot-pro/widget-react';

<ChatBotProWidget publicKey="cbp_pub_xxx" themeMode="auto" />;
```

## Features

Streaming responses · Markdown + syntax highlighting · tables · images ·
citations · suggested questions · conversation history + reconnect · typing
indicator · auto-scroll · offline detection · dark/light/auto theme · full
keyboard support (Enter to send, Shift+Enter for newline, Esc to close) · focus
trap + ARIA roles · mobile responsive · localization-ready (en/es/fr/de).
