import assert from 'node:assert/strict';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const content = 'content/assemblies';
const output = 'test-results/review-sweep';
const widths = [390, 768, 1280, 1536];
const islId = 'indian-sign-language-what-to-know-first';
const lessons = (await Promise.all((await readdir(content)).filter((name) => name.endsWith('.json'))
  .map(async (name) => JSON.parse(await readFile(join(content, name), 'utf8')))))
  .filter((lesson) => lesson.section === 'machines' || lesson.id === islId);
assert.equal(lessons.filter(({ section }) => section === 'machines').length, 5);
assert.ok(lessons.some(({ id }) => id === islId));

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
  try {
    for (const width of widths) {
      const touch = width === 390;
      const page = await browser.newPage({
        viewport: { width, height: touch ? 844 : 900 }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce',
      });
      for (const lesson of lessons) {
        const machine = lesson.section === 'machines';
        const folder = join(output, String(width), lesson.id);
        await mkdir(folder, { recursive: true });
        await page.goto(server.resolvedUrls.local[0] + '#' + lesson.id);
        await page.getByRole('heading', { name: lesson.title, exact: true }).waitFor();
        await page.evaluate(() => document.fonts.ready);
        const tray = page.locator(machine ? '.exploded-tray' : '.stack-bench');
        const stage = page.locator(machine ? '.exploded-stage' : '.stack-slots');
        const notice = page.getByText(lesson.learningAidNote ?? '', { exact: true });
        if (!machine) {
          await notice.waitFor();
          assert.equal(await page.locator('.handshape-svg, iframe, embed, object, video').count(), 0);
        }
        await tray.getByRole('button').first().waitFor();
        assert.ok(await stage.getByRole('button').evaluateAll((targets) =>
          targets.every((target) => target.getBoundingClientRect().height >= 44)), lesson.title + ' targets');
        const checkOverflow = async () => assert.equal(await page.evaluate(() =>
          document.documentElement.scrollWidth), width, lesson.title + ' horizontal overflow');
        const checkMachineLayout = async (assembled) => {
          const drawing = await stage.boundingBox();
          const card = await page.locator('.stage-card').boundingBox();
          const details = await page.locator(assembled ? '.stroke-controls' : '.exploded-tray').boundingBox();
          assert.ok(drawing && card && details);
          const center = ({ x, width }) => x + width / 2;
          assert.ok(Math.abs(center(drawing) - center(card)) <= 1, lesson.title + ' drawing center');
          assert.ok(Math.abs(center(details) - center(drawing)) <= 1, lesson.title + ' controls center');
          assert.ok(details.y >= drawing.y + drawing.height, lesson.title + ' tray or controls position');
          if (width >= 768) {
            assert.ok(drawing.width >= (width === 768 ? 389 : 459), lesson.title + ' drawing width');
            assert.ok(card.width - drawing.width <= 34, lesson.title + ' stage gutter');
          }
        };
        await checkOverflow();
        if (machine) await checkMachineLayout(false);
        await page.screenshot({ path: join(folder, 'step-1.png'), fullPage: true });
        const activate = (button) => touch ? button.tap() : button.click();
        for (const slot of lesson.slots.toSorted((a, b) => a.order - b.order)) {
          const { label } = lesson.parts.find(({ id }) => id === slot.accepts);
          await activate(tray.getByRole('button', { name: label, exact: true }));
          await activate(stage.getByRole('button', { name: `Step ${slot.order} slot for ${label}` }));
        }
        await page.locator('#completion-panel').waitFor();
        if (!machine) await notice.waitFor();
        await checkOverflow();
        if (machine) await checkMachineLayout(true);
        await page.screenshot({ path: join(folder, 'completed.png'), fullPage: true });
        console.log(`${width}px ${lesson.title}: checked and captured`);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
