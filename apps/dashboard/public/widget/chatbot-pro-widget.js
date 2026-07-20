var Q=Object.defineProperty;var X=(m,b,v)=>b in m?Q(m,b,{enumerable:!0,configurable:!0,writable:!0,value:v}):m[b]=v;var c=(m,b,v)=>X(m,typeof b!="symbol"?b+"":b,v);(function(){"use strict";var O;class m{constructor(e,t){this.apiBase=e,this.publicKey=t}url(e){return`${this.apiBase}${e}`}async getConfig(){const e=await fetch(this.url(`/api/widget/config?key=${encodeURIComponent(this.publicKey)}`));if(!e.ok)throw new Error(`Failed to load widget config (${e.status}).`);return(await e.json()).config}async getHistory(e){try{const t=await fetch(this.url(`/api/widget/conversations/${encodeURIComponent(e)}?key=${encodeURIComponent(this.publicKey)}`));return t.ok?(await t.json()).messages??[]:[]}catch{return[]}}async streamChat(e,t){const a=await fetch(this.url("/api/widget/chat"),{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({key:this.publicKey,message:e.message,conversationId:e.conversationId,visitorId:e.visitorId}),...e.signal?{signal:e.signal}:{}});if(!a.ok||!a.body){let r=`Request failed (${a.status}).`;try{const l=await a.json();l.error&&(r=l.error)}catch{}throw new Error(r)}const n=a.body.getReader(),o=new TextDecoder;let s="";for(;;){const{value:r,done:l}=await n.read();if(l)break;s+=o.decode(r,{stream:!0});let g=s.indexOf(`

`);for(;g!==-1;){const y=s.slice(0,g);s=s.slice(g+2),g=s.indexOf(`

`);const w=y.split(`
`).find($=>$.startsWith("data:"));if(w)try{t(JSON.parse(w.slice(5).trim()))}catch{}}}}}const b={open:"Open chat",close:"Close chat",send:"Send message",inputAria:"Type your message",typing:"Assistant is typing…",sources:"Sources",offline:"You're offline. Messages will send when you reconnect.",reconnecting:"Reconnecting…",retry:"Retry",errorGeneric:"Something went wrong. Please try again.",poweredBy:"Powered by ChatBot Pro",minimize:"Minimize",attach:"Attach a file"},v={en:b,es:{open:"Abrir chat",close:"Cerrar chat",send:"Enviar mensaje",inputAria:"Escribe tu mensaje",typing:"El asistente está escribiendo…",sources:"Fuentes",offline:"Estás sin conexión. Los mensajes se enviarán al reconectar.",reconnecting:"Reconectando…",retry:"Reintentar",errorGeneric:"Algo salió mal. Inténtalo de nuevo.",poweredBy:"Con tecnología de ChatBot Pro",minimize:"Minimizar",attach:"Adjuntar un archivo"},fr:{open:"Ouvrir le chat",close:"Fermer le chat",send:"Envoyer le message",inputAria:"Saisissez votre message",typing:"L'assistant écrit…",sources:"Sources",offline:"Vous êtes hors ligne. Les messages seront envoyés à la reconnexion.",reconnecting:"Reconnexion…",retry:"Réessayer",errorGeneric:"Une erreur s'est produite. Veuillez réessayer.",poweredBy:"Propulsé par ChatBot Pro",minimize:"Réduire",attach:"Joindre un fichier"},de:{open:"Chat öffnen",close:"Chat schließen",send:"Nachricht senden",inputAria:"Geben Sie Ihre Nachricht ein",typing:"Assistent schreibt…",sources:"Quellen",offline:"Sie sind offline. Nachrichten werden gesendet, sobald Sie wieder online sind.",reconnecting:"Wiederverbindung…",retry:"Erneut versuchen",errorGeneric:"Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.",poweredBy:"Bereitgestellt von ChatBot Pro",minimize:"Minimieren",attach:"Datei anhängen"}};function A(i){const e=i.toLowerCase().split("-")[0]??"en";return{...b,...v[e]??{}}}function d(i){return i.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function S(i,e=!1){return/^(https?:\/\/|mailto:|\/|#)/i.test(i)?!0:e&&/^data:image\//i.test(i)}function j(i){const e=d(i),t=/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;)|(\/\/[^\n]*|#[^\n]*)|\b(\d+(?:\.\d+)?)\b|\b(const|let|var|function|func|def|return|if|else|elif|for|while|import|export|from|class|new|await|async|type|interface|public|private|true|false|null|None)\b/g;return e.replace(t,(a,n,o,s,r)=>n?`<span class="cbp-tok-str">${n}</span>`:o?`<span class="cbp-tok-comment">${o}</span>`:s?`<span class="cbp-tok-num">${s}</span>`:r?`<span class="cbp-tok-kw">${r}</span>`:a)}const B="",M="";function x(i){const e=[];let t=i.replace(/`([^`]+)`/g,(a,n)=>(e.push(`<code>${n}</code>`),`${B}${e.length-1}${M}`));return t=t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,(a,n,o)=>S(o,!0)?`<img src="${o}" alt="${n}" loading="lazy" />`:n),t=t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(a,n,o)=>S(o)?`<a href="${o}" target="_blank" rel="noopener noreferrer">${n}</a>`:n),t=t.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/__([^_]+)__/g,"<strong>$1</strong>"),t=t.replace(/(^|[^*])\*([^*\n]+)\*/g,"$1<em>$2</em>").replace(/(^|[^_\w])_([^_\n]+)_/g,"$1<em>$2</em>"),t=t.replace(new RegExp(`${B}(\\d+)${M}`,"g"),(a,n)=>e[Number(n)]??""),t}function H(i){return/^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)+\|?\s*$/.test(i)}function z(i){return i.trim().replace(/^\||\|$/g,"").split("|").map(e=>e.trim())}function R(i){const e=i.replace(/\r\n/g,`
`).split(`
`);let t="",a=0;for(;a<e.length;){const n=e[a]??"";if(n.trim()===""){a+=1;continue}const o=/^(#{1,6})\s+(.*)$/.exec(n);if(o){const r=o[1].length;t+=`<h${r}>${x(d(o[2].trim()))}</h${r}>`,a+=1;continue}if(/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(n)){t+="<hr />",a+=1;continue}if(n.includes("|")&&a+1<e.length&&H(e[a+1]??"")){const r=z(n);a+=2;const l=[];for(;a<e.length&&(e[a]??"").includes("|")&&(e[a]??"").trim()!=="";)l.push(z(e[a]??"")),a+=1;const g=`<thead><tr>${r.map(w=>`<th>${x(d(w))}</th>`).join("")}</tr></thead>`,y=`<tbody>${l.map(w=>`<tr>${w.map($=>`<td>${x(d($))}</td>`).join("")}</tr>`).join("")}</tbody>`;t+=`<div class="cbp-table-wrap"><table>${g}${y}</table></div>`;continue}if(/^\s*>\s?/.test(n)){const r=[];for(;a<e.length&&/^\s*>\s?/.test(e[a]??"");)r.push((e[a]??"").replace(/^\s*>\s?/,"")),a+=1;t+=`<blockquote>${x(d(r.join(`
`))).replace(/\n/g,"<br />")}</blockquote>`;continue}if(/^\s*\d+\.\s+/.test(n)){const r=[];for(;a<e.length&&/^\s*\d+\.\s+/.test(e[a]??"");)r.push((e[a]??"").replace(/^\s*\d+\.\s+/,"")),a+=1;t+=`<ol>${r.map(l=>`<li>${x(d(l))}</li>`).join("")}</ol>`;continue}if(/^\s*[-*+]\s+/.test(n)){const r=[];for(;a<e.length&&/^\s*[-*+]\s+/.test(e[a]??"");)r.push((e[a]??"").replace(/^\s*[-*+]\s+/,"")),a+=1;t+=`<ul>${r.map(l=>`<li>${x(d(l))}</li>`).join("")}</ul>`;continue}const s=[];for(;a<e.length&&(e[a]??"").trim()!==""&&!/^(#{1,6}\s|\s*>|\s*[-*+]\s|\s*\d+\.\s)/.test(e[a]??"");)s.push(e[a]??""),a+=1;t+=`<p>${x(d(s.join(`
`))).replace(/\n/g,"<br />")}</p>`}return t}function _(i){const e=i.split("```");let t="";for(let a=0;a<e.length;a+=1){const n=e[a]??"";if(a%2===1){const o=n.indexOf(`
`),s=o>=0?n.slice(0,o).trim():"",r=o>=0?n.slice(o+1):n;t+=`<pre><code class="cbp-lang-${d(s)}">${j(r.replace(/\n$/,""))}</code></pre>`}else t+=R(n)}return t}const N=`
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
`,f='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">',h={chat:`${f}<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,close:`${f}<path d="M18 6 6 18M6 6l12 12"/></svg>`,send:`${f}<path d="M12 19V5M5 12l7-7 7 7"/></svg>`,stop:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',paperclip:`${f}<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>`},K={chat:h.chat,message:`${f}<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/></svg>`,sparkles:`${f}<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z"/></svg>`,help:`${f}<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>`,bot:`${f}<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4M8 16h.01M16 16h.01"/></svg>`};let L=0;function k(i){return L+=1,`${i}-${L}`}function p(i,e,t){const a=document.createElement(i);return e&&(a.className=e),t!==void 0&&(a.innerHTML=t),a}class q{constructor(e){c(this,"options");c(this,"apiBase");c(this,"client");c(this,"visitorId");c(this,"config",null);c(this,"t");c(this,"host");c(this,"shadow");c(this,"root");c(this,"launcher");c(this,"launcherIconEl");c(this,"badgeEl");c(this,"panel");c(this,"header");c(this,"avatarEl");c(this,"subtitleEl");c(this,"messagesEl");c(this,"suggestionsEl");c(this,"offlineEl");c(this,"input");c(this,"sendBtn");c(this,"attachBtn");c(this,"messages",[]);c(this,"refs",new Map);c(this,"conversationId",null);c(this,"open",!1);c(this,"streaming",!1);c(this,"controller",null);c(this,"lastUserMessage","");c(this,"historyLoaded",!1);c(this,"atBottom",!0);c(this,"onNetworkChange",()=>this.updateOfflineState());this.options=e,this.apiBase=(e.apiBase??U()).replace(/\/$/,""),this.client=new m(this.apiBase,e.publicKey),this.visitorId=G(),this.t=A(e.locale??"en")}async mount(){var e,t;this.host=p("div"),this.host.setAttribute("data-chatbot-pro",""),this.shadow=this.host.attachShadow({mode:"open"}),document.body.appendChild(this.host);try{this.config=await this.client.getConfig()}catch{return}this.config.enabled&&(this.t=A(this.options.locale??this.config.locale),this.build(),this.applyTheme(),this.bindGlobalEvents(),this.conversationId=localStorage.getItem(this.convKey()),(t=(e=this.options).onReady)==null||t.call(e),this.options.openOnLoad&&this.setOpen(!0))}destroy(){var e,t;(e=this.controller)==null||e.abort(),window.removeEventListener("online",this.onNetworkChange),window.removeEventListener("offline",this.onNetworkChange),(t=this.host)==null||t.remove()}build(){const e=this.config,t=p("style");t.textContent=N,this.shadow.appendChild(t),this.root=p("div","cbp-root"),this.root.setAttribute("data-pos",F(this.options.position??e.position)),this.root.setAttribute("data-open","false"),this.options.zIndex&&this.root.style.setProperty("--cbp-z",String(this.options.zIndex)),this.launcher=p("button","cbp-launcher"),this.launcher.type="button",this.launcher.setAttribute("aria-label",this.t.open),this.launcherIconEl=p("span","cbp-launcher-icon",h.chat);const a=p("span","cbp-launcher-label",u(e.launcherLabel??""));this.badgeEl=p("span","cbp-badge"),this.badgeEl.style.display="none",this.launcher.append(this.launcherIconEl,a,this.badgeEl),this.launcher.addEventListener("click",()=>this.setOpen(!0)),this.panel=p("div","cbp-panel"),this.panel.setAttribute("role","dialog"),this.panel.setAttribute("aria-modal","true"),this.panel.setAttribute("aria-label",e.title),this.header=p("div","cbp-header"),this.avatarEl=p("span","cbp-avatar",h.chat),this.avatarEl.setAttribute("aria-hidden","true");const n=p("div","cbp-header-text");n.appendChild(p("div","cbp-title",u(e.title))),this.subtitleEl=p("div","cbp-subtitle",u(e.subtitle??"")),e.subtitle||(this.subtitleEl.style.display="none"),n.appendChild(this.subtitleEl);const o=p("button","cbp-icon-btn",h.close);o.type="button",o.setAttribute("aria-label",this.t.close),o.addEventListener("click",()=>this.setOpen(!1)),this.header.append(this.avatarEl,n,o),this.offlineEl=p("div","cbp-offline",u(this.t.offline)),this.offlineEl.style.display="none",this.messagesEl=p("div","cbp-messages"),this.messagesEl.setAttribute("role","log"),this.messagesEl.setAttribute("aria-live","polite"),this.messagesEl.setAttribute("aria-atomic","false"),this.suggestionsEl=p("div","cbp-suggestions");const s=p("div","cbp-composer");if(this.attachBtn=p("button","cbp-attach",h.paperclip),this.attachBtn.type="button",this.attachBtn.setAttribute("aria-label",this.t.attach),this.attachBtn.style.display="none",this.input=p("textarea","cbp-input"),this.input.rows=1,this.input.placeholder=e.placeholder,this.input.setAttribute("aria-label",this.t.inputAria),this.input.addEventListener("input",()=>this.autosize()),this.input.addEventListener("keydown",r=>this.onInputKey(r)),this.sendBtn=p("button","cbp-send",h.send),this.sendBtn.type="button",this.sendBtn.setAttribute("aria-label",this.t.send),this.sendBtn.addEventListener("click",()=>this.onSendClick()),s.append(this.attachBtn,this.input,this.sendBtn),this.panel.append(this.header,this.offlineEl,this.messagesEl,this.suggestionsEl,s),e.showBranding){const r=p("div","cbp-footer",`<a href="https://chatbotpro.ai" target="_blank" rel="noopener noreferrer">${u(this.t.poweredBy)}</a>`);this.panel.appendChild(r)}this.root.append(this.launcher,this.panel),this.shadow.appendChild(this.root),this.panel.addEventListener("keydown",r=>this.onPanelKey(r)),this.messagesEl.addEventListener("scroll",()=>this.trackScroll()),this.updateOfflineState()}renderGreetingAndSuggestions(){const e=this.config;if(this.messages.length===0&&e.greeting&&this.appendMessage({id:k("a"),role:"assistant",content:e.greeting}),this.suggestionsEl.innerHTML="",this.messages.length<=1)for(const t of e.suggestedQuestions){const a=p("button","cbp-chip",u(t));a.type="button",a.addEventListener("click",()=>this.send(t)),this.suggestionsEl.appendChild(a)}}setOpen(e){var t,a,n,o;this.open=e,this.root.setAttribute("data-open",String(e)),e?(this.historyLoaded?this.messages.length===0&&this.renderGreetingAndSuggestions():this.loadHistory(),(a=(t=this.options).onOpen)==null||a.call(t),window.setTimeout(()=>this.input.focus(),60),this.scrollToBottom()):((o=(n=this.options).onClose)==null||o.call(n),this.launcher.focus())}toggle(){this.setOpen(!this.open)}async loadHistory(){if(this.historyLoaded=!0,this.conversationId){const e=await this.client.getHistory(this.conversationId);if(e.length>0){for(const t of e)this.appendMessage(t);this.suggestionsEl.innerHTML="",this.scrollToBottom();return}this.conversationId=null,localStorage.removeItem(this.convKey())}this.renderGreetingAndSuggestions()}onSendClick(){var e;if(this.streaming){(e=this.controller)==null||e.abort();return}this.send(this.input.value)}onInputKey(e){e.key==="Enter"&&!e.shiftKey&&(e.preventDefault(),this.send(this.input.value))}send(e){const t=e.trim();if(t===""||this.streaming)return;if(!navigator.onLine){this.updateOfflineState();return}this.lastUserMessage=t,this.input.value="",this.autosize(),this.suggestionsEl.innerHTML="",this.appendMessage({id:k("u"),role:"user",content:t});const a={id:k("a"),role:"assistant",content:"",pending:!0};this.appendMessage(a),this.stream(t,a)}async stream(e,t){var n,o,s;this.setStreaming(!0),this.controller=new AbortController;let a="";try{await this.client.streamChat({message:e,...this.conversationId?{conversationId:this.conversationId}:{},visitorId:this.visitorId,signal:this.controller.signal},r=>{var l,g;switch(r.type){case"start":r.conversationId&&(this.conversationId=r.conversationId,localStorage.setItem(this.convKey(),r.conversationId));break;case"retrieval":t.citations=r.citations??[];break;case"token":a+=r.text??"",t.content=a,t.pending=!1,t.streaming=!0,this.patchMessage(t);break;case"done":{const y=typeof r.message=="object"?r.message:void 0;t.content=(y==null?void 0:y.content)??a,t.pending=!1,t.streaming=!1,this.patchMessage(t),(g=(l=this.options).onMessage)==null||g.call(l,{role:"assistant",content:t.content});break}case"error":throw new Error(r.message??this.t.errorGeneric)}})}catch(r){if((n=this.controller)!=null&&n.signal.aborted)t.pending=!1,t.streaming=!1,t.content===""?this.removeMessage(t.id):this.patchMessage(t);else{const l=r instanceof Error?r.message:this.t.errorGeneric;t.content=l,t.pending=!1,t.streaming=!1,t.error=!0,this.patchMessage(t),this.renderRetry(),(s=(o=this.options).onError)==null||s.call(o,l)}}finally{this.setStreaming(!1),this.controller=null}}renderRetry(){this.suggestionsEl.innerHTML="";const e=p("button","cbp-chip",u(this.t.retry));e.type="button",e.addEventListener("click",()=>{this.suggestionsEl.innerHTML="",this.send(this.lastUserMessage)}),this.suggestionsEl.appendChild(e)}setStreaming(e){this.streaming=e,this.sendBtn.innerHTML=e?h.stop:h.send,this.sendBtn.setAttribute("aria-label",e?this.t.minimize:this.t.send)}appendMessage(e){this.messages.push(e);const t=p("div",`cbp-row cbp-${e.role}`),a=p("div","cbp-bubble"),n=p("div","cbp-citations"),o=p("div");o.appendChild(a),o.appendChild(n),t.appendChild(o),this.messagesEl.appendChild(t),this.refs.set(e.id,{row:t,bubble:a,citations:n}),this.patchMessage(e),this.scrollToBottom()}patchMessage(e){const t=this.refs.get(e.id);t&&(t.bubble.classList.toggle("cbp-error",!!e.error),e.pending&&e.content===""?t.bubble.innerHTML='<div class="cbp-typing" aria-label="'+Y(this.t.typing)+'"><i></i><i></i><i></i></div>':e.role==="user"?(t.bubble.textContent=e.content,t.bubble.style.whiteSpace="pre-wrap"):t.bubble.innerHTML=_(e.content)+(e.streaming?'<span class="cbp-cursor"></span>':""),t.citations.innerHTML="",!e.streaming&&e.citations&&e.citations.length>0&&e.citations.forEach((a,n)=>{const o=a.title??a.url??a.documentId,s=`<b>${n+1}</b><span>${u(o)}</span>`,r=a.url?p("a","cbp-cite",s):p("span","cbp-cite",s);a.url&&r instanceof HTMLAnchorElement&&(r.href=a.url,r.target="_blank",r.rel="noopener noreferrer"),t.citations.appendChild(r)}),this.scrollToBottom())}removeMessage(e){const t=this.refs.get(e);t==null||t.row.remove(),this.refs.delete(e);const a=this.messages.findIndex(n=>n.id===e);a>=0&&this.messages.splice(a,1)}trackScroll(){const e=this.messagesEl;this.atBottom=e.scrollHeight-e.scrollTop-e.clientHeight<60}scrollToBottom(){this.atBottom&&window.requestAnimationFrame(()=>{this.messagesEl.scrollTop=this.messagesEl.scrollHeight})}autosize(){this.input.style.height="auto",this.input.style.height=`${Math.min(this.input.scrollHeight,120)}px`}onPanelKey(e){if(e.key==="Escape"){e.preventDefault(),this.setOpen(!1);return}if(e.key!=="Tab")return;const t=this.panel.querySelectorAll('button, [href], textarea, input, [tabindex]:not([tabindex="-1"])');if(t.length===0)return;const a=t[0],n=t[t.length-1],o=this.shadow.activeElement;e.shiftKey&&o===a?(e.preventDefault(),n.focus()):!e.shiftKey&&o===n&&(e.preventDefault(),a.focus())}bindGlobalEvents(){window.addEventListener("online",this.onNetworkChange),window.addEventListener("offline",this.onNetworkChange)}updateOfflineState(){const e=!navigator.onLine;this.offlineEl.style.display=e?"block":"none",this.offlineEl.textContent=e?this.t.offline:"",this.sendBtn.disabled=e&&!this.streaming}applyTheme(){const e=this.config,t=D(this.options.themeMode??e.themeMode),a=t==="auto"?window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light":t;this.root.setAttribute("data-theme",a);const n=this.options.primaryColor??e.primaryColor;n&&this.root.style.setProperty("--cbp-primary",n);const o=this.options.fontFamily??e.fontFamily;o&&this.root.style.setProperty("--cbp-font",o),this.applyPremiumTheme(),t==="auto"&&window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",s=>{this.root.setAttribute("data-theme",s.matches?"dark":"light")})}applyPremiumTheme(){var l;const e=(l=this.config)==null?void 0:l.theme;if(!e)return;const t=this.root.style;this.options.primaryColor||t.setProperty("--cbp-primary",e.accentColor),t.setProperty("--cbp-accent",e.accentColor),t.setProperty("--cbp-secondary",e.secondaryColor),t.setProperty("--cbp-radius",`${e.borderRadius}px`);const a=e.background,n=a.type==="gradient"?`linear-gradient(135deg, ${a.gradientFrom}, ${a.gradientTo})`:a.type==="image"&&a.imageUrl?`url("${a.imageUrl}") center/cover no-repeat`:a.color;t.setProperty("--cbp-bg",n),t.setProperty("--cbp-gradient-from",a.gradientFrom),t.setProperty("--cbp-gradient-to",a.gradientTo),t.setProperty("--cbp-panel-opacity",String(a.opacity)),t.setProperty("--cbp-panel-blur",a.blur>0?`blur(${a.blur}px)`:"none");const o=e.header;t.setProperty("--cbp-header-bg",o.style==="gradient"?`linear-gradient(135deg, ${o.background}, ${a.gradientTo})`:o.style==="glass"?`${o.background}26`:o.style==="minimal"?"transparent":o.background),t.setProperty("--cbp-header-fg",o.textColor);const s=e.chat;t.setProperty("--cbp-user-bg",s.userBubbleColor),t.setProperty("--cbp-user-fg",s.userTextColor),t.setProperty("--cbp-bot-bg",s.botBubbleColor),t.setProperty("--cbp-bot-fg",s.botTextColor),t.setProperty("--cbp-bubble-radius",`${s.bubbleRadius}px`),t.setProperty("--cbp-input-border",e.input.borderColor),t.setProperty("--cbp-send-bg",e.input.sendButtonColor),t.setProperty("--cbp-launcher-bg",e.launcher.color);const r=this.root;r.setAttribute("data-template",e.template),r.setAttribute("data-header",o.style),r.setAttribute("data-bubble",s.bubbleStyle),r.setAttribute("data-shadow",s.bubbleShadow),r.setAttribute("data-width",s.messageWidth),r.setAttribute("data-avatar",e.avatarStyle),r.setAttribute("data-button",e.input.buttonStyle),r.setAttribute("data-focus",e.input.focusStyle),r.setAttribute("data-launcher-size",e.launcher.size),r.setAttribute("data-anim-entrance",e.animations.entrance),r.setAttribute("data-anim-message",e.animations.message),r.setAttribute("data-anim-hover",e.animations.buttonHover),r.setAttribute("data-anim-loading",e.animations.loading),r.setAttribute("data-anim-bg",e.animations.background),r.setAttribute("data-anim-card",e.animations.cardHover),this.applyThemeContent(e)}applyThemeContent(e){var a,n;const t=this.header.querySelector(".cbp-logo");if(t==null||t.remove(),e.header.showLogo&&e.logos.company){const o=document.createElement("img");o.className="cbp-logo",o.src=e.logos.company,o.alt="",this.header.insertBefore(o,this.header.firstChild)}if(this.avatarEl.style.display=e.header.showBotIcon?"":"none",e.logos.avatar){this.avatarEl.replaceChildren();const o=document.createElement("img");o.src=e.logos.avatar,o.alt="",this.avatarEl.appendChild(o)}if(e.logos.launcher){const o=document.createElement("img");o.className="cbp-launcher-img",o.src=e.logos.launcher,o.alt="",this.launcherIconEl.replaceChildren(o)}else this.launcherIconEl.innerHTML=K[e.launcher.icon]??h.chat;this.badgeEl.style.display=e.launcher.showBadge?"":"none",this.badgeEl.textContent=String(e.launcher.badgeCount),e.header.showOnlineStatus?(this.subtitleEl.className="cbp-subtitle cbp-status",this.subtitleEl.textContent=e.header.onlineLabel,this.subtitleEl.style.display=""):(this.subtitleEl.className="cbp-subtitle",this.subtitleEl.textContent=((a=this.config)==null?void 0:a.subtitle)??"",this.subtitleEl.style.display=(n=this.config)!=null&&n.subtitle?"":"none"),this.attachBtn.style.display=e.input.showAttachment?"":"none"}convKey(){return`cbp_conv_${this.options.publicKey}`}}function U(){const i=document.currentScript;if(i!=null&&i.src)try{return new URL(i.src).origin}catch{}return window.location.origin}function G(){const i="cbp_visitor";let e=localStorage.getItem(i);return e||(e=typeof crypto<"u"&&"randomUUID"in crypto?crypto.randomUUID():`v-${Date.now()}-${Math.floor(Math.random()*1e9)}`,localStorage.setItem(i,e)),e}function D(i){return i==="light"||i==="dark"?i:"auto"}function F(i){return i==="bottom-left"?"bottom-left":"bottom-right"}function u(i){return i.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function Y(i){return u(i).replace(/"/g,"&quot;")}const V="0.1.0";function W(i){const e=new q(i);return e.mount(),{open:()=>e.setOpen(!0),close:()=>e.setOpen(!1),toggle:()=>e.toggle(),destroy:()=>e.destroy()}}function J(){const i=document.currentScript,e=i==null?void 0:i.dataset;if(!(e!=null&&e.publicKey))return null;const t={publicKey:e.publicKey};return e.apiBase&&(t.apiBase=e.apiBase),(e.theme==="auto"||e.theme==="light"||e.theme==="dark")&&(t.themeMode=e.theme),e.color&&(t.primaryColor=e.color),e.font&&(t.fontFamily=e.font),(e.position==="bottom-left"||e.position==="bottom-right")&&(t.position=e.position),e.locale&&(t.locale=e.locale),e.open==="true"&&(t.openOnLoad=!0),t}const E={version:V,init:i=>W(i)},I=window,T=(O=I.ChatBotPro)==null?void 0:O.q;if(I.ChatBotPro=E,T)for(const[i,e]of T)i==="init"&&E.init(e);const P=J(),C=document.currentScript;P&&(C==null?void 0:C.dataset.auto)!=="false"&&E.init(P)})();
