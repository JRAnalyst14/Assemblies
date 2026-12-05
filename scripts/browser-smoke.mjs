import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import assembly from '../content/assemblies/masala-chai.json' with { type: 'json' };

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const browser = await chromium.launch({
    channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const browserErrors = [];
    const screenshotDirectory = process.env.ASSEMBLIES_SCREENSHOT_DIR;

    async function open(options) {
      const page = await browser.newPage(options);
      page.on('pageerror', (error) => browserErrors.push(error.message));
      await page.goto(url);
      await checkProgress(page, 1);
      return page;
    }

    async function checkProgress(page, order, info) {
      const prefix = order ? `Step ${order} of 3` : 'Assembly complete.';
      const line = page.locator('#progress[aria-live="polite"]').filter({ hasText: prefix });
      await line.waitFor({ timeout: 5000 });
      if (info) assert.ok((await line.textContent()).includes(info));
    }

    async function center(locator) {
      const bounds = await locator.boundingBox();
      assert.ok(bounds);
      return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    }

    function partButton(page, label) {
      return page.getByRole('button', { name: label, exact: true });
    }

    async function slotCenter(page, slot) {
      const bounds = await page.locator('canvas').boundingBox();
      assert.ok(bounds);
      assert.ok(Math.abs(bounds.height - bounds.width * 0.6) < 1);
      return {
        x: bounds.x + slot.x * bounds.width / assembly.canvas.width,
        y: bounds.y + slot.y * bounds.height / assembly.canvas.height,
      };
    }

    async function checkLayerColor(page, point, hex) {
      const png = await page.locator('canvas').screenshot();
      const rgb = await page.evaluate(async ({ encoded, point, canvas }) => {
        const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const sample = document.createElement('canvas');
        sample.width = image.width;
        sample.height = image.height;
        const context = sample.getContext('2d');
        context.drawImage(image, 0, 0);
        return [...context.getImageData(
          Math.floor(point.x * image.width / canvas.width),
          Math.floor(point.y * image.height / canvas.height),
          1, 1,
        ).data].slice(0, 3);
      }, { encoded: png.toString('base64'), point, canvas: assembly.canvas });
      const expected = hex.slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16));
      assert.deepEqual(rgb, expected);
    }

    async function capture(page, name) {
      if (!screenshotDirectory) return;
      await page.locator('main').screenshot({ path: join(screenshotDirectory, name) });
    }

    // Complete the assembly by dragging every part from the bench.
    const desktop = await open({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
    const reset = desktop.getByRole('button', { name: 'Reset', exact: true });
    assert.equal(await reset.isVisible(), false);
    let activeFinale;
    for (const slot of assembly.slots) {
      const { label, info, color } = assembly.parts.find(({ id }) => id === slot.accepts);
      const from = await center(partButton(desktop, label));
      const to = await slotCenter(desktop, slot);
      await desktop.mouse.move(from.x, from.y);
      await desktop.mouse.down();
      await desktop.mouse.move(to.x, to.y, { steps: 10 });
      await desktop.mouse.up();
      await checkProgress(desktop, slot.order < 3 ? slot.order + 1 : null, info);
      assert.equal(await partButton(desktop, label).isVisible(), false);
      if (slot.order === 3) activeFinale = await desktop.locator('canvas').screenshot();
      await checkLayerColor(desktop, slot, color);
    }
    // Capture after the animated steam returns to its static end pose.
    await desktop.waitForTimeout(1250);
    assert.notDeepEqual(await desktop.locator('canvas').screenshot(), activeFinale);
    await capture(desktop, 'masala-chai-desktop.png');
    await reset.click();
    await checkProgress(desktop, 1);
    assert.equal(await reset.isVisible(), false);
    assert.equal(await partButton(desktop, 'Water').isVisible(), true);
    await checkLayerColor(desktop, { x: 545, y: assembly.slots[0].y }, '#F7F3EA');
    console.log('Desktop drag verified layer colors, placement messages, the animated finale, and Reset.');

    // Try milk first at phone width, then place water with two taps.
    const mobile = await open({
      viewport: { width: 360, height: 640 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    const milk = assembly.slots[2];
    const session = await mobile.context().newCDPSession(mobile);
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [await center(partButton(mobile, 'Milk'))],
    });
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [await slotCenter(mobile, milk)],
    });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await mobile.locator('#reason[aria-live="polite"]')
      .getByText(milk.whyHere, { exact: true }).waitFor({ timeout: 5000 });
    await checkProgress(mobile, 1);
    assert.equal(await partButton(mobile, 'Milk').isVisible(), true);
    assert.equal(await mobile.getByRole('button', { name: 'Reset' }).isVisible(), false);

    // Wait for the reduced-motion return, then confirm the controller accepts new input.
    await mobile.waitForTimeout(200);
    for (const slot of assembly.slots) {
      const { label, info } = assembly.parts.find(({ id }) => id === slot.accepts);
      const button = partButton(mobile, label);
      const from = await center(button);
      await mobile.touchscreen.tap(from.x, from.y);
      assert.equal(await button.getAttribute('aria-pressed'), 'true');
      const to = await slotCenter(mobile, slot);
      await mobile.touchscreen.tap(to.x, to.y);
      await checkProgress(mobile, slot.order < 3 ? slot.order + 1 : null, info);
    }
    await checkLayerColor(mobile, milk, assembly.parts[2].color);
    const staticFinale = await mobile.locator('canvas').screenshot();
    await mobile.waitForTimeout(250);
    assert.deepEqual(await mobile.locator('canvas').screenshot(), staticFinale);
    await capture(mobile, 'masala-chai-mobile.png');
    console.log('Mobile touch rejected the out-of-order drop and completed the cup by tapping with reduced motion.');

    const keyboard = await open();
    await keyboard.keyboard.press('Tab');
    assert.equal(await partButton(keyboard, 'Water').evaluate((button) => button === document.activeElement), true);
    await keyboard.keyboard.press('Enter');
    for (let index = 0; index < 3; index++) await keyboard.keyboard.press('Tab');
    await keyboard.keyboard.press('Enter');
    await checkProgress(keyboard, 2);
    assert.equal(await partButton(keyboard, 'Tea leaves').evaluate(
      (button) => button === document.activeElement,
    ), true);
    console.log('Tab and Enter placed water and moved focus to the next part.');
    assert.deepEqual(browserErrors, []);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
