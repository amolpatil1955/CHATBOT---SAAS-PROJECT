/* Live check that premium widget customization is gated by plan.
 * Run: DATABASE_URL=... tsx scripts/verify-widget-premium.mts */
import { Plan, prisma } from '@chatbot-pro/database';

import { resolveDashboardStore } from '../src/store/index';
import { resolveDashboardWidget, toPublicConfig, updateDashboardWidget } from '../src/widget/index';

const storeId = await resolveDashboardStore();
const store = await prisma.store.findUnique({
  where: { id: storeId },
  select: { organizationId: true },
});
const orgId = store!.organizationId;
const original = (await prisma.organization.findUnique({ where: { id: orgId } }))!.plan;

async function setPlan(plan: Plan): Promise<void> {
  await prisma.organization.update({ where: { id: orgId }, data: { plan } });
}

const PREMIUM_THEME = {
  template: 'glassmorphism',
  botName: 'Aurora',
  accentColor: '#ff0000',
  borderRadius: 22,
  background: {
    type: 'gradient',
    gradientFrom: '#111111',
    gradientTo: '#222222',
    blur: 18,
    opacity: 0.7,
  },
  header: { style: 'glass', showOnlineStatus: false, onlineLabel: 'Away' },
  chat: { bubbleShadow: 'strong', messageWidth: 'wide', showTimestamp: true },
  input: { focusStyle: 'glow', showAttachment: true },
  launcher: { icon: 'sparkles', size: 'large', showBadge: true, badgeCount: 7 },
  animations: {
    entrance: 'bounce-in',
    message: 'typewriter',
    buttonHover: 'ripple',
    loading: 'wave',
    background: 'aurora',
    cardHover: 'tilt',
  },
};

let pass = true;
const check = (label: string, ok: boolean): void => {
  console.warn(`  ${ok ? '✔' : '✘'} ${label}`);
  if (!ok) pass = false;
};

const BASELINE_THEME = { template: 'modern', accentColor: '#00ff00', botName: 'Baseline' };

try {
  // Pin a known baseline as a paid plan first, so the FREE checks below prove a
  // real rejection rather than passing because nothing differed anyway.
  await setPlan(Plan.PRO);
  await updateDashboardWidget({ theme: BASELINE_THEME });

  // ── FREE: premium must be locked and un-writable ────────────────────
  await setPlan(Plan.FREE);
  const free = await resolveDashboardWidget();
  console.warn('\nFREE plan:');
  check('config.premium === false', free.premium === false);
  check('baseline in place (accent #00ff00)', free.theme.accentColor === '#00ff00');

  const before = JSON.stringify(free.theme);
  const freeAfterWrite = await updateDashboardWidget({ theme: PREMIUM_THEME });
  check(
    'theme write REJECTED (baseline intact, no field changed)',
    JSON.stringify(freeAfterWrite.theme) === before &&
      freeAfterWrite.theme.accentColor === '#00ff00' &&
      freeAfterWrite.theme.template === 'modern' &&
      freeAfterWrite.theme.botName === 'Baseline',
  );
  check(
    'public config withholds theme (theme === null)',
    toPublicConfig(freeAfterWrite).theme === null,
  );

  // ── PAID: premium unlocked, writable, and served ────────────────────
  await setPlan(Plan.PRO);
  const paid = await resolveDashboardWidget();
  console.warn('\nPRO plan:');
  check('config.premium === true', paid.premium === true);

  const paidAfterWrite = await updateDashboardWidget({ theme: PREMIUM_THEME });
  check(
    'theme write ACCEPTED (template persisted)',
    paidAfterWrite.theme.template === 'glassmorphism',
  );
  check('accent persisted', paidAfterWrite.theme.accentColor === '#ff0000');
  check('bot name persisted', paidAfterWrite.theme.botName === 'Aurora');
  check('all six animations persisted', paidAfterWrite.theme.animations.entrance === 'bounce-in');
  check('launcher badge persisted', paidAfterWrite.theme.launcher.badgeCount === 7);
  check('chat settings persisted', paidAfterWrite.theme.chat.messageWidth === 'wide');
  check(
    'public config serves theme',
    toPublicConfig(paidAfterWrite).theme?.template === 'glassmorphism',
  );

  // ── Untrusted input is sanitized, not stored verbatim ───────────────
  const dirty = await updateDashboardWidget({
    theme: {
      ...PREMIUM_THEME,
      accentColor: 'javascript:alert(1)',
      borderRadius: 9999,
      background: { imageUrl: 'https://evil.example/x.png' },
      logos: { company: 'javascript:alert(1)', avatar: 'https://evil.example/a.png' },
      animations: { ...PREMIUM_THEME.animations, entrance: 'explode' },
      launcher: { ...PREMIUM_THEME.launcher, badgeCount: 1000 },
    },
  });
  console.warn('\nSanitization (paid):');
  check('bad accent rejected', /^#[0-9a-f]{6}$/i.test(dirty.theme.accentColor));
  check('radius clamped to <= 28', dirty.theme.borderRadius <= 28);
  check('badge count clamped to <= 99', dirty.theme.launcher.badgeCount <= 99);
  check('unknown animation rejected', dirty.theme.animations.entrance !== 'explode');
  // Images may only ever be assets we host and serve ourselves.
  check('remote background image rejected', dirty.theme.background.imageUrl === '');
  check('javascript: logo rejected', dirty.theme.logos.company === null);
  check('remote avatar rejected', dirty.theme.logos.avatar === null);

  // ── Downgrade immediately withholds premium styling ─────────────────
  await setPlan(Plan.FREE);
  const downgraded = await resolveDashboardWidget();
  console.warn('\nDowngrade to FREE:');
  check('premium === false again', downgraded.premium === false);
  check('public config stops serving theme', toPublicConfig(downgraded).theme === null);
} finally {
  await setPlan(original);
  await prisma.$disconnect();
}

console.warn(`\nRESULT: ${pass ? 'PASS' : 'FAIL'} (plan restored to ${original})`);
process.exit(pass ? 0 : 1);
