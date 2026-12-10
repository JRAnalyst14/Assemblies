import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

import wild from '../content/assemblies/asl-fingerspelling-wild.json' with { type: 'json' };
import hands from '../content/handshapes/asl.json' with { type: 'json' };

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    await page.goto(new URL('/dev/handshapes', server.resolvedUrls.local[0]).href);
    await page.getByRole('heading', { name: 'ASL handshape review' }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await mkdir('docs/review', { recursive: true });
    await page.screenshot({ path: 'docs/review/handshapes-asl.png', fullPage: true });

    const closeups = await browser.newPage({
      viewport: { width: 1280, height: 680 }, deviceScaleFactor: 2, reducedMotion: 'reduce',
    });
    await closeups.goto(new URL('/dev/handshapes?letters=WILD', server.resolvedUrls.local[0]).href);
    await closeups.locator('.handshape-review-closeups article').last().waitFor();
    await closeups.evaluate(() => document.fonts.ready);
    await closeups.screenshot({ path: 'docs/review/handshapes-asl-wild-closeups.png', fullPage: true });

    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    await mobile.goto(server.resolvedUrls.local[0] + '#' + wild.id);
    const bench = mobile.locator('.stack-bench');
    await bench.getByText('Draft, not reviewed').first().waitFor();
    await mobile.evaluate(() => document.fonts.ready);
    const first = await mobile.screenshot({ fullPage: true });
    for (const { accepts, order } of wild.slots) {
      const part = wild.parts.find(({ id }) => id === accepts);
      const hand = hands.find(({ id }) => id === part.handshape);
      await bench.getByRole('button', { name: hand.description, exact: true }).tap();
      await mobile.getByRole('button', { name: 'Step ' + order + ' slot for ' + part.label }).tap();
    }
    await mobile.locator('#completion-finale').waitFor();
    const completed = await mobile.screenshot({ fullPage: true });
    await page.setViewportSize({ width: 780, height: 844 });
    const image = (label, bytes) => '<img width="390" alt="' + label + '" src="data:image/png;base64,' + bytes.toString('base64') + '">';
    await page.setContent('<body style="margin:0;display:flex;align-items:flex-start;background:#F7F3EA">' +
      image('Step 1', first) + image('Completed', completed) + '</body>');
    await page.screenshot({ path: 'docs/review/wild-390.png', fullPage: true });
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
