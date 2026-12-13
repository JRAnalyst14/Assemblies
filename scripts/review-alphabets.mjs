import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import asl from '../content/handshapes/asl.json' with { type: 'json' };
import isl from '../content/handshapes/isl.json' with { type: 'json' };

const output = 'docs/review/alphabet-handout';
const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1480, height: 900 }, reducedMotion: 'reduce' });
    const address = new URL('/dev/alphabets', server.resolvedUrls.local[0]);
    const intersection = asl.filter(({ id }) => isl.some((hand) => hand.id === id));
    const specifications = [
      ['asl', asl, 26, asl.length],
      ['isl', isl, 26, isl.length],
      ['comparison', [...intersection, ...intersection], 2 * intersection.length, 2 * intersection.length],
    ];
    await mkdir(output, { recursive: true });
    await page.goto(address.href);
    await page.locator('#alphabet-comparison').waitFor();
    assert.equal(await page.locator('.alphabet-sheet').count(), 3);
    for (const [sheet, entries, tiles, drawings] of specifications) {
      address.searchParams.set('sheet', sheet);
      await page.goto(address.href);
      await page.locator('#alphabet-' + sheet).waitFor();
      await page.evaluate(() => document.fonts.ready);
      const cards = page.locator('.alphabet-tile');
      assert.equal(await cards.count(), tiles);
      if (sheet !== 'comparison') {
        assert.deepEqual(await cards.evaluateAll((nodes) => nodes.map((node) => node.dataset.letter)),
          [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
      }
      const art = cards.locator('svg');
      assert.equal(await art.count(), drawings);
      assert.ok(await art.evaluateAll((nodes) => nodes.every((node) => node.getBoundingClientRect().height === 140)));
      assert.equal(await page.locator('.alphabet-missing svg').count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1480);
      await page.screenshot({ path: output + '/' + sheet + '.png', fullPage: true });
      await page.pdf({ path: output + '/' + sheet + '.pdf', preferCSSPageSize: true, printBackground: true });
      if (sheet !== 'comparison') {
        const unsourced = entries.filter(({ sources }) => !sources?.length).map(({ id }) => id);
        console.log(sheet.toUpperCase() + ' entries without sources: ' + (unsourced.join(', ') || 'none'));
      }
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
