import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import assembly from '../content/assemblies/masala-chai.json' with { type: 'json' };
import web from '../content/assemblies/web-page-loads.json' with { type: 'json' };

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
    const externalRequests = [];
    const screenshotDirectory = process.env.ASSEMBLIES_SCREENSHOT_DIR;

    async function open(options, hash = '') {
      const page = await browser.newPage(options);
      page.on('pageerror', (error) => browserErrors.push(error.message));
      page.on('request', (request) => {
        const target = new URL(request.url());
        if (/^https?:$/.test(target.protocol) && target.origin !== new URL(url).origin) {
          externalRequests.push(request.url());
        }
      });
      await page.goto(url + hash);
      await checkProgress(page, 1);
      return page;
    }

    async function checkProgress(page, order, info) {
      const prefix = order ? `Step ${order} of ${assembly.slots.length}` : info;
      const line = page.locator('#progress[aria-live="polite"]').filter({ hasText: prefix });
      await line.waitFor({ timeout: 5000 });
      if (!order) assert.equal(await line.textContent(), info);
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

    async function checkRecipe(page, slot) {
      const row = page.locator('.recipe-step:visible').filter({ hasText: slot.recipe.instruction });
      await row.waitFor();
      assert.ok((await row.textContent()).includes(slot.recipe.safety));
    }

    async function checkFinale(page) {
      const frame = page.locator('.finale-image');
      await frame.getByRole('img', { name: 'Finished Masala Chai' }).waitFor();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.finale-image')).opacity === '1');
      assert.equal(await frame.locator('figcaption').count(), 0);
    }

    // Complete the assembly by dragging every part from the bench.
    const desktop = await open({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
    await checkRecipe(desktop, assembly.slots[0]);
    assert.equal(await desktop.locator('.recipe-step[data-state="upcoming"]').count(), 3);
    assert.equal(await desktop.getByRole('timer').count(), 3);
    const stage = await desktop.locator('canvas').boundingBox();
    for (const part of assembly.parts) {
      const tile = await partButton(desktop, part.label).boundingBox();
      assert.ok(tile.y >= stage.y + stage.height * 0.7);
      assert.ok(tile.y + tile.height <= stage.y + stage.height);
    }
    const reset = desktop.getByRole('button', { name: 'Start over', exact: true });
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
      const next = assembly.slots[slot.order];
      await checkProgress(desktop, next?.order, next ? undefined : info);
      await checkRecipe(desktop, slot);
      if (next) await checkRecipe(desktop, next);
      assert.equal(await desktop.locator('.recipe-step[data-state="complete"]').count(), slot.order);
      if (next) assert.equal(await desktop.locator('[aria-current="step"]').getAttribute('value'), String(next.order));
      assert.equal(await partButton(desktop, label).isVisible(), false);
      if (!next) activeFinale = await desktop.locator('canvas').screenshot();
      await checkLayerColor(desktop, slot, color);
      if (slot.order === 1) {
        const spicesTimer = desktop.getByRole('timer', { name: 'Spices time remaining' });
        await desktop.getByRole('button', { name: 'Start Spices timer' }).click();
        await spicesTimer.getByText('1:59', { exact: true }).waitFor();
        await capture(desktop, 'masala-chai-polish-timer.png');
        await desktop.getByRole('button', { name: 'Pause Spices timer' }).click();
        await desktop.getByRole('button', { name: 'Resume Spices timer' }).click();
        await desktop.getByRole('button', { name: 'Pause Spices timer' }).waitFor();
        await desktop.getByRole('button', { name: 'Reset timer for step 2' }).click();
        assert.equal(await spicesTimer.textContent(), '2:00');
        assert.equal(await desktop.getByRole('timer', { name: 'Tea leaves time remaining' }).textContent(), '3:00');
      }
    }
    assert.equal(await desktop.locator('.finale-image').isVisible(), false);
    await checkFinale(desktop);
    assert.notDeepEqual(await desktop.locator('canvas').screenshot(), activeFinale);
    const finished = await desktop.locator('#scene').boundingBox();
    assert.ok(Math.abs(finished.height - stage.height * 0.7) < 1);
    assert.equal(await desktop.getByRole('timer').count(), 3);
    await capture(desktop, 'masala-chai-polish-completed-desktop.png');
    const sources = desktop.getByRole('button', { name: 'Sources', exact: true });
    const dialog = desktop.getByRole('dialog', { name: 'Recipe sources' });
    assert.equal(await dialog.isVisible(), false);
    await sources.focus();
    await desktop.keyboard.press('Enter');
    const links = dialog.getByRole('link');
    assert.equal(await links.count(), assembly.sources.length);
    assert.equal(await links.first().evaluate((link) => link === document.activeElement), true);
    for (const link of await links.all()) {
      assert.equal(await link.getAttribute('target'), '_blank');
      assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
    }
    await desktop.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await desktop.waitForFunction(() => document.activeElement.matches('.sources-button'));
    await desktop.getByRole('button', { name: 'Start Milk timer' }).click();
    await desktop.getByRole('button', { name: 'Pause Milk timer' }).waitFor();
    await reset.click();
    await checkProgress(desktop, 1);
    assert.equal(await reset.isVisible(), false);
    assert.equal(await desktop.locator('.finale-image').isVisible(), false);
    assert.equal(await partButton(desktop, 'Water').isVisible(), true);
    await desktop.getByRole('button', { name: 'Start Milk timer' }).waitFor();
    assert.equal(await desktop.getByRole('timer', { name: 'Milk time remaining' }).textContent(), '3:00');
    await checkLayerColor(desktop, { x: 545, y: assembly.slots[0].y }, '#F7F3EA');
    console.log('Desktop verified four layers, recipe and safety text, timer controls, finale crossfade, and Reset.');

    // Try milk first at phone width, then place water with two taps.
    const mobile = await open({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    const milk = assembly.slots.at(-1);
    const mobileStage = await mobile.locator('canvas').boundingBox();
    assert.ok(mobileStage.y >= 0 && mobileStage.y + mobileStage.height <= 844);
    assert.equal(await mobile.evaluate(() => scrollY), 0);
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
    assert.equal(await mobile.getByRole('button', { name: 'Start over' }).isVisible(), false);

    // Wait for the reduced-motion return, then confirm the controller accepts new input.
    await mobile.waitForTimeout(200);
    for (const slot of assembly.slots) {
      const { label, info } = assembly.parts.find(({ id }) => id === slot.accepts);
      await mobile.locator('canvas').scrollIntoViewIfNeeded();
      const button = partButton(mobile, label);
      const from = await center(button);
      await mobile.touchscreen.tap(from.x, from.y);
      assert.equal(await button.getAttribute('aria-pressed'), 'true');
      const to = await slotCenter(mobile, slot);
      await mobile.touchscreen.tap(to.x, to.y);
      const next = assembly.slots[slot.order];
      await checkProgress(mobile, next?.order, next ? undefined : info);
      if (slot.order === 1) {
        await mobile.clock.install();
        await mobile.getByRole('button', { name: /Start Spices timer/ }).tap();
        await mobile.getByRole('button', { name: /Pause Spices timer/ }).waitFor();
      }
      if (slot.order === 2) await capture(mobile, 'masala-chai-polish-mid-build.png');
    }
    await checkFinale(mobile);
    const staticFinale = await mobile.locator('.finale-image').screenshot();
    await mobile.waitForTimeout(250);
    assert.deepEqual(await mobile.locator('.finale-image').screenshot(), staticFinale);
    await capture(mobile, 'masala-chai-polish-completed-mobile.png');
    await mobile.clock.fastForward(121_000);
    const spicesTimer = mobile.getByRole('timer', { name: 'Spices time remaining' });
    assert.equal(await spicesTimer.textContent(), 'Done');
    const spicesRow = mobile.locator('.recipe-step').filter({ has: spicesTimer });
    assert.equal(await spicesRow.locator('[aria-live="polite"]').textContent(), 'Spices timer finished.');
    await mobile.getByRole('button', { name: 'Reset timer for step 2' }).tap();
    assert.equal(await spicesTimer.textContent(), '2:00');
    console.log('390×844 touch verified the visible canvas, reduced-motion completion, and timer expiry and reset.');

    const keyboard = await open();
    for (const _link of await keyboard.getByRole('navigation', { name: 'Assemblies' }).getByRole('link').all()) {
      await keyboard.keyboard.press('Tab');
    }
    await keyboard.keyboard.press('Tab');
    assert.equal(await partButton(keyboard, 'Water').evaluate((button) => button === document.activeElement), true);
    await keyboard.keyboard.press('Enter');
    for (let index = 0; index < assembly.parts.length; index++) await keyboard.keyboard.press('Tab');
    await keyboard.keyboard.press('Enter');
    await checkProgress(keyboard, 2);
    assert.equal(await partButton(keyboard, 'Spices').evaluate(
      (button) => button === document.activeElement,
    ), true);
    console.log('Tab and Enter placed water and moved focus to the next part.');

    async function checkInk(page, point, expected) {
      const bounds = await page.locator('canvas').boundingBox();
      const x = bounds.x + point.x * bounds.width / web.canvas.width;
      const y = bounds.y + point.y * bounds.height / web.canvas.height;
      const png = await page.screenshot({ clip: { x: Math.floor(x) - 2, y: Math.floor(y) - 2, width: 5, height: 5 } });
      const hasInk = await page.evaluate(async (encoded) => {
        const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const bitmap = document.createElement('canvas');
        bitmap.width = bitmap.height = 5;
        const context = bitmap.getContext('2d');
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, 5, 5).data;
        return pixels.some((channel, index) => index % 4 === 0 && channel < 100 &&
          pixels[index + 1] < 100 && pixels[index + 2] < 100);
      }, png.toString('base64'));
      assert.equal(hasInk, expected, `Connector ink at ${point.x}, ${point.y}`);
    }

    async function exerciseWeb(page, touch) {
      await checkProgress(page, 1);
      assert.equal(await page.locator('canvas').count(), 1);
      await page.getByRole('heading', { name: web.title }).waitFor();
      assert.equal(await page.getByRole('timer').count(), 0);
      for (const slot of web.slots) {
        const bounds = await page.getByRole('button', { name: new RegExp(`^Step ${slot.order} slot`) }).boundingBox();
        assert.ok(bounds.width >= 58);
      }

      async function movePart(slot, wrong = false) {
        await page.locator('#scene').scrollIntoViewIfNeeded();
        const { label } = web.parts.find(({ id }) => id === slot.accepts);
        const from = await center(partButton(page, label));
        const to = await slotCenter(page, slot);
        if (touch && !wrong) {
          await page.touchscreen.tap(from.x, from.y);
          await page.touchscreen.tap(to.x, to.y);
        } else if (touch) {
          const input = await page.context().newCDPSession(page);
          await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
          await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
          await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await input.detach();
        } else {
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(to.x, to.y, { steps: 10 });
          await page.mouse.up();
        }
      }

      const browserToDns = { x: 253, y: 213.5 };
      const browserToServer = { x: 376, y: 135 };
      const serverToDatabase = { x: 747, y: 213.5 };
      await checkInk(page, browserToDns, false);
      const serverSlot = web.slots[2];
      await movePart(serverSlot, true);
      await page.locator('#reason').getByText(serverSlot.whyHere, { exact: true }).waitFor();
      await checkProgress(page, 1);
      await page.waitForTimeout(320);

      for (const slot of web.slots) {
        await movePart(slot);
        const next = web.slots[slot.order];
        await checkProgress(page, next?.order, next ? undefined : web.parts.at(-1).info);
        if (slot.order === 1) await checkInk(page, browserToDns, false);
        if (slot.order === 3) {
          if (!touch) await page.waitForTimeout(380);
          await checkInk(page, browserToDns, true);
          await checkInk(page, browserToServer, true);
          await checkInk(page, serverToDatabase, false);
          await capture(page, `web-page-mid-build-${touch ? 'mobile' : 'desktop'}.png`);
        }
      }

      if (!touch) {
        const active = await page.locator('#scene').screenshot();
        await page.waitForTimeout(650);
        await capture(page, 'web-page-packet-desktop.png');
        await page.waitForTimeout(1450);
        assert.notDeepEqual(await page.locator('#scene').screenshot(), active);
      }
      await checkInk(page, serverToDatabase, true);
      await capture(page, `web-page-finale-${touch ? 'mobile' : 'desktop'}.png`);
      console.log(`${touch ? '390×844 touch' : 'Desktop'} verified web ordering, connector visibility, and the packet finale.`);
    }

    await desktop.getByRole('link', { name: web.title }).click();
    await desktop.waitForURL('**/#web-page-loads');
    await exerciseWeb(desktop, false);
    const webMobile = await open({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    }, '#web-page-loads');
    await exerciseWeb(webMobile, true);
    await desktop.getByRole('link', { name: 'Masala Chai' }).click();
    await desktop.getByRole('heading', { name: 'Masala Chai' }).waitFor();
    await checkProgress(desktop, 1);
    assert.equal(await desktop.locator('canvas').count(), 1);
    assert.deepEqual(browserErrors, []);
    assert.deepEqual(externalRequests, []);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
