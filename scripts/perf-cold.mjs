import { chromium } from 'playwright';
import { preview } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.ASSEMBLIES_BASE_PATH ?? '/Assemblies/';
const remote = process.env.PERF_URL;
const server = remote ? undefined : await preview({ base, preview: { host: '127.0.0.1', port: 4178, strictPort: true } });
const root = new URL(remote ?? server.resolvedUrls.local[0]);
const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL });
const pages = {
  home: '', all: '#all', cook: '#masala-chai',
  systems: '#web-page-loads', machines: '#dc-electric-motor', code: '#python-strings',
  communication: '#isl-fingerspelling-note', fitness: '#push-pull-legs', hashCook: '#south-indian-filter-coffee',
};
const report = {};
const output = process.env.PERF_OUTPUT ?? 'test-results/perf';
await mkdir(output, { recursive: true });
try {
  for (const [name, path] of Object.entries(pages)) {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
    try {
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      const requests = new Map();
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
        window.perf = { cls: 0, lcp: 0, fcp: 0, inp: null };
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
                window.perf.cls = Math.max(window.perf.cls, session);
              }
              if (type === 'event' && entry.interactionId) window.perf.inp = Math.max(window.perf.inp ?? 0, entry.duration);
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
      const imageUrls = await page.evaluate(() => [...document.images]
        .filter((image) => image.getClientRects().length && getComputedStyle(image).visibility !== 'hidden')
        .map((image) => image.currentSrc || image.src));
      const data = [...requests.values()];
      const timing = await page.evaluate(() => ({ ...window.perf, title: document.title }));
      if (!['home', 'all'].includes(name)) {
        const part = page.getByRole('button', { name: /^Select / }).first();
        const slot = page.getByRole('button', { name: /^Step 1 slot/ }).first();
        if (await part.count() && await slot.count()) {
          await part.click();
          await slot.click();
          await page.waitForTimeout(150);
          timing.inp = await page.evaluate(() => window.perf.inp);
        }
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
      report[name] = result;
      if (['home', 'cook', 'systems', 'machines'].includes(name)) {
        const start = data[0].start;
        const escape = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        await writeFile(output + '/' + name + '-waterfall.html', '<!doctype html><meta charset="utf-8"><title>' + name +
          '</title><h1>' + name + ' cold load</h1><p>Milliseconds from navigation</p>' +
          data.map((item) => '<p><b>' + Math.round((item.start - start) * 1000) + '–' +
            Math.round(((item.end ?? item.start) - start) * 1000) + '</b> ' + escape(item.url) + ' (' + item.bytes + ' B)</p>').join(''));
      }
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

