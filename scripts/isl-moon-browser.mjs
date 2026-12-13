import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import lesson from '../content/assemblies/isl-fingerspelling-moon.json' with { type: 'json' };
import catalog from '../content/handshapes/isl.json' with { type: 'json' };
import asl from '../content/handshapes/asl.json' with { type: 'json' };
const hands = ['M', 'N', 'O'].map((id) => catalog.find((hand) => hand.id === id));

const output = process.argv.includes('--review') ? 'docs/review/isl-two-hand' : undefined;
const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
  try {
    const url = server.resolvedUrls.local[0];
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    const stage = page.locator('.handshape-stack');
    const tray = stage.locator('.stack-bench');
    const slots = stage.locator('.stack-slots');
    await page.goto(url + '?reveal=1#' + lesson.id);
    await tray.getByRole('button').last().waitFor();
    assert.deepEqual(await tray.locator('.handshape-letter').allTextContents(), ['M', 'O', 'O', 'N']);
    await page.goto(url + '#' + lesson.id);
    await tray.getByRole('button').last().waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await tray.locator('.handshape-letter').count(), 0);
    assert.equal(await tray.getByText('Draft, not reviewed', { exact: true }).count(), 4);
    const artwork = await tray.locator('svg').evaluateAll((nodes) => nodes.map((node) => node.innerHTML));
    assert.equal(new Set(artwork).size, 3);
    assert.equal(artwork[1], artwork[2]);
    assert.equal(await tray.locator('svg[data-handshape-hands="2"]').count(), 2);
    assert.ok(!artwork[0].includes(artwork[3]));
    assert.equal(await page.locator('iframe, object, embed, video').count(), 0);

    const aid = page.getByRole('complementary', { name: 'Learning aid' });
    const report = aid.getByRole('link', { name: 'Report a sign error' });
    assert.equal(new URL(await report.getAttribute('href')).searchParams.get('template'), 'sign-accuracy.yml');
    const rest = aid.getByRole('link', { name: /See the rest of the alphabet/ });
    assert.equal(await rest.getAttribute('href'), 'https://islrtc.nic.in/document-category/awareness-material/');
    const sources = page.getByRole('button', { name: 'Learning sources' });
    await sources.tap();
    const dialog = page.getByRole('dialog', { name: 'Learning sources' });
    assert.equal(await dialog.getByRole('link').count(), lesson.sources.length);
    assert.equal(await dialog.getByText('link only', { exact: false }).count(), lesson.sources.length);
    for (const link of [...await dialog.getByRole('link').all(), ...await aid.getByRole('link').all()]) {
      assert.equal(await link.getAttribute('target'), '_blank');
      assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
    }
    await dialog.getByRole('button', { name: 'Close' }).tap();

    const o = hands.find(({ id }) => id === 'O').description;
    const oTiles = tray.getByRole('button', { name: o, exact: true });
    // An interchangeable O still cannot skip the preceding slots.
    await oTiles.last().tap();
    await slots.getByRole('button', { name: 'Step 3 slot for O' }).tap();
    await page.locator('#reason').getByText('Match M next.', { exact: true }).waitFor();
    assert.equal(await oTiles.count(), 2);

    const frames = [];
    if (output) await mkdir(output, { recursive: true });
    for (const [index, slot] of [...lesson.slots, undefined].entries()) {
      const title = slot ? 'Step ' + (index + 1) : 'Completed';
      await aid.getByText(lesson.learningAidNote, { exact: true }).waitFor();
      const dimensions = await stage.evaluate((root) => ({
        horizontal: document.documentElement.scrollWidth,
        slots: [...root.querySelectorAll('.stack-slots button')].map((el) => el.getBoundingClientRect().height),
        drawings: [...root.querySelectorAll('button:not([hidden]) svg')].filter((el) => el.getClientRects().length)
          .map((el) => el.getBoundingClientRect().height),
        smallText: [...document.querySelectorAll('main *')].filter((el) =>
          !el.closest('.sr-only, svg, dialog') && el.getClientRects().length &&
          getComputedStyle(el).visibility === 'visible' && parseFloat(getComputedStyle(el).fontSize) < 12 &&
          [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim()))
          .map((el) => el.textContent.trim()),
      }));
      assert.equal(dimensions.horizontal, 390, title);
      assert.deepEqual(dimensions.smallText, [], title);
      assert.equal(dimensions.slots.length, 4, title);
      assert.ok(dimensions.slots.every((height) => height >= 44), title);
      assert.equal(dimensions.drawings.length, 4, title);
      assert.ok(dimensions.drawings.every((height) => height >= 140), title);
      if (output) {
        const file = title.toLowerCase().replace(' ', '-') + '.png';
        frames.push({ title, bytes: await page.screenshot({ path: output + '/' + file, fullPage: true }) });
      }
      if (!slot) break;
      const { handshape } = lesson.parts.find(({ id }) => id === slot.accepts);
      const { description } = hands.find(({ id }) => id === handshape);
      await tray.getByRole('button', { name: description, exact: true }).last().tap();
      const target = slots.getByRole('button', { name: `Step ${slot.order} slot for ${handshape}` });
      await target.tap();
      await target.locator('svg').waitFor();
      if (index === 1) assert.equal(await oTiles.count(), 1);
      if (index === 2) assert.equal(await oTiles.count(), 0);
    }
    await page.getByText(lesson.completionText, { exact: true }).waitFor();
    await page.locator('#completion-next').tap();
    await page.getByRole('heading', { name: 'Indian Sign Language: Try a Lookup', exact: true }).waitFor();

    if (output) {
      const sheet = await browser.newPage({ viewport: { width: 1170, height: 844 } });
      await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,390px);align-items:start;background:#F7F3EA;color:#1F1E24;font:16px system-ui">' +
        frames.map(({ title, bytes }) => '<section><h2 style="margin:12px">' + title + '</h2><img width="390" alt="' +
          title + '" src="data:image/png;base64,' + bytes.toString('base64') + '"></section>').join('') + '</body>');
      await sheet.screenshot({ path: output + '/lesson-contact-sheet.png', fullPage: true });
      await sheet.goto(url);
      const specimens = await sheet.evaluate(async (entries) => {
        const renderer = '/src/renderer/handshape.ts';
        const { handSvg } = await import(renderer);
        return entries.map((hand) => `<article><h2>${hand.id} · Draft</h2><p>${hand.description}</p><p>${hand.review}</p>` +
          [140, 280].map((size) => `<figure style="--size:${size}px">${handSvg(hand, { size })}` +
            `<figcaption>${size === 140 ? '140px' : '2× · 280px'}</figcaption></figure>`).join('') + '</article>');
      }, hands);
      await sheet.setViewportSize({ width: 990, height: 790 });
      await sheet.setContent(`<meta charset="utf-8"><style>
        body{margin:24px;background:#F7F3EA;color:#1F1E24;font:16px system-ui}
        main{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
        article{border:1px solid #776d62;border-radius:8px;padding:12px}
        article h2{margin:0} article p{min-height:4.5em}
        figure{margin:0 0 12px;text-align:center}
        svg{display:block;width:var(--size);height:var(--size);margin:auto}
      </style><h1>ISL Fingerspelling: MOON</h1><p>Draft drawings for review</p><main>${specimens.join('')}</main>`);
      await sheet.screenshot({ path: output + '/handshape-review.png', fullPage: true });
      await sheet.goto(url);
      const comparisons = await sheet.evaluate(async ({ entries, american }) => {
        const renderer = '/src/renderer/handshape.ts';
        const { handSvg } = await import(renderer);
        return entries.map((hand) => {
          const other = american.find(({ id }) => id === hand.id);
          return '<section><h2>' + hand.id + '</h2><div class="pair"><figure>' +
            handSvg(hand, { size: 140 }) + '<figcaption>ISL · Draft</figcaption></figure><figure>' +
            handSvg(other, { size: 140 }) + '<figcaption>ASL</figcaption></figure></div></section>';
        }).join('');
      }, { entries: hands, american: asl });
      await sheet.setViewportSize({ width: 1040, height: 440 });
      await sheet.setContent('<meta charset="utf-8"><style>body{margin:24px;background:#F7F3EA;color:#1F1E24;font:16px system-ui}' +
        'main{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}section{border:1px solid #776d62;padding:8px}' +
        '.pair{display:flex;justify-content:space-around}figure{margin:0;text-align:center}svg{width:140px;height:140px}' +
        '</style><h1>ISL and ASL handshape comparison</h1><main>' + comparisons + '</main>');
      await sheet.screenshot({ path: output + '/isl-asl-comparison.png', fullPage: true });
    }
    console.log('Draft MOON passed at 390 × 844, including repeat O, 140px artwork and review-only tray labels.');
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
