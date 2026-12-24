// Run against the Vite dev server: node scripts/check-ui.mjs http://127.0.0.1:5173
// The styleguide is development-only. This audit reports candidates for manual review.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.argv[2];
if (!base) throw new Error('Pass the running dev server base URL as the first argument');
const out = 'test-results/ui';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const issues = [];
const ratios = {};
const add = (group, state, detail) => issues.push({ group, state, detail });
const click = (p, name) => p.getByRole('button', { name }).first().click({ timeout: 5000 });
const home = async p => p.goto(`${base}/#/`);
const search = async p => { await home(p); await click(p, /найти маршрут/i); };
const preview = async p => { await search(p); await click(p, /выбрать место/i); await click(p, /посмотреть маршрут/i); };
const navigation = async p => { await preview(p); await click(p, /начать демонавигацию/i); };
const states = [
  ['E01-home', home],
  ['E02-search', search],
  ['E02-empty', async p => { await search(p); await p.getByRole('searchbox').first().fill('несуществующее место 987654'); }],
  ['E03-choice', async p => { await search(p); await click(p, /выбрать место/i); }],
  ['E03-neutral', p => p.goto(`${base}/#/place/mfc`)],
  ['E03-no-route', p => p.goto(`${base}/#/place/hospital`)],
  ['E04-preview', preview],
  ['E05-instructions', navigation],
  ['E06-map', async p => { await navigation(p); await click(p, /^карта$/i); }],
  ['E07-report', async p => { await navigation(p); await click(p, /сообщить о барьере/i); }],
  ['E08-completion', async p => { await navigation(p); for (let i = 0; i < 20 && await p.getByRole('button', { name: /следующий шаг/i }).isEnabled(); i++) await click(p, /следующий шаг/i); await click(p, /^завершить$/i); }],
  ['E09-favorites', p => p.goto(`${base}/#/favorites`)],
  ['E10-settings', p => p.goto(`${base}/#/settings`)],
  ['E11-survey', p => p.goto(`${base}/#/survey`)],
  ['E12-survey-active', async p => { await p.goto(`${base}/#/survey`); await click(p, /начать.*обследован/i); }],
  ['E13-survey-result', async p => { await p.goto(`${base}/#/survey`); await click(p, /начать.*обследован/i); await click(p, /отметить объект/i); await click(p, /далее|результат/i); }],
  ['styleguide', p => p.goto(`${base}/#/styleguide`)],
];
const matrix = [
  ...[320, 390, 430].map(width => ({ width, theme: 'dark', screenshot: true })),
  ...[375, 480, 1280].map(width => ({ width, theme: 'dark' })),
  { width: 320, theme: 'dark', large: true, screenshot: true },
  { width: 390, theme: 'light', screenshot: true },
  { width: 390, theme: 'contrast', screenshot: true },
];
try {
  for (const config of matrix) {
    const context = await browser.newContext({ viewport: { width: config.width, height: 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    await page.goto(`${base}/#/settings`);
    await page.getByLabel(/тема/i).selectOption(config.theme);
    for (const [name, setup] of states) {
      const id = `${name}-${config.width}-${config.theme}${config.large ? '-200pct' : ''}`;
      try {
        // Recreate the app between states while retaining the chosen theme in storage.
        await page.goto('about:blank');
        await setup(page);
        if (config.large) await page.addStyleTag({ content: 'html { font-size: 225% !important; }' });
        await page.evaluate(async () => { await document.fonts.ready; await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); window.scrollTo(0, 0); });
        if (config.screenshot) await page.screenshot({ path: `${out}/${id}.png`, fullPage: true });
        const layout = await page.evaluate(() => {
          const label = e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().replace(/\s+/g, '.') : ''} ${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 70)}`;
          const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
          const controls = [...document.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')].filter(visible);
          const targetRect = e => { const labels = e.matches('input[type=radio],input[type=checkbox]') ? [...(e.labels || [])].filter(visible) : []; const rects = [e, ...labels].map(el => el.getBoundingClientRect()); return rects.find(r => r.width >= 48 && r.height >= 48) || rects.reduce((best, r) => r.width * r.height > best.width * best.height ? r : best); };
          const small = controls.filter(e => { const r = targetRect(e); return r.width < 48 || r.height < 48; }).map(e => { const r = targetRect(e); return `${label(e)} (${Math.round(r.width)}×${Math.round(r.height)})`; });
          const clipped = controls.filter(e => { let a = e.parentElement; const r = e.getBoundingClientRect(); while (a && a !== document.body) { const s = getComputedStyle(a), b = a.getBoundingClientRect(); if ((/(hidden|clip)/.test(s.overflowX) && (r.left < b.left - 1 || r.right > b.right + 1)) || (/(hidden|clip)/.test(s.overflowY) && (r.top < b.top - 1 || r.bottom > b.bottom + 1))) return true; a = a.parentElement; } if (e.matches('input, textarea')) return false; return e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2; }).map(label);
          const overflowing = [...document.querySelectorAll('body *')].filter(e => { if (!visible(e)) return false; const r = e.getBoundingClientRect(); return r.left < -1 || r.right > document.documentElement.clientWidth + 1; }).slice(0, 12).map(label);
          return { horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, overflowing, small, clipped };
        });
        for (const [kind, details] of Object.entries(layout)) if (kind === 'horizontal' ? details : details.length) add(kind, id, details);
        // Tab through the actual focus order; detect overlap by fixed bottom navigation.
        await page.evaluate(() => document.activeElement?.blur());
        const tabLimit = await page.locator('button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])').count() + 2;
        for (let i = 0; i < tabLimit; i++) {
          await page.keyboard.press('Tab');
          const focus = await page.evaluate(() => {
            const e = document.activeElement; if (!e || e === document.body) return null;
            const r = e.getBoundingClientRect();
            const nav = [...document.querySelectorAll('nav')].find(n => getComputedStyle(n).position === 'fixed');
            if (!nav || nav.contains(e)) return null;
            const n = nav.getBoundingClientRect();
            if (r.right > n.left && r.left < n.right && r.bottom > n.top && r.top < n.bottom) return (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 80);
            return null;
          });
          if (focus) add('focus-obscured', id, focus);
        }
        if (config.width === 390 && ['E01-home', 'E04-preview', 'E05-instructions', 'E07-report', 'E10-settings', 'E13-survey-result', 'styleguide'].includes(name)) {
          const result = await new AxeBuilder({ page }).analyze();
          for (const violation of result.violations) add('axe', id, { rule: violation.id, impact: violation.impact, targets: violation.nodes.map(n => n.target) });
        }
        if (name === 'E10-settings' && config.width === 390) {
          ratios[config.theme] = await page.evaluate(() => {
            const cs = getComputedStyle(document.documentElement);
            const color = token => { const e = document.createElement('span'); e.style.color = `var(${token})`; document.body.append(e); const v = getComputedStyle(e).color; e.remove(); return v.match(/[\d.]+/g)?.slice(0, 3).map(Number); };
            const lum = rgb => rgb.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], 0);
            return Object.fromEntries([['--text','--bg'],['--text','--surface'],['--muted','--bg'],['--muted','--surface'],['--on-primary','--primary'],['--focus','--bg'],['--focus','--surface'],['--border','--surface']].map(([a,b]) => { const x = color(a), y = color(b); if (!x || !y) return [`${a}/${b}`, 'unresolved']; const l = [lum(x), lum(y)].sort((x,y) => y-x); return [`${a}/${b}`, { colors: [cs.getPropertyValue(a).trim(), cs.getPropertyValue(b).trim()], ratio: +((l[0]+.05)/(l[1]+.05)).toFixed(2) }]; }));
          });
        }
      } catch (error) { add('setup-or-audit-error', id, String(error.message).slice(0, 500)); }
    }
    await context.close();
  }
} finally { await browser.close(); }
await writeFile(`${out}/report.json`, JSON.stringify({ issues, ratios }, null, 2));
for (const group of [...new Set(issues.map(x => x.group))]) {
  const entries = issues.filter(x => x.group === group);
  console.log(`\n${group}: ${entries.length}`);
  for (const entry of entries) console.log(`  ${entry.state}: ${JSON.stringify(entry.detail)}`);
}
console.log('\nToken contrast ratios:', JSON.stringify(ratios, null, 2));
console.log(`\nFull report and screenshots: ${out}/`);
if (issues.some(x => x.group === 'setup-or-audit-error')) process.exitCode = 1;
