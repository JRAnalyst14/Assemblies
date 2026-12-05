import assert from 'node:assert/strict';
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

    async function open(options) {
      const page = await browser.newPage(options);
      page.on('pageerror', (error) => browserErrors.push(error.message));
      await page.goto(url);
      await checkProgress(page, 1);
      return page;
    }

    async function checkProgress(page, order) {
      const prefix = order ? `Step ${order} of 3` : 'Assembly complete.';
      await page.locator('#progress').filter({ hasText: prefix }).waitFor({ timeout: 5000 });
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

    // Complete the assembly by dragging every part from the bench.
    const desktop = await open();
    const reset = desktop.getByRole('button', { name: 'Reset', exact: true });
    assert.equal(await reset.isVisible(), false);
    for (const slot of assembly.slots) {
      const { label } = assembly.parts.find(({ id }) => id === slot.accepts);
      const from = await center(partButton(desktop, label));
      const to = await slotCenter(desktop, slot);
      await desktop.mouse.move(from.x, from.y);
      await desktop.mouse.down();
      await desktop.mouse.move(to.x, to.y, { steps: 10 });
      await desktop.mouse.up();
      await checkProgress(desktop, slot.order < 3 ? slot.order + 1 : null);
      assert.equal(await partButton(desktop, label).isVisible(), false);
    }
    await reset.click();
    await checkProgress(desktop, 1);
    assert.equal(await reset.isVisible(), false);
    assert.equal(await partButton(desktop, 'Water').isVisible(), true);
    console.log('Desktop drag completed all three steps and Reset restored the bench.');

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
    const water = await center(partButton(mobile, 'Water'));
    await mobile.touchscreen.tap(water.x, water.y);
    assert.equal(await partButton(mobile, 'Water').getAttribute('aria-pressed'), 'true');
    const waterSlot = await slotCenter(mobile, assembly.slots[0]);
    await mobile.touchscreen.tap(waterSlot.x, waterSlot.y);
    await checkProgress(mobile, 2);
    console.log('Mobile touch rejected the out-of-order drop and accepted tap placement.');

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
