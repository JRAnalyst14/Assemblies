import { aboutReady } from '../src/ui/site-pages.ts';
import { partName } from './part-name.mjs';
import { access, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { preview } from 'vite';
import lighthouse from 'lighthouse';

const require = createRequire(import.meta.url);
const output = process.argv[2] ?? 'docs/design/audit';
const hasErrorPage = await access('dist/404.html').then(() => true, () => false);
const widths = [390, 768, 1280, 1536];
const sections = JSON.parse(await readFile('content/sections.json', 'utf8'));
const handshapes = Object.fromEntries(await Promise.all(['asl', 'isl'].map(async (language) =>
  [language, JSON.parse(await readFile('content/handshapes/' + language + '.json', 'utf8'))])));
const directory = 'content/assemblies';
const lessons = await Promise.all((await readdir(directory)).filter((file) => file.endsWith('.json'))
  .map(async (file) => JSON.parse(await readFile(join(directory, file), 'utf8'))));
const series = [...new Map(lessons.filter((lesson) => lesson.series)
  .map(({ series }) => [series.id, series])).values()];
const routes = [
  { id: '', title: 'Learn by assembling.' },
  { id: 'all', title: 'All assemblies' },
  ...sections.filter(({ id }) => lessons.some(({ section }) => section === id)),
  ...series,
  ...lessons.map((lesson) => ({ ...lesson, lesson: true })),
  ...['profile', 'faq', 'privacy', 'contribute'].map((id) => ({ id, title: id === 'faq' ? 'FAQ' : id[0].toUpperCase() + id.slice(1) })),
  ...(aboutReady ? [{ id: 'about', title: 'About' }] : []),
  { id: 'unknown-route-for-review', title: null },
];
const selectedRoutes = process.env.ASSEMBLIES_REVIEW_ROUTES?.split(',');
const selectedWidths = process.env.ASSEMBLIES_REVIEW_WIDTHS?.split(',').map(Number);
const captureRoutes = routes.filter(({ id }) => !selectedRoutes || selectedRoutes.includes(id));
const captureWidths = widths.filter((width) => !selectedWidths || selectedWidths.includes(width));
const partial = !!(selectedRoutes || selectedWidths);
const previous = partial ? JSON.parse(await readFile(join(output, 'metrics.json'), 'utf8')) : undefined;
const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: true } });
const url = server.resolvedUrls.local[0];
const debugPort = Number(process.env.ASSEMBLIES_AUDIT_PORT ?? 9223);
const browser = await chromium.launch({
  channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined,
  args: ['--remote-debugging-port=' + debugPort],
});
const records = (previous?.records ?? []).filter(({ id, width }) =>
  !captureWidths.includes(width) || !captureRoutes.some((route) => (route.title ? route.id || 'home' : '404') === id));

async function capture(page, folder, name, locator = page) {
  await locator.screenshot({ path: join(folder, name + '.jpg'), type: 'jpeg', quality: 77,
    ...(locator === page ? { fullPage: true } : {}), animations: 'disabled' });
  return name + '.jpg';
}

async function sweep(width) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 900 },
    isMobile: width === 390, hasTouch: width === 390, reducedMotion: 'reduce',
  });
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await page.addInitScript(() => {
      window.auditShift = 0;
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.auditShift += entry.value;
        }).observe({ type: 'layout-shift', buffered: true });
      }
    });
    for (const route of captureRoutes) {
      const id = route.title ? route.id || 'home' : '404';
      const directory = join(output, String(width), id);
      await mkdir(directory, { recursive: true });
      const row = { id, width, images: [], title: route.title };
      records.push(row);
      try {
        const destination = hasErrorPage && id === '404' ? '404.html' :
          hasErrorPage && route.id ? route.id + '/' : '?audit=' + id + (route.id ? '#' + route.id : '');
        await page.goto(url + destination);
        const heading = route.title ? page.getByRole('heading', { name: route.title, exact: true }).first() :
          page.locator('main h1:visible').first();
        await heading.waitFor({ timeout: 7000 });
        row.actualHeading = await heading.textContent();
        if (route.lesson) {
          await page.getByRole('button', { name: /^Step \d+ slot for / }).first().waitFor({ timeout: 7000 });
        }
        await page.evaluate(() => document.fonts.ready);
        row.layout = await page.evaluate(() => {
          const card = document.querySelector('.stage-card');
          const stage = card?.querySelector('.exploded-stage, .stack-layout, .diagram-surface, canvas');
          return { scrollWidth: document.documentElement.scrollWidth, stageCardWidth: card?.getBoundingClientRect().width,
            stageWidth: stage?.getBoundingClientRect().width };
        });
        if (width === 390 && row.layout.scrollWidth > width) throw new Error('Horizontal overflow at 390px');
        row.loading = await page.evaluate(() => {
          const resources = performance.getEntriesByType('resource');
          const sizes = (regex) => resources.filter(({ name }) => regex.test(new URL(name).pathname))
            .reduce((total, resource) => total + resource.encodedBodySize, 0);
          return { jsBytes: sizes(/\.js$/), cssBytes: sizes(/\.css$/), fontBytes: sizes(/\.woff2?$/),
            fonts: resources.filter(({ name }) => /\.woff2?$/.test(new URL(name).pathname))
              .map(({ name }) => new URL(name).pathname.split('/').pop()), observedLayoutShift: window.auditShift,
            externalRequests: resources.filter(({ name }) => /^https?:/.test(name) && new URL(name).origin !== location.origin)
              .map(({ name }) => name) };
        });
        row.images.push(await capture(page, directory, route.lesson ? 'empty' : 'page'));
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        row.axe = await page.evaluate(async () => (await window.axe.run()).violations
          .map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(({ target }) => target) })));
        await page.evaluate(() => document.activeElement?.blur());
        row.tabs = [];
        for (let index = 0; index < 6; index++) {
          await page.keyboard.press('Tab');
          row.tabs.push(await page.evaluate(() => document.activeElement.getAttribute('aria-label') ??
            document.activeElement.textContent.trim().replace(/\s+/g, ' ').slice(0, 90)));
        }
        if (!route.id) {
          row.images.push(await capture(page, directory, 'footer', page.locator('footer')));
          await page.getByRole('button', { name: 'Search', exact: true }).click();
          await page.getByRole('combobox').fill('python');
          await page.getByRole('option').first().waitFor();
          row.images.push(await capture(page, directory, 'search'));
          row.searchAxe = await page.evaluate(async () => (await window.axe.run()).violations.map(({ id }) => id));
          await page.keyboard.press('Escape');
        }
        if (route.lesson) {
          const order = route.slots.toSorted((a, b) => a.order - b.order);
          for (const [index, slot] of order.entries()) {
            const part = route.parts.find(({ id }) => id === slot.accepts);
            const partLabel = part.handshape ? handshapes[route.handshapeLanguage ?? 'asl']
              .find(({ id }) => id === part.handshape).description : part.label;
            await page.getByRole('button', { name: partName(partLabel) }).first()
              .evaluate((button) => button.click(), undefined, { timeout: 5000 });
            const label = 'Step ' + slot.order + ' slot for ' + part.label;
            const target = page.getByRole('button', { name: partName(slot.label ? label + ', ' + slot.label : label) });
            await (await target.count() ? target : page.getByRole('button', { name: partName(label) })).first()
              .evaluate((button) => button.click(), undefined, { timeout: 5000 });
            await page.waitForFunction((count) => document.querySelectorAll('[data-state="complete"]').length >= count,
              index + 1, { timeout: 5000 });
            if (index + 1 === Math.floor(order.length / 2)) {
              row.images.push(await capture(page, directory, 'mid-build'));
            }
          }
          await page.locator('#completion-panel').waitFor({ timeout: 5000 });
          row.images.push(await capture(page, directory, 'completed'));
        }
      } catch (error) {
        row.error = String(error);
        console.error(width, id, row.error);
      }
    }
    console.log(width + 'px captured ' + captureRoutes.length + ' routes');
  } finally {
    await page.close();
  }
}

try {
  await Promise.all(captureWidths.map(sweep));
  const scores = previous?.lighthouseMobile ?? {};
  for (const id of partial ? [] : ['', 'python-strings', 'isl-fingerspelling-note']) {
    try {
      const { lhr } = await lighthouse(url + (id ? hasErrorPage ? id + '/' : '#' + id : ''), {
        port: debugPort, logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      });
      scores[id || 'home'] = {
        ...Object.fromEntries(Object.entries(lhr.categories).map(([name, { score }]) => [name, Math.round(score * 100)])),
        cls: lhr.audits['cumulative-layout-shift'].numericValue,
      };
    } catch (error) {
      scores[id || 'home'] = { error: String(error) };
    }
  }
  await writeFile(join(output, 'metrics.json'), JSON.stringify({ records, lighthouseMobile: scores }, null, 2));
  await writeFile(join(output, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><title>Assemblies design review</title>' +
    '<h1>Assemblies design review</h1><p><a href="metrics.json">Accessibility, resource and Lighthouse metrics</a></p>' +
    widths.map((width) => '<h2>' + width + 'px</h2><ul>' + records.filter((row) => row.width === width).map((row) =>
      '<li>' + row.id + ' ' + row.images.map((name) => '<a href="' + width + '/' + row.id + '/' + name + '">' + name + '</a>').join(' ') +
      (row.error ? ' (incomplete)' : '') + '</li>').join('') + '</ul>').join('') + '</html>');
  if (records.some(({ error }) => error) || Object.values(scores).some(({ error }) => error)) process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
