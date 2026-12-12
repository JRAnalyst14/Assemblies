import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import lesson from '../content/assemblies/indian-sign-language-what-to-know-first.json' with { type: 'json' };

const output = process.argv.includes('--review') ? 'docs/review/isl-orientation' : undefined;
const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    });
    await page.goto(server.resolvedUrls.local[0] + '#' + lesson.id);
    await page.getByRole('heading', { name: lesson.title, exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const stage = page.locator('.stage-card');
    const bench = page.getByRole('group', { name: 'ISL map parts on the bench' });
    const slots = page.getByRole('group', { name: 'ISL learning map' });
    const aid = page.getByRole('complementary', { name: 'Learning aid' });
    await aid.getByText(lesson.learningAidNote, { exact: true }).waitFor();
    const issue = new URL(await aid.getByRole('link', { name: 'Report an error' }).getAttribute('href'));
    assert.equal(issue.searchParams.get('template'), 'sign-accuracy.yml');
    assert.equal(await aid.getByRole('link').count(), lesson.learningAid.length + 1);

    for (const { label, sources } of lesson.parts) {
      const button = page.getByRole('button', { name: 'Sources for ' + label, exact: true });
      await button.tap();
      const dialog = page.getByRole('dialog', { name: 'Sources for ' + label });
      assert.equal(await dialog.getByRole('link').count(), sources.length);
      for (const link of await dialog.getByRole('link').all()) {
        assert.ok((await link.getAttribute('rel')).split(' ').includes('noopener'));
        assert.match(await link.locator('..').textContent(), /link only/);
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await page.waitForFunction((name) => document.activeElement?.getAttribute('aria-label') === name,
        'Sources for ' + label);
    }

    const second = lesson.parts[1].label;
    await bench.getByRole('button', { name: second, exact: true }).tap();
    await slots.getByRole('button', { name: 'Step 2 slot for ' + second }).tap();
    await page.getByText(lesson.slots[0].whyHere, { exact: true }).waitFor();

    const frames = [];
    if (output) await mkdir(output, { recursive: true });
    for (let index = 0; index <= lesson.parts.length; index++) {
      const done = index === lesson.parts.length;
      const frame = done ? 'Completed' : 'Step ' + (index + 1);
      const layout = await stage.evaluate((card) => {
        const visible = (selector) => [...card.querySelectorAll(selector)]
          .filter((element) => element.getClientRects().length);
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          slotHeights: visible('.stack-slots button').map((slot) => slot.getBoundingClientRect().height),
          text: visible('button, .method-badge, .sign-recipe-explanation').map((element) =>
            parseFloat(getComputedStyle(element).fontSize)),
          names: visible('.session-part-name').map((element) => parseFloat(getComputedStyle(element).fontSize)),
        };
      });
      assert.ok(!layout.overflow, frame + ': horizontal overflow');
      assert.equal(layout.slotHeights.length, lesson.slots.length);
      assert.ok(layout.slotHeights.every((height) => height >= 44), frame + ': slot height');
      assert.ok(layout.text.every((size) => size >= 12), frame + ': tile text size');
      assert.ok(layout.names.every((size) => size >= 14), frame + ': tile name size');
      if (output) {
        const filename = frame.toLowerCase().replace(' ', '-') + '.png';
        frames.push({ frame, bytes: await page.screenshot({ path: output + '/' + filename, fullPage: true }) });
      }
      if (done) break;
      const { label, info } = lesson.parts[index];
      await bench.getByRole('button', { name: label, exact: true }).tap();
      const slot = slots.getByRole('button', { name: 'Step ' + (index + 1) + ' slot for ' + label });
      await slot.tap();
      await slot.getByText(info, { exact: true }).waitFor();
      if (index === lesson.parts.length - 1) {
        await page.getByText(lesson.completionText, { exact: true }).waitFor();
      }
    }
    if (output) {
      const sheet = await browser.newPage({ viewport: { width: 1170, height: 844 } });
      await sheet.setContent('<body style="margin:0;background:#F7F3EA;color:#1F1E24;display:grid;grid-template-columns:repeat(3,390px);font:16px sans-serif;align-items:start">' +
        frames.map(({ frame, bytes }) => '<section><h2 style="margin:12px">' + frame +
          '</h2><img width="390" alt="' + frame + '" src="data:image/png;base64,' +
          bytes.toString('base64') + '"></section>').join('') + '</body>');
      await sheet.screenshot({ path: output + '/contact-sheet.png', fullPage: true });
    }
    console.log('ISL orientation passed at 390 × 844.');
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
