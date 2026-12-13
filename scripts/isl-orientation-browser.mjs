import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import lesson from '../content/assemblies/indian-sign-language-what-to-know-first.json' with { type: 'json' };

const output = process.argv.includes('--review') ? 'docs/review/isl' : undefined;
const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    });
    const url = server.resolvedUrls.local[0];
    await page.goto(url + '#communication');
    await page.getByRole('heading', { name: 'Communication', exact: true }).waitFor();
    assert.deepEqual(await page.locator('#gallery-grid a').evaluateAll((links) => links.map((link) => link.hash)),
      ['#how-sign-languages-work', '#asl-fingerspelling-flow', '#' + lesson.id]);
    assert.equal(await page.locator(`#gallery-grid a[href="#${lesson.id}"] .gallery-category`).textContent(),
      `${lesson.level} - ${lesson.minutes} min`);
    await page.getByRole('button', { name: 'Search', exact: true }).tap();
    await page.getByRole('combobox').fill(lesson.title);
    await page.getByRole('option', { name: new RegExp(lesson.title) }).waitFor();
    await page.keyboard.press('Escape');
    await page.goto(url + '#' + lesson.series.id);
    await page.getByRole('heading', { name: lesson.series.title, exact: true }).waitFor();
    assert.deepEqual(await page.locator('#roadmap-lessons a').evaluateAll((links) => links.map((link) => link.hash)),
      ['#' + lesson.id]);
    await page.evaluate(() => localStorage.setItem('assemblies.completed',
      JSON.stringify(['how-sign-languages-work', 'asl-fingerspelling-flow'])));
    await page.goto(url);
    await page.reload();
    await page.getByRole('link', { name: new RegExp('Continue: ' + lesson.title) }).tap();
    await page.getByRole('heading', { name: lesson.title, exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const stage = page.locator('.stage-card');
    const bench = page.getByRole('group', { name: 'ISL map parts on the bench' });
    const slots = page.getByRole('group', { name: 'ISL learning map' });
    const aid = page.getByRole('complementary', { name: 'Learning aid' });
    await aid.getByText(lesson.learningAidNote, { exact: true }).waitFor();
    const issue = new URL(await aid.getByRole('link', { name: 'Report an error' }).getAttribute('href'));
    assert.equal(issue.origin + issue.pathname, 'https://github.com/JRAnalyst14/Assemblies/issues/new');
    assert.equal(issue.searchParams.get('template'), 'sign-accuracy.yml');
    assert.equal(issue.searchParams.get('lesson'), lesson.title);
    assert.equal(await aid.getByRole('link').count(), lesson.learningAid.length + 1);
    await page.context().route(issue.href, (route) => route.fulfill({ body: 'Issue form navigation verified' }));
    const [reportTab] = await Promise.all([
      page.waitForEvent('popup'), aid.getByRole('link', { name: 'Report an error' }).tap(),
    ]);
    await reportTab.waitForURL(issue.href);
    await reportTab.close();
    assert.deepEqual(await page.locator('a[href^="https:"]').evaluateAll((links) =>
      links.filter((link) => !link.relList.contains('noopener') || !link.relList.contains('noreferrer'))
        .map((link) => link.href)), []);
    assert.equal(await page.locator('iframe, object, embed, video').count(), 0);

    for (const { label, sources } of lesson.parts) {
      const button = page.getByRole('button', { name: 'Sources for ' + label, exact: true });
      await button.tap();
      const dialog = page.getByRole('dialog', { name: 'Sources for ' + label });
      assert.equal(await dialog.getByRole('link').count(), sources.length);
      for (const link of await dialog.getByRole('link').all()) {
        assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
        assert.match(await link.locator('..').textContent(), /link only/);
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await page.waitForFunction((name) => document.activeElement?.getAttribute('aria-label') === name,
        'Sources for ' + label);
    }

    const frames = [];
    if (output) await mkdir(output, { recursive: true });
    for (let index = 0; index <= lesson.parts.length; index++) {
      const done = index === lesson.parts.length;
      const frame = done ? 'Completed' : 'Step ' + (index + 1);
      await aid.getByText(lesson.learningAidNote, { exact: true }).waitFor();
      for (const { info } of lesson.parts) {
        assert.equal(await stage.getByText(info, { exact: true }).count(), 0);
        assert.equal(await page.getByText(info, { exact: true }).count(), 1);
      }
      const layout = await stage.evaluate((card) => {
        const visible = (selector) => [...card.querySelectorAll(selector)]
          .filter((element) => element.getClientRects().length);
        const bodyText = [...document.querySelectorAll('main *')].filter((element) =>
          !element.closest('.sr-only, svg, dialog') && element.getClientRects().length &&
          getComputedStyle(element).visibility === 'visible' && [...element.childNodes].some((node) =>
            node.nodeType === Node.TEXT_NODE && node.textContent.trim()));
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          slotHeights: visible('.stack-slots button').map((slot) => slot.getBoundingClientRect().height),
          smallText: bodyText.filter((element) => parseFloat(getComputedStyle(element).fontSize) < 12)
            .map((element) => element.textContent.trim()),
          names: visible('.session-part-name').map((element) => parseFloat(getComputedStyle(element).fontSize)),
        };
      });
      assert.ok(!layout.overflow, frame + ': horizontal overflow');
      assert.equal(layout.slotHeights.length, lesson.slots.length);
      assert.ok(layout.slotHeights.every((height) => height >= 44), frame + ': slot height');
      assert.deepEqual(layout.smallText, [], frame + ': body text below 12px');
      assert.ok(layout.names.every((size) => size >= 14), frame + ': tile name size');
      if (output) {
        const filename = frame.toLowerCase().replace(' ', '-') + '.png';
        frames.push({ frame, bytes: await page.screenshot({ path: output + '/' + filename, fullPage: true }) });
      }
      if (done) break;
      if (index === 0) {
        const second = lesson.parts[1].label;
        await bench.getByRole('button', { name: second, exact: true }).tap();
        await slots.getByRole('button', { name: 'Step 2 slot for ' + second }).tap();
        await page.locator('#reason').getByText(lesson.slots[0].whyHere, { exact: true }).waitFor();
      }
      const { label } = lesson.parts[index];
      await bench.getByRole('button', { name: label, exact: true }).tap();
      const slot = slots.getByRole('button', { name: 'Step ' + (index + 1) + ' slot for ' + label });
      await slot.tap();
      await slot.getByText(label, { exact: true }).waitFor();
      if (index === lesson.parts.length - 1) {
        await page.getByText(lesson.completionText, { exact: true }).waitFor();
      }
    }
    if (output) {
      const bytes = await page.locator('#completion-panel').screenshot({ path: output + '/completion-panel.png' });
      frames.push({ frame: 'Completion panel', bytes });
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
