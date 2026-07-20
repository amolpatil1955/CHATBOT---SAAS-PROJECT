/**
 * Local dev harness (index.html). Boots the widget against a running dashboard
 * on http://localhost:3000. Set a real public key via `?key=cbp_pub_…` in the
 * URL, or the placeholder below (the widget stays hidden if the key is unknown).
 */
import { init } from '@chatbot-pro/widget-sdk';

const key = new URLSearchParams(window.location.search).get('key') ?? 'cbp_pub_dev';

init({
  publicKey: key,
  apiBase: 'http://localhost:3000',
  themeMode: 'auto',
  openOnLoad: true,
});
