import { mkdir, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const output = 'docs/review/machines';
const directory = 'content/assemblies';
const lessons = (await Promise.all((await readdir(directory)).filter((file) => file.endsWith('.json'))
  .map(async (file) => JSON.parse(await readFile(join(directory, file), 'utf8')))))
  .filter(({ section, exploded }) => section === 'machines' && exploded);
const viewport = { width: 390, height: 844 };
const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
  try {
    for (const lesson of lessons) {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1, hasTouch: true,
        isMobile: true, reducedMotion: 'reduce' });
      await page.goto(server.resolvedUrls.local[0] + '#' + lesson.id, { waitUntil: 'domcontentloaded' });
      const layout = page.locator('.exploded-layout');
      const tray = layout.locator('.exploded-tray');
      await tray.getByRole('button').first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      const panels = [];
      const capture = async (label) => {
        panels.push({ label, image: (await layout.screenshot()).toString('base64') });
      };
      await capture('Step 1 · Empty');
      const slots = lesson.slots.toSorted((a, b) => a.order - b.order);
      for (const [index, slot] of slots.entries()) {
        const part = lesson.parts.find(({ id }) => id === slot.accepts);
        await tray.getByRole('button', { name: part.label, exact: true }).tap();
        await layout.getByRole('button', { name: 'Step ' + slot.order + ' slot for ' + part.label }).tap();
        if (index + 1 === Math.floor(slots.length / 2)) await capture('Mid-build · ' + (index + 1) + ' of ' + slots.length);
      }
      const controls = layout.locator('.stroke-controls');
      await controls.waitFor();
      await capture('Completed');
      for (const button of await controls.getByRole('button').all()) {
        if (!await button.isVisible()) continue;
        await button.tap();
        await capture((await button.textContent()).trim());
      }
      await page.close();

      const sheet = await browser.newPage({ viewport: { width: 1202, height: 844 }, deviceScaleFactor: 1 });
      await sheet.setContent(`<!doctype html><meta charset="utf-8"><style>
        body { margin: 8px; background: #f7f3ea; color: #1f1e24; font: 16px system-ui; }
        main { display: grid; grid-template-columns: repeat(3, 390px); gap: 8px; }
        figure { margin: 0; border-top: 1px solid currentColor; text-align: center; }
        figcaption { padding: 8px; font-weight: 700; }
        img { display: block; max-width: 100%; margin-inline: auto; }
      </style><h1></h1><main></main>`);
      await sheet.evaluate(({ title, panels }) => {
        document.querySelector('h1').textContent = title + ' · 390px';
        const grid = document.querySelector('main');
        for (const { label, image } of panels) {
          const figure = document.createElement('figure');
          const caption = document.createElement('figcaption');
          caption.textContent = label;
          const picture = document.createElement('img');
          picture.alt = label;
          picture.src = 'data:image/png;base64,' + image;
          figure.append(caption, picture);
          grid.append(figure);
        }
      }, { title: lesson.title, panels });
      await sheet.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
      const path = join(output, lesson.id + '.png');
      await sheet.screenshot({ path, fullPage: true });
      await sheet.close();
      console.log(path + ' (' + panels.length + ' panels)');
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
