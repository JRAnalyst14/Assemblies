import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import lesson from '../content/assemblies/isl-fingerspelling-note.json' with { type: 'json' };
import catalog from '../content/handshapes/isl.json' with { type: 'json' };
const hands = ['N', 'O', 'T', 'E'].map((id) => catalog.find((hand) => hand.id === id));

const output = process.argv.includes('--review') ? 'docs/review/isl-note' : undefined;
const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
  try {
    const url = server.resolvedUrls.local[0];
    for (const width of [390, 768, 1280, 1536]) {
      const capture = output && (width === 390 || width === 1280);
      const folder = capture ? output + '/' + width : undefined;
      const page = await browser.newPage({
        viewport: { width, height: 844 }, hasTouch: true, isMobile: width === 390, reducedMotion: 'reduce',
      });
      const stage = page.locator('.handshape-stack');
      const tray = stage.locator('.stack-bench');
      const slots = stage.locator('.stack-slots');
      await page.goto(url + '?reveal=1#' + lesson.id);
      await tray.getByRole('button').last().waitFor();
      assert.deepEqual(await tray.locator('.handshape-letter').allTextContents(), ['N', 'O', 'T', 'E']);
      await page.goto(url + '#' + lesson.id);
      await tray.getByRole('button').last().waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await tray.locator('.handshape-letter').count(), 0);
      assert.equal(await tray.getByText('Draft, not reviewed', { exact: true }).count(), 0);
      const reviewNote = stage.locator('.handshape-review-notes');
      assert.equal(await reviewNote.textContent(),
        'Checked against the ISLRTC chart. Not reviewed by a Deaf signer. Report a sign error');
      const artwork = await tray.locator('svg').evaluateAll((nodes) => nodes.map((node) => node.innerHTML));
      assert.equal(new Set(artwork).size, 4);
      assert.equal(await tray.locator('svg[data-handshape-hands="2"]').count(), 3);
      assert.equal(await page.locator('iframe, object, embed, video').count(), 0);
      for (const panel of [tray, slots]) {
        const bounds = await panel.getByRole('button').evaluateAll((buttons) =>
          buttons.map((button) => button.getBoundingClientRect().toJSON()));
        const rows = new Set(bounds.map(({ top }) => Math.round(top)));
        assert.equal(rows.size, width === 390 ? 2 : 1);
        assert.ok(bounds.every(({ width }) => Math.abs(width - bounds[0].width) <= 1));
        const area = await panel.boundingBox();
        const first = bounds[0];
        const last = width === 390 ? bounds[1] : bounds.at(-1);
        assert.ok(first.left - area.x <= 20 && area.x + area.width - last.right <= 20);
      }

      const aid = page.getByRole('complementary', { name: 'Learning aid' });
      assert.ok(await aid.getByText(lesson.learningAidNote, { exact: true }).isVisible());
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

      const tTile = tray.getByRole('button', { name: hands[2].description, exact: true });
      await tTile.tap();
      await slots.getByRole('button', { name: 'Step 3 slot for T' }).tap();
      await page.locator('#reason').getByText('Match N next.', { exact: true }).waitFor();

      const frames = [];
      if (folder) await mkdir(folder, { recursive: true });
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
        assert.equal(dimensions.horizontal, width, title);
        assert.deepEqual(dimensions.smallText, [], title);
        assert.equal(dimensions.slots.length, 4, title);
        assert.ok(dimensions.slots.every((height) => height >= 44), title);
        assert.equal(dimensions.drawings.length, 4, title);
        assert.ok(dimensions.drawings.every((height) => height >= 140), title);
        if (folder) {
          const file = title.toLowerCase().replace(' ', '-') + '.png';
          frames.push({ title, bytes: await page.screenshot({ path: folder + '/' + file, fullPage: true }) });
        }
        if (!slot) break;
        const { handshape } = lesson.parts.find(({ id }) => id === slot.accepts);
        const { description } = hands.find(({ id }) => id === handshape);
        await tray.getByRole('button', { name: description, exact: true }).last().tap();
        const target = slots.getByRole('button', { name: `Step ${slot.order} slot for ${handshape}` });
        await target.tap();
        await target.locator('svg').waitFor();
        assert.equal(await tray.getByRole('button', { name: description, exact: true }).count(), 0);
      }
      await page.getByText(lesson.completionText, { exact: true }).waitFor();
      await page.locator('#completion-next').tap();
      await page.getByRole('heading', { name: 'Indian Sign Language: Try a Lookup', exact: true }).waitFor();

      if (folder) {
        const sheet = await browser.newPage({ viewport: { width: width * (width === 390 ? 3 : 2), height: 844 } });
        await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(' + (width === 390 ? 3 : 2) + ', ' + width + 'px);align-items:start;background:#F7F3EA;color:#1F1E24;font:16px system-ui">' +
          frames.map(({ title, bytes }) => '<section><h2 style="margin:12px">' + title + '</h2><img width="' + width + '" alt="' +
            title + '" src="data:image/png;base64,' + bytes.toString('base64') + '"></section>').join('') + '</body>');
        await sheet.screenshot({ path: folder + '/lesson-contact-sheet.png', fullPage: true });
        if (width === 390) {
        await sheet.goto(url);
        const specimens = await sheet.evaluate(async (entries) => {
          const renderer = '/src/renderer/handshape.ts';
          const { handSvg } = await import(renderer);
          return entries.map((hand) => `<article><h2>${hand.id} · ${hand.status === 'approved' ? 'Approved' : 'Draft'}</h2><p>${hand.description}</p><p>${hand.review}</p>` +
            [140, 280].map((size) => `<figure style="--size:${size}px">${handSvg(hand, { size })}` +
              `<figcaption>${size === 140 ? '140px' : '2× · 280px'}</figcaption></figure>`).join('') + '</article>');
        }, [hands[3]]);
        await sheet.setViewportSize({ width: 470, height: 800 });
        await sheet.setContent(`<meta charset="utf-8"><style>
          body{margin:24px;background:#F7F3EA;color:#1F1E24;font:16px system-ui}
          main{display:grid;grid-template-columns:1fr;gap:12px}
          article{border:1px solid #776d62;border-radius:8px;padding:12px}
          article h2{margin:0} article p{min-height:4.5em}
          figure{margin:0 0 12px;text-align:center}
          svg{display:block;width:var(--size);height:var(--size);margin:auto}
        </style><h1>ISL Fingerspelling: NOTE</h1><main>${specimens.join('')}</main>`);
        await sheet.screenshot({ path: output + '/e-review.png', fullPage: true });

        }
        await sheet.close();
      }
      await page.close();
      console.log('NOTE passed at ' + width + 'px.');
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
