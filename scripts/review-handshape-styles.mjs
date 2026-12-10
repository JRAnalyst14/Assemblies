import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import flow from '../content/assemblies/asl-fingerspelling-flow.json' with { type: 'json' };

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1370, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(new URL('/dev/handshape-styles', base).href);
    await page.getByRole('heading', { name: 'ASL handshape style comparison' }).waitFor();
    assert.equal(await page.locator('article').count(), 14);
    assert.deepEqual(await page.locator('article').first().locator('svg').evaluateAll((drawings) =>
      drawings.map((drawing) => drawing.getBoundingClientRect().height)), [120, 110, 120, 110]);
    await page.evaluate(() => document.fonts.ready);
    await mkdir('docs/review', { recursive: true });
    await page.screenshot({ path: 'docs/review/handshape-styles.png', fullPage: true });

    await page.locator('#confusable-pairs').screenshot({ path: 'docs/review/handshape-confusable-pairs.png' });
    await page.locator('#d-candidates').screenshot({ path: 'docs/review/handshape-d-candidates.png' });

    await page.setViewportSize({ width: 390, height: 844 });
    for (const query of ['', '?reveal=1']) {
      await page.goto(base + query + '#' + flow.id);
      const tray = page.locator('.stack-bench');
      await tray.getByRole('button').last().waitFor();
      assert.deepEqual(await tray.locator('.handshape-letter').allTextContents(),
        query ? flow.parts.map(({ label }) => label) : []);
      if (!query) assert.deepEqual(await tray.getByRole('button').allTextContents(),
        Array(flow.parts.length).fill('Draft, not reviewed'));
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
