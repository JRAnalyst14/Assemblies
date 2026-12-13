import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { partName } from './part-name.mjs';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
try {
  for (const width of [390, 768, 1280, 1536]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    const resources = [];
    page.on('request', (request) => resources.push(new URL(request.url()).pathname));
    await page.goto(url);
    const browse = page.getByRole('link', { name: 'Browse all assemblies', exact: true });
    assert.equal(await page.locator('#hero-starter').count(), 0);
    await browse.waitFor();
    assert.ok((await browse.boundingBox()).height >= 44);
    assert.ok((await browse.boundingBox()).y < 844);
    assert.ok(await page.locator('.page-header a, .page-header button, #home a, footer a').evaluateAll((targets) =>
      targets.filter((target) => target.getClientRects().length).every((target) => target.getBoundingClientRect().height >= 44)));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal(resources.some((path) => /\/assets\/(?:lesson-|masala-chai-|scene-)/.test(path)), false);
    assert.equal(await page.locator('#section-cards a[href="#create"]').count(), 0);
    assert.equal(await page.locator('#continue-strip').isVisible(), false);
    if (width !== 390) {
      await page.close();
      continue;
    }

    async function tabTo(locator) {
      for (let attempt = 0; attempt < 100; attempt++) {
        if (await locator.evaluate((element) => element === document.activeElement)) return;
        await page.keyboard.press('Tab');
      }
      assert.fail('Could not reach ' + locator.toString() + ' with Tab.');
    }

    await tabTo(page.getByRole('link', { name: 'Skip to main content' }));
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'main-content');
    await page.keyboard.press('/');
    const search = page.getByRole('combobox');
    await search.waitFor();
    assert.equal(await search.evaluate((element) => element === document.activeElement), true);
    await page.keyboard.type('masala');
    await page.getByRole('option', { name: /Masala Chai/ }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'open-search');

    await tabTo(browse);
    await page.keyboard.press('Enter');
    const lesson = page.locator('#all-assemblies').getByRole('link', { name: /^Masala Chai/ });
    await lesson.waitFor();
    await tabTo(lesson);
    await page.keyboard.press('Enter');
    const heading = page.getByRole('heading', { name: 'Masala Chai', exact: true });
    await heading.waitFor();
    await page.waitForFunction(() => document.activeElement?.id === 'title' &&
      getComputedStyle(document.activeElement).outlineStyle !== 'none');
    for (const [index, part] of ['Water', 'Spices', 'Tea leaves', 'Milk'].entries()) {
      const tile = page.locator('.cook-tray').getByRole('button', { name: partName(part) });
      await tile.waitFor();
      await tabTo(tile);
      await page.keyboard.press('Enter');
      const slot = page.getByRole('button', { name: partName('Step ' + (index + 1) + ' slot for ' + part) });
      await tabTo(slot);
      await page.keyboard.press('Enter');
      await page.waitForFunction((order) => document.querySelectorAll('[data-state="complete"]').length === order, index + 1);
    }
    await page.getByRole('heading', { name: 'Assembly complete', exact: true }).waitFor();
    assert.ok(resources.some((path) => /\/assets\/masala-chai-/.test(path)));
    assert.equal(resources.some((path) => /\/assets\/(?:python-strings-|isl-fingerspelling-note-)/.test(path)), false);
    console.log('Keyboard completed Masala Chai, including skip, search focus return, and route focus ring.');
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
