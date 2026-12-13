import assert from 'node:assert/strict';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const output = 'docs/review/machines';
const directory = 'content/assemblies';
const requestedLesson = process.argv[2];
const lessons = (await Promise.all((await readdir(directory)).filter((file) => file.endsWith('.json'))
  .map(async (file) => JSON.parse(await readFile(join(directory, file), 'utf8')))))
  .filter(({ id, section, exploded }) => section === 'machines' && exploded && (!requestedLesson || id === requestedLesson));
if (requestedLesson) assert.ok(lessons.length, 'Unknown Machines lesson: ' + requestedLesson);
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
      const targets = await layout.locator('.exploded-target').evaluateAll((buttons) =>
        buttons.map((button) => button.getBoundingClientRect().toJSON()));
      assert.equal(targets.length, lesson.slots.length);
      for (const [index, target] of targets.entries()) {
        assert.ok(target.height >= 44, lesson.title + ' has a short target');
        for (const other of targets.slice(index + 1)) {
          assert.ok(other.left >= target.right || target.left >= other.right ||
            other.top >= target.bottom || target.top >= other.bottom, lesson.title + ' has overlapping targets');
        }
      }
      const panels = [];
      const capture = async (label, completion) => {
        if (lesson.id === 'hydraulic-disc-brake') {
          for (const cue of await layout.locator('.brake-speed, .brake-heat').all()) {
            assert.equal(await cue.isVisible(), false, label + ' shows a removed brake cue');
          }
        }
        panels.push({ label, image: (await layout.screenshot()).toString('base64'),
          completion: completion && (await completion.screenshot()).toString('base64') });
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
      const completion = page.locator('#completion-panel');
      await completion.waitFor();
      const sentence = completion.locator('#completion-finale');
      await sentence.waitFor();
      assert.equal(await sentence.textContent(), lesson.completionText);
      assert.doesNotMatch(await sentence.textContent(), /simplified model|not a maintenance/i);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
      await capture('Completed', completion);
      for (const button of await controls.getByRole('button').all()) {
        if (!await button.isVisible()) continue;
        await button.tap();
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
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
        for (const { label, image, completion } of panels) {
          const figure = document.createElement('figure');
          const caption = document.createElement('figcaption');
          caption.textContent = label;
          const picture = document.createElement('img');
          picture.alt = label;
          picture.src = 'data:image/png;base64,' + image;
          figure.append(caption, picture);
          if (completion) {
            const panel = document.createElement('img');
            panel.alt = 'Assembly complete and Key idea';
            panel.src = 'data:image/png;base64,' + completion;
            figure.append(panel);
          }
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
