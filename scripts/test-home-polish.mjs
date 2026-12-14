import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { createServer, preview } from 'vite';
import lighthouse from 'lighthouse';

const dev = process.argv.includes('--dev');
const review = process.argv.includes('--review');
const output = 'docs/design/home-polish';
const require = createRequire(import.meta.url);
const ids = await Promise.all((await readdir('content/assemblies')).filter((file) => file.endsWith('.json'))
  .map(async (file) => JSON.parse(await readFile('content/assemblies/' + file, 'utf8')).id));
const server = dev ? await createServer({ server: { host: '127.0.0.1', port: 0 } }) :
  await preview({ preview: { host: '127.0.0.1', port: 0 } });
if (dev) await server.listen();
const root = server.resolvedUrls.local[0];
const debugPort = Number(process.env.ASSEMBLIES_HOME_AUDIT_PORT ?? 9234);
const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined,
  args: review ? ['--remote-debugging-port=' + debugPort] : [] });
const measurements = {};
try {
  if (review) await mkdir(output, { recursive: true });
  if (!dev) {
    const sitemap = await fetch(root + 'sitemap.xml').then((response) => response.text());
    assert.match(sitemap, /\/all\/<\/loc>/);
    assert.match(sitemap, /\/fitness\/<\/loc>/);
    assert.doesNotMatch(sitemap, /\/move\/<\/loc>/);
    for (const id of ['all', 'fitness']) {
      const html = await fetch(root + id + '/').then((response) => response.text());
      assert.match(html, new RegExp('<link rel="canonical" href="[^\"]+/' + id + '/"'));
      const image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
      assert.match(new URL(image).pathname, new RegExp('/assets/og-' + id + '-[a-f0-9]{12}\\.png$'));
      assert.equal((await fetch(root + 'assets/' + new URL(image).pathname.split('/').at(-1))).status, 200);
    }
  }
  for (const width of [390, 768, 1280, 1536]) {
    for (const { route, title, name } of [
      { route: '', title: 'Learn by assembling.', name: 'home' },
      { route: 'all/', title: 'All assemblies', name: 'all' },
      { route: 'fitness/', title: 'Fitness', name: 'fitness' },
    ]) {
      if (name !== 'home' && width !== 390 && width !== 1280) continue;
      const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, reducedMotion: 'reduce' });
      const requests = [];
      page.on('request', (request) => requests.push(new URL(request.url()).pathname));
      await page.goto(root + route, { waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: title, exact: true }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.equal(await page.getByRole('heading', { name: 'Move', exact: true }).count(), 0);
      if (name === 'home') {
        assert.equal(await page.getByText('Start with Masala Chai', { exact: true }).count(), 0);
        assert.equal(await page.locator('#home-assembly-links').count(), 0);
        assert.deepEqual(await page.locator('.home-process li').allTextContents(),
          ['Pick an assembly', 'Place the parts', 'Watch it work']);
        assert.equal(await page.locator('#section-cards img.card-poster').count(), 6);
      }
      if (name === 'all') {
        const cards = page.locator('.catalogue-grid a');
        const represented = (await cards.evaluateAll((items) => items.flatMap((item) => item.dataset.lessons.split(' ')))).sort();
        assert.deepEqual(represented, [...ids].sort());
        assert.equal(await cards.count(), 25);
        assert.equal(await page.locator('.catalogue-grid img').count(), 25);
        assert.equal(await page.locator('nav[aria-label=Breadcrumb] [aria-current=page]').textContent(), 'All assemblies');
        assert.equal(await page.locator('.catalogue-jumps a').count(), 6);
      }
      if (name !== 'fitness') {
        assert.equal(requests.some((path) => /\/content\/assemblies\/|\/src\/renderer\/(?:scene|stack|exploded)\.|\/assets\/(?:lesson-|scene-|python-strings-|masala-chai-)[^/]*\.js$/.test(path)), false);
        const targets = page.locator('#home a:visible, #all-assemblies a:visible');
        assert.ok(await targets.evaluateAll((items) => items.every((item) => item.getBoundingClientRect().height >= 44)));
      }
      if (review && width === 390) {
        measurements[name] = await page.evaluate(() => performance.getEntriesByType('resource')
          .filter(({ name }) => new URL(name).pathname.endsWith('.js'))
          .reduce((sum, entry) => sum + entry.encodedBodySize, 0));
      }
      if (review) {
        await page.locator('main img').evaluateAll(async (images) => {
          for (const image of images) {
            image.scrollIntoView();
            await new Promise(requestAnimationFrame);
            if (image.hasAttribute('src')) await image.decode();
          }
          window.scrollTo(0, 0);
        });
        await page.screenshot({ path: output + '/' + name + '-' + width + '.png', fullPage: true });
      }
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const violations = await page.evaluate(async () => (await window.axe.run()).violations.map(({ id }) => id));
      assert.deepEqual(violations, [], name + ' at ' + width);
      if (name === 'all') {
        await page.locator('.catalogue-jumps').getByRole('link', { name: 'Fitness', exact: true }).click();
        await page.waitForURL('**/#all/fitness');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'catalogue-fitness');
      }
      await page.close();
    }
  }
  const aliases = await browser.newPage();
  await aliases.addInitScript(() => localStorage.setItem('assemblies.completed', JSON.stringify(['push-pull-legs', 'python-variables-and-types'])));
  for (const route of ['#move', 'move/', 'move/?from=bookmark#move']) {
    await aliases.goto(root + route, { waitUntil: 'domcontentloaded' });
    await aliases.getByRole('heading', { name: 'Fitness', exact: true }).waitFor();
    await aliases.waitForURL(/#fitness$/);
    await aliases.getByRole('link', { name: /Push, Pull, Legs.*Completed/ }).waitFor();
  }
  await aliases.goto(root + '#push-pull-legs', { waitUntil: 'domcontentloaded' });
  await aliases.locator('nav[aria-label=Breadcrumb]').getByRole('link', { name: 'Fitness', exact: true }).waitFor();
  await aliases.goto(root);
  await aliases.getByRole('link', { name: /Continue: Conditionals/ }).waitFor();
  await aliases.close();
  console.log((dev ? 'Dev server' : 'Built site') + ' passed poster, Fitness alias, progress, tap-target and axe checks.');
  if (review) {
    const scores = {};
    for (const [key, route] of [['home', ''], ['all', 'all/']]) {
      const runs = [];
      for (let index = 0; index < 3; index++) {
        const { lhr } = await lighthouse(root + route, { port: debugPort, logLevel: 'error',
          onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] });
        runs.push(Object.fromEntries(Object.entries(lhr.categories)
          .map(([name, category]) => [name, Math.round(category.score * 100)])));
      }
      scores[key] = { runs, median: Object.fromEntries(Object.keys(runs[0]).map((category) =>
        [category, runs.map((run) => run[category]).sort((a, b) => a - b)[1]])) };
    }
    const metrics = { encodedJavaScriptBytesAt390: measurements, lighthouseMobile: scores };
    await writeFile(output + '/metrics.json', JSON.stringify(metrics, null, 2) + '\n');
    console.log(metrics);
  }
} finally {
  await browser.close();
  if (dev) await server.close();
  else await new Promise((resolve) => server.httpServer.close(resolve));
}
