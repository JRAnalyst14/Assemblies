import { aboutReady } from '../src/ui/site-pages.ts';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const base = process.env.ASSEMBLIES_BASE_PATH ?? '/Assemblies/';
const check = process.argv.includes('--check');
const live = process.argv.includes('--live');
const remote = process.env.PERF_URL ?? (live ? 'https://jranalyst14.github.io/Assemblies/' : undefined);
const server = remote ? undefined : await preview({ base, preview: { host: '127.0.0.1', port: 0 } });
const root = new URL(remote ?? server.resolvedUrls.local[0]);
const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL });
const pages = {
  home: '', all: '#all', profile: 'profile/', faq: 'faq/', privacy: 'privacy/', contribute: 'contribute/', missing: '404.html', cook: '#masala-chai',
  systems: '#web-page-loads', machines: '#dc-electric-motor', code: '#python-strings',
  communication: '#isl-fingerspelling-note', fitness: '#push-pull-legs', hashCook: '#south-indian-filter-coffee',
};
if (aboutReady) pages.about = 'about/';
const report = {};
const failures = [];
pages.canonicalCook = 'south-indian-filter-coffee/';
const selected = process.env.PERF_PAGE;
if (selected && !Object.hasOwn(pages, selected)) throw new Error('Unknown PERF_PAGE: ' + selected);
const output = process.env.PERF_OUTPUT ?? 'test-results/perf';
await mkdir(output, { recursive: true });
try {
  for (const [name, path] of Object.entries(pages)) {
    if (selected && name !== selected) continue;
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, serviceWorkers: 'block', hasTouch: true });
    try {
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      const requests = new Map();
      const trace = [];
      const tracing = process.env.PERF_TRACE === '1';
      if (tracing) {
        cdp.on('Tracing.dataCollected', ({ value }) => trace.push(...value));
        await cdp.send('Tracing.start', { categories: 'devtools.timeline,blink.user_timing,loading' });
      }
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750, connectionType: 'cellular4g',
      });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      cdp.on('Network.requestWillBeSent', ({ requestId, request, initiator, timestamp, redirectResponse }) => {
        if (!request.url.startsWith('http')) return;
        if (redirectResponse && requests.has(requestId)) {
          const redirect = requests.get(requestId);
          requests.set(requestId + ':' + timestamp, { ...redirect, bytes: redirectResponse.encodedDataLength, end: timestamp });
        }
        requests.set(requestId, { url: request.url, start: timestamp, parent: initiator.url ?? initiator.stack?.callFrames[0]?.url, bytes: 0 });
      });
      cdp.on('Network.responseReceived', ({ requestId, type, response }) => {
        const item = requests.get(requestId);
        if (item) Object.assign(item, { type, status: response.status });
      });
      cdp.on('Network.loadingFinished', ({ requestId, encodedDataLength, timestamp }) => {
        const item = requests.get(requestId);
        if (item) Object.assign(item, { bytes: encodedDataLength, end: timestamp });
      });
      await page.addInitScript(() => {
        window.perf = { cls: 0, lcp: 0, fcp: 0, inp: null, images: [], interactions: [], shifts: [], geometry: [] };
        document.addEventListener('load', ({ target }) => {
          if (target instanceof HTMLImageElement && target.getClientRects().length &&
              getComputedStyle(target).visibility !== 'hidden') window.perf.images.push(target.currentSrc);
        }, true);
        const selector = (node) => node?.id ? '#' + node.id :
          node instanceof Element && node.classList.length ? node.localName + '.' + node.classList[0] : node?.nodeName;
        document.addEventListener('DOMContentLoaded', () => {
          const stage = document.querySelector('.stage-card');
          new ResizeObserver(([entry]) => {
            if (entry.contentRect.width) window.perf.geometry.push({
              at: performance.now(), width: stage.offsetWidth, height: stage.offsetHeight,
              top: stage.getBoundingClientRect().top, loading: stage.closest('[data-loading]') !== null,
            });
          }).observe(stage);
        });
        let session = 0;
        let start = 0;
        let last = 0;
        for (const type of ['layout-shift', 'largest-contentful-paint', 'paint', 'event']) {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (type === 'layout-shift' && !entry.hadRecentInput) {
                if (entry.startTime - last > 1000 || entry.startTime - start > 5000) {
                  session = 0;
                  start = entry.startTime;
                }
                last = entry.startTime;
                session += entry.value;
                window.perf.shifts.push({ at: entry.startTime, value: entry.value, sources: entry.sources.map(({ node, previousRect, currentRect }) =>
                  ({ selector: selector(node), from: previousRect.toJSON(), to: currentRect.toJSON() })) });
                window.perf.cls = Math.max(window.perf.cls, session);
              }
              if (type === 'event' && entry.interactionId && window.placement &&
                  entry.startTime >= window.placement.start && window.placement.target.contains(entry.target)) {
                window.perf.inp = Math.max(window.perf.inp ?? 0, entry.duration);
                window.perf.interactions.push({ name: entry.name, duration: entry.duration,
                  delay: entry.processingStart - entry.startTime, handler: entry.processingEnd - entry.processingStart });
              }
              if (type === 'largest-contentful-paint') window.perf.lcp = entry.startTime;
              if (entry.name === 'first-contentful-paint') window.perf.fcp = entry.startTime;
            }
          }).observe({ type, buffered: true, ...(type === 'event' ? { durationThreshold: 16 } : {}) });
        }
      });
      const response = await page.goto(new URL(path, root).href, { waitUntil: 'networkidle' });
      if (!response?.ok()) throw new Error('HTTP ' + response?.status());
      const main = page.locator('main');
      await main.getByRole('heading', { level: 1 }).waitFor();
      await page.waitForLoadState('networkidle');
      const lessonId = path.replace(/^#|\/$/g, '');
      const lesson = !['home', 'all', 'profile', 'faq', 'privacy', 'contribute', 'missing', 'about'].includes(name);
      if (lesson) await page.locator('#assembly-page:not([data-loading]) #progress').getByText(/^Step 1 of/).waitFor();
      await page.waitForLoadState('networkidle');
      const imageUrls = await page.evaluate(() => [...window.perf.images, ...[...document.images]
        .filter((image) => image.getClientRects().length && getComputedStyle(image).visibility !== 'hidden')
        .map((image) => image.currentSrc || image.src)]);
      if (tracing) {
        const complete = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve));
        await cdp.send('Tracing.end');
        await complete;
        await writeFile(output + '/' + name + '-trace.json', JSON.stringify({ traceEvents: trace }));
      }
      const data = [...requests.values()].map((item) => ({ ...item }));
      const timing = await page.evaluate(() => {
        const { images, ...metrics } = window.perf;
        return { ...metrics, title: document.title, ready: performance.now() };
      });
      if (lesson) {
        const model = JSON.parse(await readFile('content/assemblies/' + lessonId + '.json', 'utf8'));
        const firstSlot = model.slots.find(({ order }) => order === 1);
        const partIndex = model.parts.findIndex(({ id }) => id === firstSlot.accepts);
        const label = model.parts[partIndex].label;
        const parts = page.locator('#scene button[aria-pressed]');
        const part = parts.nth(partIndex);
        const slot = page.getByRole('button', { name: 'Step 1 slot for ' + label, exact: false }).first();
        const activate = async (target) => {
          if (await target.evaluate((element) => getComputedStyle(element).pointerEvents === 'none')) {
            await target.press('Enter');
          } else await target.tap();
        };
        await activate(part);
        await slot.scrollIntoViewIfNeeded();
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await slot.evaluate((target) => { window.placement = { target, start: performance.now() }; });
        await activate(slot);
        await page.waitForTimeout(250);
        await page.waitForFunction(() => Number(document.querySelector('#tutorial-progress').getAttribute('aria-valuenow')) > 0);
        Object.assign(timing, await page.evaluate(() => ({
          inp: window.perf.inp ?? 16, inpBelowObserverThreshold: window.perf.inp === null, interactions: window.perf.interactions,
        })));
      }
      const chain = (item, previous = new Set()) => {
        if (previous.has(item)) return [];
        const parent = data.find(({ url, start }) => url === item.parent && start <= item.start);
        return parent ? [...chain(parent, new Set([...previous, item])), item.url] : [item.url];
      };
      const bytes = Object.fromEntries(['Script', 'Stylesheet', 'Font', 'Image', 'Other'].map((type) => [type, 0]));
      for (const item of data) bytes[Object.hasOwn(bytes, item.type) ? item.type : 'Other'] += item.bytes;
      const result = {
        ...timing, requests: data.length, bytes,
        unusedImages: data.filter(({ type, url }) => type === 'Image' && !imageUrls.includes(url)).map(({ url }) => url),
        largest: [...data].sort((a, b) => b.bytes - a.bytes).slice(0, 15),
        longestChain: data.map((item) => chain(item)).sort((a, b) => b.length - a.length)[0],
      };
      const total = Object.values(bytes).reduce((sum, count) => sum + count, 0);
      const limits = lesson ? { bytes: 450_000, fcp: 1300, lcp: 3500, cls: .05, requests: 30, inp: 200 } :
        { bytes: 250_000, fcp: 1000, lcp: 2500, cls: .05 };
      if (check) {
        for (const [metric, limit] of Object.entries(limits)) {
          const value = metric === 'bytes' ? total : result[metric];
          if (value == null || value > limit || ((metric === 'lcp' || metric === 'fcp') && !value)) {
            failures.push(name + ': ' + metric + ' ' + value + ' exceeds or is missing for budget ' + limit);
          }
        }
        if (result.unusedImages.length) failures.push(name + ': images not displayed: ' + result.unusedImages.join(', '));
      }
      if (check && data.some(({ url }) => new URL(url).origin !== root.origin)) {
        failures.push(name + ': requested a third-party resource');
      }
      report[name] = result;
      if (['home', 'communication', 'cook', 'systems', 'machines'].includes(name)) {
        const start = data[0].start;
        const duration = Math.max(1, ...(data.map((item) => (item.end ?? item.start) - start)));
        const escape = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        const rows = data.map((item) => {
          const from = item.start - start;
          const to = (item.end ?? item.start) - start;
          return '<tr><td>' + escape(item.url) + '</td><td>' + item.bytes + '</td><td>' +
            Math.round(from * 1000) + '–' + Math.round(to * 1000) + '</td><td><span style="margin-left:' +
            (from / duration * 100).toFixed(2) + '%;width:' + ((to - from) / duration * 100).toFixed(2) + '%"></span></td></tr>';
        });
        await writeFile(output + '/' + name + '-waterfall.html', '<!doctype html><html lang="en"><meta charset="utf-8"><title>' +
          name + ' cold load</title><style>body{font:14px system-ui;margin:2rem;background:#f7f3ea;color:#1f1e24}' +
          'table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:.4rem;border-bottom:1px solid #827a74}' +
          'td:first-child{overflow-wrap:anywhere}td:last-child{width:30%;background:#eee8db}' +
          'span{display:block;min-width:2px;height:8px;background:#403586}</style><h1>' + name +
          ' cold load</h1><table><thead><tr><th>Request</th><th>Bytes</th><th>Time (ms)</th><th>Waterfall</th></tr></thead>' +
          '<tbody>' + rows.join('') + '</tbody></table></html>');

      }
      if (check && lesson && ['stack', 'exploded', 'handshape'].includes(
        JSON.parse(await readFile('content/assemblies/' + lessonId + '.json', 'utf8')).layout) &&
        data.some(({ url }) => /\/assets\/scene-.*\.js$/.test(url))) failures.push(name + ': requested Pixi on a DOM-only lesson');
      console.log(name, result.title, result.requests, Object.values(bytes).reduce((a, b) => a + b, 0), result.fcp, result.lcp, result.cls, result.inp);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server?.close();
  await writeFile(output + '/results.json', JSON.stringify(report, null, 2));
}


if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}

