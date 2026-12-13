import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { partName } from './part-name.mjs';

const require = createRequire(import.meta.url);
const server = await createServer({ server: { host: '127.0.0.1', port: 0, watch: { ignored: ['**/docs/**'] } } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  for (const id of [
    'masala-chai', 'haldi-doodh', 'mango-lassi', 'nimbu-pani', 'south-indian-filter-coffee', 'git-workflow',
    'cardio-intervals', 'python-functions', 'security-layers',
    'indian-sign-language-what-to-know-first', 'indian-sign-language-try-a-lookup',
  ]) {
    await page.goto(url + '?accessibility=' + id + '#' + id);
    await page.getByRole('button', { name: /^Step \d+ slot for / }).first().waitFor();
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await page.evaluate(async () => (await window.axe.run({
      runOnly: ['label-content-name-mismatch'],
    })).violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })));
    assert.deepEqual(violations, [], id);
  }
  await page.goto(url + '#masala-chai');
  await page.getByRole('button', { name: partName('Water') }).waitFor();
  assert.match(await page.locator('[data-cook-part=water]').ariaSnapshot(), /Water .+/);
} finally {
  await browser.close();
  await server.close();
}
