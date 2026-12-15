import { aboutReady } from '../src/ui/site-pages.ts';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const review = process.argv.includes('--review');
const output = 'docs/design/site-pages';
const server = await preview({ base: process.env.ASSEMBLIES_BASE_PATH ?? '/Assemblies/', preview: { host: '127.0.0.1', port: 0 } });
const root = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL });
const pages = [['profile/', 'Profile'], ['faq/', 'FAQ'], ['privacy/', 'Privacy'], ['contribute/', 'Contribute'], ['404.html', 'Page not found']];
if (aboutReady) pages.push(['about/', 'About']);
try {
  if (review) await mkdir(output, { recursive: true });
  const sitemap = await (await fetch(root + 'sitemap.xml')).text();
  assert.doesNotMatch(sitemap, /\/profile\/<\/loc>/);
  assert.equal(sitemap.includes('/about/</loc>'), aboutReady);
  for (const slug of ['faq', 'privacy', 'contribute']) assert.ok(sitemap.includes('/' + slug + '/</loc>'));
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    const thirdParty = [];
    page.on('request', (request) => {
      if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== new URL(root).origin) thirdParty.push(request.url());
    });
    for (const [path, heading] of pages) {
      await page.goto(root + path);
      await page.getByRole('heading', { name: heading, exact: true }).waitFor();
      assert.equal(await page.locator('footer').getByRole('link', { name: 'About', exact: true }).count(), Number(aboutReady));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.equal(await page.locator('canvas').count(), 0);
      if (path === 'profile/') {
        await page.getByLabel('Display name (optional)').waitFor();
        assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex');
      }
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      assert.deepEqual(await page.evaluate(async () => (await window.axe.run()).violations.map(({ id }) => id)), [], path);
      if (review) await page.screenshot({ path: output + '/' + path.replace(/[/.]+$/g, '') + '-' + width + '.png', fullPage: true });
    }
    await page.getByRole('searchbox', { name: 'Search assemblies' }).fill('masala');
    await page.getByRole('search', { name: 'Find a lesson' }).getByRole('button', { name: 'Search' }).click();
    await page.getByRole('option', { name: /Masala Chai/ }).waitFor();
    await page.keyboard.press('Escape');
    await page.goto(root + '#missing-route');
    await page.getByRole('heading', { name: 'Page not found' }).waitFor();
    await page.goto(root + 'profile/');
    const name = page.getByLabel('Display name (optional)');
    await name.focus();
    await page.keyboard.type('Learner');
    await page.getByRole('radio', { name: 'Moon' }).press('Space');
    const [download] = await Promise.all([
      page.waitForEvent('download'), page.getByRole('button', { name: 'Export progress' }).press('Enter'),
    ]);
    const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.deepEqual([exported.version, exported.name, exported.avatar], [1, 'Learner', 'Moon']);
    const file = page.getByLabel('Import progress');
    for (const [contents, message] of [['{', 'This file is not valid JSON.'], ['a'.repeat(65537), 'Choose a progress file smaller than 64 KB.']]) {
      await file.setInputFiles({ name: 'progress.json', mimeType: 'application/json', buffer: Buffer.from(contents) });
      await page.getByText(message, { exact: true }).waitFor();
    }
    await file.setInputFiles({ name: 'progress.json', mimeType: 'application/json', buffer: Buffer.from('{"version":0,"completed":["masala-chai"]}') });
    await page.getByRole('dialog', { name: 'Replace profile and progress?' }).waitFor();
    await page.getByRole('button', { name: 'Confirm' }).press('Enter');
    await page.getByText('Progress imported.').waitFor();
    await page.getByRole('button', { name: 'Reset', exact: true }).press('Enter');
    await page.getByRole('dialog', { name: 'Reset profile and progress?' }).waitFor();
    await page.getByRole('button', { name: 'Confirm' }).press('Enter');
    await page.getByText('Profile and progress reset.').waitFor();
    assert.deepEqual(thirdParty, []);
    await page.close();
  }
  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  for (const [path, heading] of pages) {
    await staticPage.goto(root + path);
    await staticPage.getByRole('heading', { name: heading, exact: true }).waitFor();
  }
  console.log('Site pages passed at 390px and 1280px');
} finally {
  await browser.close();
  await server.close();
}
