import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ base: process.env.ASSEMBLIES_BASE_PATH ?? '/Assemblies/',
  preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL });
const root = server.resolvedUrls.local[0];
try {
  for (const width of [390, 1280]) {
    for (const saved of [false, true]) {
      const context = await browser.newContext({ viewport: { width, height: 844 } });
      try {
        await context.addInitScript((saved) => {
          if (saved) localStorage.setItem('assemblies.completed', JSON.stringify(['python-variables-and-types']));
          window.testCLS = 0;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.testCLS += entry.value;
          }).observe({ type: 'layout-shift', buffered: true });
        }, saved);
        const page = await context.newPage();
        let release;
        const gate = new Promise((resolve) => { release = resolve; });
        await page.route(/\/assets\/index-[^/]+\.js$/, async (route) => {
          await gate;
          await route.continue();
        });
        await page.goto(root, { waitUntil: 'commit' });
        const hero = page.getByRole('heading', { name: 'Learn by assembling.' });
        const strip = page.locator('#continue-strip');
        const sections = page.locator('[aria-labelledby="sections-title"]');
        await hero.waitFor();
        await sections.waitFor();
        async function checkOrder() {
          assert.equal(await strip.isVisible(), saved);
          assert.equal(await strip.evaluate((element) => element.previousElementSibling.classList.contains('home-process') &&
            element.nextElementSibling.getAttribute('aria-labelledby') === 'sections-title'), true);
          if (saved) assert.match(await strip.textContent(), /Continue:.*Conditionals/);
          else assert.equal(await strip.evaluate((element) => element.getBoundingClientRect().height), 0);
        }
        try {
          await checkOrder();
        } finally {
          release();
        }
        await page.locator('main[data-route="home"]').waitFor();
        await page.waitForLoadState('networkidle');
        await checkOrder();
        assert.ok(await page.evaluate(() => window.testCLS <= .02), 'home CLS exceeded .02 at ' + width + ', saved=' + saved);
      } finally {
        await context.close();
      }
    }
  }
  for (const path of ['#south-indian-filter-coffee', 'south-indian-filter-coffee/']) {
    const page = await browser.newPage();
    const requests = [];
    try {
      page.on('request', (request) => requests.push(request.url()));
      await page.route(/\/assets\/index-[^/]+\.js$/, (route) => route.abort());
      await page.goto(root + path);
      await page.getByRole('heading', { name: 'South Indian Filter Coffee' }).waitFor();
      await page.getByText('Loading assembly…').waitFor();
      assert.equal(await page.locator('#stage-placeholder img').evaluate((image) => image.naturalWidth > 0), true);
      assert.equal(requests.some((url) => /\/assets\/section-.*\.webp$/.test(url)), false);
      assert.equal(requests.filter((url) => /\/assets\/(lesson|south-indian-filter-coffee)-.*\.js$/.test(url)).length, 0);
    } finally {
      await page.close();
    }
  }
  for (const path of ['#masala-chai', '#isl-fingerspelling-note', '#python-strings',
    '#dc-electric-motor', '#south-indian-filter-coffee', 'south-indian-filter-coffee/']) {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    try {
      await page.route(/\/assets\/index-[^/]+\.js$/, async (route) => {
        await gate;
        await route.continue();
      });
      await page.goto(root + path, { waitUntil: 'commit' });
      const stage = page.locator('.stage-card');
      await page.getByText('Loading assembly…').waitFor();
      const first = await stage.boundingBox();
      release();
      await page.locator('#assembly-page:not([data-loading]) #progress').getByText(/^Step 1 of/).waitFor();
      const ready = await stage.boundingBox();
      for (const dimension of ['width', 'height']) {
        assert.ok(Math.abs(first[dimension] - ready[dimension]) <= 4,
          path + ' ' + dimension + ' changed from ' + first[dimension] + ' to ' + ready[dimension]);
      }
    } finally {
      release();
      await page.close();
    }
  }
  const offlineJS = await browser.newPage({ javaScriptEnabled: false });
  try {
    await offlineJS.goto(root);
    await offlineJS.getByRole('heading', { name: 'Learn by assembling.' }).waitFor();
    await offlineJS.goto(root + 'south-indian-filter-coffee/');
    await offlineJS.getByRole('heading', { name: 'South Indian Filter Coffee' }).waitFor();
  } finally {
    await offlineJS.close();
  }
  console.log('First-paint shell and Continue checks passed');
} finally {
  await browser.close();
  await server.close();
}
