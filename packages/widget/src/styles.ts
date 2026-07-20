/** Scoped stylesheet injected into the widget's shadow root (no host collisions). */
export const STYLES = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }

.cbp-root {
  --cbp-primary: #4f46e5;
  --cbp-primary-fg: #ffffff;
  --cbp-bg: #ffffff;
  --cbp-fg: #1f2430;
  --cbp-muted: #6b7280;
  --cbp-surface: #f4f5f7;
  --cbp-border: #e5e7eb;
  --cbp-shadow: 0 12px 40px rgba(0,0,0,.16);
  --cbp-radius: 16px;
  --cbp-font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  position: fixed;
  z-index: var(--cbp-z, 2147483000);
  font-family: var(--cbp-font);
  font-size: 14px;
  line-height: 1.5;
  color: var(--cbp-fg);
}
.cbp-root[data-theme="dark"] {
  --cbp-bg: #16181d;
  --cbp-fg: #e7e9ee;
  --cbp-muted: #9aa1ac;
  --cbp-surface: #22252c;
  --cbp-border: #2e323b;
  --cbp-shadow: 0 12px 40px rgba(0,0,0,.5);
}
.cbp-root[data-pos="bottom-right"] { right: 20px; bottom: 20px; }
.cbp-root[data-pos="bottom-left"] { left: 20px; bottom: 20px; }

/* Launcher */
.cbp-launcher {
  position: relative; /* anchors the notification badge */
  display: inline-flex; align-items: center; gap: 8px;
  height: 56px; min-width: 56px; padding: 0 18px;
  border: none; border-radius: 999px; cursor: pointer;
  background: var(--cbp-primary); color: var(--cbp-primary-fg);
  box-shadow: var(--cbp-shadow);
  font: inherit; font-weight: 600;
  transition: transform .15s ease, box-shadow .15s ease;
}
.cbp-launcher:hover { transform: translateY(-2px); }
.cbp-launcher:focus-visible { outline: 3px solid color-mix(in srgb, var(--cbp-primary) 45%, transparent); outline-offset: 2px; }
.cbp-launcher svg { width: 24px; height: 24px; }
.cbp-launcher-label:empty { display: none; }

/* Panel */
.cbp-panel {
  display: none; flex-direction: column;
  width: 384px; height: 620px; max-height: calc(100vh - 40px);
  background: var(--cbp-bg); border: 1px solid var(--cbp-border);
  border-radius: var(--cbp-radius); box-shadow: var(--cbp-shadow);
  overflow: hidden; opacity: 0; transform: translateY(12px) scale(.98);
  transition: opacity .18s ease, transform .18s ease;
}
.cbp-root[data-open="true"] .cbp-panel { display: flex; opacity: 1; transform: none; }
.cbp-root[data-open="true"] .cbp-launcher { display: none; }

.cbp-header {
  display: flex; align-items: center; gap: 12px;
  padding: 14px 16px; background: var(--cbp-header-bg, var(--cbp-primary)); color: var(--cbp-primary-fg);
}

/* ── Premium theming (paid plans; vars set by applyPremiumTheme) ─────────── */

/* Background image/gradient + blur/opacity, without washing out the content. */
.cbp-root[data-template] .cbp-panel { position: relative; background: transparent; }
.cbp-root[data-template] .cbp-panel::before {
  content: ''; position: absolute; inset: 0; z-index: 0;
  background: var(--cbp-bg);
  opacity: var(--cbp-panel-opacity, 1);
  backdrop-filter: var(--cbp-panel-blur, none);
}
.cbp-root[data-template] .cbp-panel > * { position: relative; z-index: 1; }

/* Ambient background motion, behind the panel surface. */
.cbp-root[data-anim-bg="animated-gradient"] .cbp-panel::before {
  background-size: 200% 200%;
  animation: cbp-gradient-shift 8s ease infinite;
}
@keyframes cbp-gradient-shift {
  0%, 100% { background-position: 0% 50% }
  50% { background-position: 100% 50% }
}
.cbp-root[data-anim-bg="aurora"] .cbp-panel::after,
.cbp-root[data-anim-bg="particles"] .cbp-panel::after,
.cbp-root[data-anim-bg="mesh"] .cbp-panel::after {
  content: ''; position: absolute; inset: 0; z-index: 0; pointer-events: none;
}
.cbp-root[data-anim-bg="aurora"] .cbp-panel::after {
  inset: -50%;
  background:
    radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--cbp-accent) 45%, transparent), transparent 45%),
    radial-gradient(circle at 70% 60%, color-mix(in srgb, var(--cbp-gradient-to) 45%, transparent), transparent 45%);
  filter: blur(28px);
  animation: cbp-aurora 12s ease-in-out infinite alternate;
}
@keyframes cbp-aurora {
  0% { transform: translate(-6%, -4%) rotate(0deg) scale(1) }
  100% { transform: translate(6%, 4%) rotate(12deg) scale(1.15) }
}
.cbp-root[data-anim-bg="particles"] .cbp-panel::after {
  background-image:
    radial-gradient(circle, rgba(255,255,255,.7) 1px, transparent 1.5px),
    radial-gradient(circle, rgba(255,255,255,.45) 1px, transparent 1.5px);
  background-size: 48px 48px, 72px 72px;
  animation: cbp-particles 18s linear infinite;
}
@keyframes cbp-particles {
  from { background-position: 0 0, 24px 36px }
  to { background-position: 0 -240px, 24px -204px }
}
.cbp-root[data-anim-bg="mesh"] .cbp-panel::after {
  background:
    radial-gradient(at 20% 20%, color-mix(in srgb, var(--cbp-accent) 40%, transparent) 0, transparent 50%),
    radial-gradient(at 80% 25%, color-mix(in srgb, var(--cbp-gradient-to) 35%, transparent) 0, transparent 50%),
    radial-gradient(at 25% 80%, color-mix(in srgb, var(--cbp-gradient-from) 35%, transparent) 0, transparent 50%);
  animation: cbp-mesh 10s ease-in-out infinite alternate;
}
@keyframes cbp-mesh {
  0% { transform: scale(1) translate(0, 0) }
  100% { transform: scale(1.2) translate(-4%, 3%) }
}

/* Header styles */
.cbp-root[data-template] .cbp-header { color: var(--cbp-header-fg, var(--cbp-primary-fg)); }
.cbp-root[data-header="glass"] .cbp-header { backdrop-filter: blur(10px); }
.cbp-root[data-header="minimal"] .cbp-header { border-bottom: 1px solid var(--cbp-border); }
.cbp-logo { height: 22px; max-width: 84px; object-fit: contain; flex: none; }
.cbp-avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
.cbp-status { display: inline-flex; align-items: center; gap: 5px; }
.cbp-status::before {
  content: ''; width: 6px; height: 6px; border-radius: 999px; background: #34d399; flex: none;
}

/* Avatar shape */
.cbp-root[data-avatar="rounded"] .cbp-avatar { border-radius: 8px; }
.cbp-root[data-avatar="square"] .cbp-avatar { border-radius: 0; }
.cbp-root[data-avatar="none"] .cbp-avatar { display: none; }

/* Chat colors + bubble styles */
.cbp-root[data-template] .cbp-assistant .cbp-bubble {
  background: var(--cbp-bot-bg); color: var(--cbp-bot-fg);
  border-radius: var(--cbp-bubble-radius, 16px);
}
.cbp-root[data-template] .cbp-user .cbp-bubble {
  background: var(--cbp-user-bg); color: var(--cbp-user-fg);
  border-radius: var(--cbp-bubble-radius, 16px);
}
.cbp-root[data-bubble="square"] .cbp-bubble { border-radius: 0; }
.cbp-root[data-bubble="flat"] .cbp-bubble { border-radius: 6px; }
.cbp-root[data-bubble="tail"] .cbp-assistant .cbp-bubble { border-bottom-left-radius: 0; }
.cbp-root[data-bubble="tail"] .cbp-user .cbp-bubble { border-bottom-right-radius: 0; }

/* Bubble shadow */
.cbp-root[data-shadow="none"] .cbp-bubble { box-shadow: none; }
.cbp-root[data-shadow="soft"] .cbp-bubble { box-shadow: 0 1px 2px rgba(0,0,0,.07); }
.cbp-root[data-shadow="medium"] .cbp-bubble { box-shadow: 0 4px 10px rgba(0,0,0,.12); }
.cbp-root[data-shadow="strong"] .cbp-bubble { box-shadow: 0 10px 24px rgba(0,0,0,.2); }

/* Message width */
.cbp-root[data-width="narrow"] .cbp-bubble { max-width: 70%; }
.cbp-root[data-width="medium"] .cbp-bubble { max-width: 85%; }
.cbp-root[data-width="wide"] .cbp-bubble { max-width: 96%; }

/* Input area */
.cbp-root[data-template] .cbp-composer { border-top-color: var(--cbp-input-border); }
.cbp-root[data-template] .cbp-send { background: var(--cbp-send-bg); }
.cbp-root[data-button="outline"] .cbp-send {
  background: transparent; color: var(--cbp-send-bg); border: 1.5px solid var(--cbp-send-bg);
}
.cbp-root[data-button="ghost"] .cbp-send {
  background: color-mix(in srgb, var(--cbp-send-bg) 14%, transparent); color: var(--cbp-send-bg);
}
.cbp-root[data-button="gradient"] .cbp-send {
  background: linear-gradient(135deg, var(--cbp-send-bg), color-mix(in srgb, var(--cbp-send-bg) 45%, #ffffff));
}
.cbp-root[data-focus="glow"] .cbp-input:focus-visible {
  outline: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--cbp-accent) 35%, transparent);
}
.cbp-root[data-focus="underline"] .cbp-input:focus-visible {
  outline: none; border-bottom: 2px solid var(--cbp-accent);
}
.cbp-root[data-focus="none"] .cbp-input:focus-visible { outline: none; }
.cbp-attach {
  display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; flex: none; border: none; border-radius: 8px;
  background: transparent; color: var(--cbp-muted); cursor: pointer;
}
.cbp-attach:hover { background: var(--cbp-surface); }
.cbp-attach svg { width: 18px; height: 18px; }

/* Launcher: color, size, custom image, badge */
.cbp-root[data-template] .cbp-launcher { background: var(--cbp-launcher-bg); }
.cbp-root[data-button="gradient"] .cbp-launcher {
  background: linear-gradient(135deg, var(--cbp-launcher-bg), color-mix(in srgb, var(--cbp-launcher-bg) 45%, #ffffff));
}
/* Sizes must move min-width too — the base rule pins it at 56px. */
.cbp-root[data-launcher-size="small"] .cbp-launcher { height: 48px; min-width: 48px; padding: 0 14px; }
.cbp-root[data-launcher-size="small"] .cbp-launcher svg { width: 20px; height: 20px; }
.cbp-root[data-launcher-size="large"] .cbp-launcher { height: 68px; min-width: 68px; padding: 0 22px; }
.cbp-root[data-launcher-size="large"] .cbp-launcher svg { width: 28px; height: 28px; }
/* Without a label the launcher should be a true circle, not a pill. */
.cbp-launcher:has(.cbp-launcher-label:empty) { padding: 0; }
.cbp-launcher-icon { display: inline-flex; align-items: center; justify-content: center; }
.cbp-launcher-img { width: 100%; height: 100%; object-fit: cover; border-radius: 999px; }
.cbp-badge {
  position: absolute; top: -2px; right: -2px; min-width: 18px; height: 18px; padding: 0 5px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 999px; background: #ef4444; color: #fff;
  font-size: 11px; font-weight: 700; line-height: 1;
}

/* ── Animations: entrance ── */
@keyframes cbp-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes cbp-slide { from { opacity: 0; transform: translateY(24px) } to { opacity: 1; transform: none } }
@keyframes cbp-scale { from { opacity: 0; transform: scale(.94) } to { opacity: 1; transform: none } }
@keyframes cbp-bounce {
  0% { opacity: 0; transform: scale(.7) }
  60% { opacity: 1; transform: scale(1.04) }
  100% { transform: none }
}

.cbp-root[data-open="true"][data-anim-entrance="fade-in"] .cbp-panel { animation: cbp-fade .25s ease both; }
.cbp-root[data-open="true"][data-anim-entrance="slide-up"] .cbp-panel { animation: cbp-slide .3s ease both; }
.cbp-root[data-open="true"][data-anim-entrance="zoom-in"] .cbp-panel { animation: cbp-scale .25s ease both; }
.cbp-root[data-open="true"][data-anim-entrance="bounce-in"] .cbp-panel { animation: cbp-bounce .45s cubic-bezier(.34,1.56,.64,1) both; }

/* ── Animations: message ── */
.cbp-root[data-anim-message="fade"] .cbp-row { animation: cbp-fade .22s ease both; }
.cbp-root[data-anim-message="slide"] .cbp-row { animation: cbp-slide .22s ease both; }
.cbp-root[data-anim-message="scale"] .cbp-row { animation: cbp-scale .22s ease both; }
.cbp-root[data-anim-message="typewriter"] .cbp-row { animation: cbp-fade .4s ease both; }

/* ── Animations: button hover ── */
.cbp-root[data-anim-hover="glow"] .cbp-launcher,
.cbp-root[data-anim-hover="glow"] .cbp-send { transition: box-shadow .2s ease; }
.cbp-root[data-anim-hover="glow"] .cbp-launcher:hover,
.cbp-root[data-anim-hover="glow"] .cbp-send:hover {
  box-shadow: 0 0 18px color-mix(in srgb, var(--cbp-accent) 65%, transparent);
}
.cbp-root[data-anim-hover="ripple"] .cbp-launcher,
.cbp-root[data-anim-hover="ripple"] .cbp-send { transition: transform .1s ease; }
.cbp-root[data-anim-hover="ripple"] .cbp-launcher:active,
.cbp-root[data-anim-hover="ripple"] .cbp-send:active { transform: scale(.9); }
.cbp-root[data-anim-hover="lift"] .cbp-launcher,
.cbp-root[data-anim-hover="lift"] .cbp-send { transition: transform .16s ease; }
.cbp-root[data-anim-hover="lift"] .cbp-launcher:hover,
.cbp-root[data-anim-hover="lift"] .cbp-send:hover { transform: translateY(-2px); }
@keyframes cbp-pulse { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.07) } }
.cbp-root[data-anim-hover="pulse"] .cbp-launcher { animation: cbp-pulse 2s ease-in-out infinite; }

/* ── Animations: loading indicator ── */
@keyframes cbp-dot-bounce { 0%, 80%, 100% { transform: translateY(0) } 40% { transform: translateY(-5px) } }
@keyframes cbp-dot-fade { 0%, 100% { opacity: .25 } 50% { opacity: 1 } }
@keyframes cbp-loader-ping { 0% { transform: scale(.6); opacity: 1 } 100% { transform: scale(1.6); opacity: 0 } }
@keyframes cbp-wave { 0%, 100% { height: 5px } 50% { height: 13px } }

.cbp-root[data-anim-loading="typing"] .cbp-typing i { animation: cbp-dot-bounce 1.2s ease-in-out infinite; }
.cbp-root[data-anim-loading="dots"] .cbp-typing i { animation: cbp-dot-fade 1.2s ease-in-out infinite; }
.cbp-root[data-anim-loading="pulse"] .cbp-typing i { animation: cbp-loader-ping 1s ease-out infinite; }
.cbp-root[data-anim-loading="wave"] .cbp-typing {
  align-items: flex-end;
}
.cbp-root[data-anim-loading="wave"] .cbp-typing i {
  width: 3px; height: 13px; border-radius: 2px; animation: cbp-wave 1s ease-in-out infinite;
}
.cbp-root[data-anim-loading] .cbp-typing i:nth-child(2) { animation-delay: .15s; }
.cbp-root[data-anim-loading] .cbp-typing i:nth-child(3) { animation-delay: .3s; }

/* ── Animations: card hover (suggestion chips + citations) ── */
.cbp-root[data-anim-card="glass"] .cbp-chip:hover {
  background: rgba(255,255,255,.2); backdrop-filter: blur(6px);
}
.cbp-root[data-anim-card="lift"] .cbp-chip { transition: transform .16s ease, box-shadow .16s ease; }
.cbp-root[data-anim-card="lift"] .cbp-chip:hover {
  transform: translateY(-2px); box-shadow: 0 6px 14px rgba(0,0,0,.14);
}
.cbp-root[data-anim-card="shine"] .cbp-chip { transition: filter .16s ease; }
.cbp-root[data-anim-card="shine"] .cbp-chip:hover { filter: brightness(1.12); }
.cbp-root[data-anim-card="tilt"] .cbp-chip { transition: transform .16s ease; }
.cbp-root[data-anim-card="tilt"] .cbp-chip:hover { transform: rotate(-1deg) scale(1.03); }

@media (prefers-reduced-motion: reduce) {
  .cbp-root .cbp-panel, .cbp-root .cbp-row, .cbp-root .cbp-launcher,
  .cbp-root .cbp-panel::before, .cbp-root .cbp-panel::after,
  .cbp-root .cbp-typing span { animation: none !important; }
}
.cbp-header-text { min-width: 0; flex: 1; }
.cbp-avatar {
  display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; flex: none; border-radius: 999px;
  background: rgba(255,255,255,.22);
}
.cbp-avatar svg { width: 18px; height: 18px; }
.cbp-title { font-weight: 700; font-size: 15px; }
.cbp-subtitle { font-size: 12px; opacity: .85; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cbp-icon-btn {
  display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; border: none; border-radius: 8px; cursor: pointer;
  background: transparent; color: inherit;
}
.cbp-icon-btn:hover { background: rgba(255,255,255,.18); }
.cbp-icon-btn svg { width: 20px; height: 20px; }

.cbp-offline { padding: 8px 16px; font-size: 12px; background: #fdecc8; color: #7a5b12; }
.cbp-root[data-theme="dark"] .cbp-offline { background: #3a3416; color: #f0d894; }

.cbp-messages { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 14px; scroll-behavior: smooth; }
.cbp-messages::-webkit-scrollbar { width: 8px; }
.cbp-messages::-webkit-scrollbar-thumb { background: var(--cbp-border); border-radius: 8px; }

.cbp-row { display: flex; gap: 8px; align-items: flex-end; }
.cbp-row.cbp-user { flex-direction: row-reverse; }
.cbp-bubble {
  max-width: 84%; padding: 9px 13px; border-radius: 14px; word-wrap: break-word; overflow-wrap: anywhere;
}
.cbp-assistant .cbp-bubble { background: var(--cbp-surface); border-bottom-left-radius: 4px; }
.cbp-user .cbp-bubble { background: var(--cbp-primary); color: var(--cbp-primary-fg); border-bottom-right-radius: 4px; }
.cbp-bubble.cbp-error { background: #fdecec; color: #a12; border: 1px solid #f3caca; }

.cbp-bubble p { margin: 0 0 8px; } .cbp-bubble p:last-child { margin-bottom: 0; }
.cbp-bubble h1,.cbp-bubble h2,.cbp-bubble h3 { margin: 8px 0 4px; font-size: 14px; }
.cbp-bubble ul,.cbp-bubble ol { margin: 6px 0; padding-left: 20px; }
.cbp-bubble a { color: inherit; text-decoration: underline; }
.cbp-user .cbp-bubble a { color: var(--cbp-primary-fg); }
.cbp-bubble code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .86em; background: rgba(127,127,127,.16); padding: 1px 5px; border-radius: 5px; }
.cbp-bubble pre { background: #1e222b; color: #e7e9ee; border-radius: 10px; padding: 10px 12px; overflow-x: auto; margin: 8px 0; }
.cbp-bubble pre code { background: none; padding: 0; font-size: 12px; line-height: 1.5; }
.cbp-tok-str { color: #9ece6a; } .cbp-tok-num { color: #ff9e64; } .cbp-tok-kw { color: #7aa2f7; } .cbp-tok-comment { color: #7f8694; font-style: italic; }
.cbp-bubble blockquote { margin: 6px 0; padding-left: 10px; border-left: 3px solid var(--cbp-border); color: var(--cbp-muted); }
.cbp-bubble img { max-width: 100%; border-radius: 8px; margin: 6px 0; }
.cbp-table-wrap { overflow-x: auto; margin: 8px 0; }
.cbp-bubble table { border-collapse: collapse; width: 100%; font-size: 12px; }
.cbp-bubble th,.cbp-bubble td { border: 1px solid var(--cbp-border); padding: 5px 8px; text-align: left; }
.cbp-bubble th { background: rgba(127,127,127,.1); }

.cbp-cursor { display: inline-block; width: 7px; height: 15px; background: currentColor; opacity: .5; margin-left: 2px; vertical-align: text-bottom; animation: cbp-blink 1s steps(2) infinite; }
@keyframes cbp-blink { 0%,50% { opacity: .55; } 51%,100% { opacity: 0; } }

.cbp-citations { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.cbp-cite { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; padding: 3px 9px; border: 1px solid var(--cbp-border); border-radius: 999px; font-size: 11px; color: var(--cbp-muted); text-decoration: none; background: var(--cbp-bg); }
.cbp-cite:hover { color: var(--cbp-fg); }
.cbp-cite b { display: inline-flex; width: 15px; height: 15px; align-items: center; justify-content: center; border-radius: 4px; background: var(--cbp-surface); font-size: 10px; }
.cbp-cite span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 150px; }

.cbp-typing { display: inline-flex; gap: 4px; padding: 4px 0; }
.cbp-typing i { width: 7px; height: 7px; border-radius: 50%; background: var(--cbp-muted); animation: cbp-bounce 1.2s infinite; }
.cbp-typing i:nth-child(2) { animation-delay: .2s; } .cbp-typing i:nth-child(3) { animation-delay: .4s; }
@keyframes cbp-bounce { 0%,60%,100% { transform: translateY(0); opacity: .5; } 30% { transform: translateY(-5px); opacity: 1; } }

.cbp-suggestions { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 16px 12px; }
.cbp-chip { border: 1px solid var(--cbp-border); background: var(--cbp-bg); color: var(--cbp-fg); border-radius: 999px; padding: 7px 12px; font: inherit; font-size: 12.5px; cursor: pointer; }
.cbp-chip:hover { background: var(--cbp-surface); }

.cbp-composer { display: flex; gap: 8px; align-items: flex-end; padding: 12px 14px; border-top: 1px solid var(--cbp-border); }
.cbp-input { flex: 1; resize: none; max-height: 120px; min-height: 42px; padding: 10px 12px; border: 1px solid var(--cbp-border); border-radius: 12px; font: inherit; background: var(--cbp-bg); color: var(--cbp-fg); }
.cbp-input:focus { outline: none; border-color: var(--cbp-primary); }
.cbp-send { display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; border: none; border-radius: 12px; background: var(--cbp-primary); color: var(--cbp-primary-fg); cursor: pointer; flex-shrink: 0; }
.cbp-send:disabled { opacity: .45; cursor: not-allowed; }
.cbp-send svg { width: 20px; height: 20px; }

.cbp-footer { text-align: center; padding: 6px; font-size: 11px; color: var(--cbp-muted); }
.cbp-footer a { color: inherit; text-decoration: none; }

.cbp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

@media (max-width: 480px) {
  .cbp-root[data-pos] { right: 0; left: 0; bottom: 0; }
  .cbp-root[data-open="true"] .cbp-panel { width: 100vw; height: 100vh; max-height: 100vh; border-radius: 0; }
  .cbp-launcher { margin: 0 16px 16px; }
  .cbp-root[data-pos="bottom-left"] .cbp-launcher { float: left; } .cbp-root[data-pos="bottom-right"] .cbp-launcher { float: right; }
}
`;
