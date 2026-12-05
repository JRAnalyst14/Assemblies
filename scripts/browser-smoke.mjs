import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import assembly from '../content/assemblies/placeholder.json' with { type: 'json' };

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const browser = await chromium.launch({
    channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined,
    args: ['--enable-unsafe-swiftshader'],
  });

  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const status = page.getByRole('status');
    const canvas = page.locator('canvas');
    const [wrong, right] = assembly.slots;

    async function open(target = page) {
      await target.goto(url);
      await target.getByRole('button', { name: 'Place part in slot' }).waitFor();
      await target.waitForFunction(() => !document.querySelector('#place').disabled);
      const bounds = await target.locator('canvas').boundingBox();
      assert.ok(bounds);
      return ({ x, y }) => ({
        x: bounds.x + x * bounds.width / assembly.width,
        y: bounds.y + y * bounds.height / assembly.height,
      });
    }

    async function checkStatus(target, message) {
      await target.getByRole('status').getByText(message, { exact: true }).waitFor();
    }

    async function checkTileAt(point) {
      const screenshot = await canvas.screenshot();
      const accent = await page.evaluate(async ({ png, point, width, height }) => {
        const bytes = Uint8Array.from(atob(png), (char) => char.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const probe = document.createElement('canvas');
        probe.width = image.width;
        probe.height = image.height;
        const context = probe.getContext('2d');
        context.drawImage(image, 0, 0);
        return [...context.getImageData(
          Math.floor(point.x * image.width / width),
          Math.floor(point.y * image.height / height),
          1,
          1,
        ).data];
      }, { png: screenshot.toString('base64'), point, width: assembly.width, height: assembly.height });
      assert.deepEqual(accent, [255, 107, 91, 255]);
    }

    const position = await open();
    const home = position(assembly.part);
    async function dragTo(target) {
      await page.mouse.move(home.x, home.y);
      await page.mouse.down();
      await page.mouse.move(target.x, target.y, { steps: 12 });
      await page.mouse.up();
    }

    await dragTo(position(wrong));
    await checkStatus(page, wrong.whyHere);
    // Let the return animation finish before trying to grab the part again.
    await page.waitForTimeout(350);
    await checkTileAt(assembly.part);
    await dragTo(position({ x: right.x - 16, y: right.y }));
    await checkStatus(page, 'The part is in place.');
    await page.waitForTimeout(350);
    await checkTileAt(right);
    console.log('Mouse drag: incompatible return and near-slot snap verified on canvas.');

    await open();
    await page.keyboard.press('Tab');
    assert.equal(await page.getByRole('button', { name: 'Part', exact: true }).evaluate(
      (button) => button === document.activeElement,
    ), true);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await checkStatus(page, wrong.whyHere);
    await page.waitForTimeout(350);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await checkStatus(page, 'The part is in place.');
    console.log('Keyboard: selection, rejected slot, and valid placement verified.');

    await open();
    await page.getByRole('button', { name: 'Place part in slot' }).click();
    await checkStatus(page, 'The part is in place.');
    assert.equal(await status.textContent(), 'The part is in place.');
    console.log('Placement button verified.');

    const touchPage = await browser.newPage({
      viewport: { width: 360, height: 640 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    touchPage.on('pageerror', (error) => errors.push(error.message));
    const touchPosition = await open(touchPage);
    const session = await touchPage.context().newCDPSession(touchPage);
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [touchPosition(assembly.part)],
    });
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [touchPosition(right)],
    });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await checkStatus(touchPage, 'The part is in place.');
    assert.deepEqual(errors, []);
    console.log('Touch drag verified at mobile width with reduced motion requested.');
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
