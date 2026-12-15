import { partName } from './part-name.mjs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import assembly from '../content/assemblies/masala-chai.json' with { type: 'json' };
import web from '../content/assemblies/web-page-loads.json' with { type: 'json' };
import week from '../content/assemblies/push-pull-legs.json' with { type: 'json' };
import fullBody from '../content/assemblies/full-body-alternate-days.json' with { type: 'json' };
import broSplit from '../content/assemblies/bro-split.json' with { type: 'json' };
import variables from '../content/assemblies/python-variables-and-types.json' with { type: 'json' };
import loops from '../content/assemblies/python-loops.json' with { type: 'json' };
import conditionals from '../content/assemblies/python-conditionals.json' with { type: 'json' };
import functions from '../content/assemblies/python-functions.json' with { type: 'json' };
import exceptions from '../content/assemblies/python-exceptions.json' with { type: 'json' };
import logging from '../content/assemblies/python-logging.json' with { type: 'json' };
import haldi from '../content/assemblies/haldi-doodh.json' with { type: 'json' };
import lassi from '../content/assemblies/mango-lassi.json' with { type: 'json' };
import coffee from '../content/assemblies/south-indian-filter-coffee.json' with { type: 'json' };
import nimbu from '../content/assemblies/nimbu-pani.json' with { type: 'json' };
import cardio from '../content/assemblies/cardio-intervals.json' with { type: 'json' };
import calisthenics from '../content/assemblies/calisthenics-session.json' with { type: 'json' };
import yoga from '../content/assemblies/beginner-yoga-sequence.json' with { type: 'json' };
import tls from '../content/assemblies/https-handshake.json' with { type: 'json' };
import git from '../content/assemblies/git-workflow.json' with { type: 'json' };
import security from '../content/assemblies/security-layers.json' with { type: 'json' };
import engine from '../content/assemblies/four-stroke-engine.json' with { type: 'json' };
import brake from '../content/assemblies/hydraulic-disc-brake.json' with { type: 'json' };
import turbojet from '../content/assemblies/turbojet-engine.json' with { type: 'json' };
import refrigerator from '../content/assemblies/refrigerator-cycle.json' with { type: 'json' };
import motor from '../content/assemblies/dc-electric-motor.json' with { type: 'json' };
import signBasics from '../content/assemblies/how-sign-languages-work.json' with { type: 'json' };
import flow from '../content/assemblies/asl-fingerspelling-flow.json' with { type: 'json' };
import isl from '../content/assemblies/indian-sign-language-what-to-know-first.json' with { type: 'json' };
import islPractice from '../content/assemblies/indian-sign-language-try-a-lookup.json' with { type: 'json' };
import islNote from '../content/assemblies/isl-fingerspelling-note.json' with { type: 'json' };
import hands from '../content/handshapes/asl.json' with { type: 'json' };
import strings from '../content/assemblies/python-strings.json' with { type: 'json' };
import lists from '../content/assemblies/python-lists.json' with { type: 'json' };
import dictionaries from '../content/assemblies/python-dictionaries.json' with { type: 'json' };
import comprehensions from '../content/assemblies/python-comprehensions.json' with { type: 'json' };
import fileHandling from '../content/assemblies/python-file-handling.json' with { type: 'json' };
import thermometer from '../content/artwork/thermometer.json' with { type: 'json' };

const drinks = [haldi, lassi, coffee, nimbu];
const sessions = [cardio, calisthenics, yoga];
const systems = [tls, git, security];
const dataLessons = [strings, lists, dictionaries, comprehensions, fileHandling];

const server = await createServer({ server: { host: '127.0.0.1', port: 0, watch: { ignored: ['**/docs/**'] } } });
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

    async function open(options, hash = '#masala-chai', init) {
      const page = await browser.newPage(options);
      if (init) await page.addInitScript(init);
      page.on('pageerror', (error) => browserErrors.push(error.message));
      page.on('request', (request) => {
        const target = new URL(request.url());
        if (/^https?:$/.test(target.protocol) && target.origin !== new URL(url).origin) {
          externalRequests.push(request.url());
        }
      });
      await page.goto(url + hash, { waitUntil: 'domcontentloaded' });
      if (hash === '#masala-chai' || hash === '#web-page-loads') await checkProgress(page, 1);
      return page;
    }

    async function checkProgress(page, order, info) {
      const prefix = order ? `Step ${order} of ${assembly.slots.length}` : info;
      const line = page.locator(order ? '#progress[aria-live="polite"]' : '#completion-finale').filter({ hasText: prefix });
      await line.waitFor({ timeout: 5000 });
      if (!order) assert.equal(await line.textContent(), info);
    }

    async function center(locator) {
      const bounds = await locator.boundingBox();
      assert.ok(bounds);
      return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    }

    function partButton(page, label) {
      return page.getByRole('button', { name: partName(label) });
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

    async function verifyCompletion(page, expected, next) {
      const card = page.getByRole('region', { name: 'Assembly complete' });
      await card.waitFor();
      assert.equal(await card.locator('#completion-finale').textContent(), expected.parts.at(-1).info);
      assert.ok((await card.locator('#completion-idea').textContent()).includes(expected.keyIdea));
      assert.equal(await page.getByRole('button', { name: 'Start over', exact: true }).count(), 1);
      const nextLink = card.getByRole('link', { name: /^Next lesson/ });
      if (next) assert.equal(await nextLink.getAttribute('href'), `#${next.id}`);
      else assert.equal(await nextLink.count(), 0);
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: { writeText: async (url) => { window.testCopiedUrl = url; } },
        });
      });
      const share = card.getByRole('button', { name: 'Share', exact: true });
      await share.click();
      await card.getByText('Link copied', { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => window.testCopiedUrl), page.url());
      await card.getByText('Link copied', { exact: true }).waitFor({ state: 'hidden', timeout: 5000 });
      await share.focus();
      await page.keyboard.press('Tab');
      assert.equal(await card.getByRole('button', { name: 'Start over' }).evaluate((button) =>
        document.activeElement === button && getComputedStyle(button).outlineStyle === 'solid'), true);
      const headings = await page.getByRole('heading').evaluateAll((items) =>
        items.map((item) => Number(item.tagName.slice(1))));
      assert.equal(headings[0], 1);
      assert.ok(headings.slice(1).every((level, index) => level <= headings[index] + 1));
      await page.getByRole('heading', { level: 1 }).focus();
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

    async function checkRoute(page, name, documentTitle) {
      const heading = page.getByRole('heading', { name, exact: true, level: 1 });
      await heading.waitFor();
      await page.waitForFunction(({ name, documentTitle }) =>
        document.activeElement?.textContent === name &&
        document.title === documentTitle &&
        document.querySelector('#route-announcement')?.textContent === name,
      { name, documentTitle });
    }

    async function exerciseGallery(viewport, touch) {
      const page = await open({
        viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'no-preference',
      }, '');
      const hero = 'Learn by assembling.';
      await checkRoute(page, hero, 'Assemblies');
      const suffix = touch ? '390' : 'desktop';
      const sections = page.locator('#section-cards');
      assert.deepEqual(await sections.getByRole('link').evaluateAll((links) => links.map(({ hash }) => hash)),
        ['#cook', '#fitness', '#code', '#systems', '#machines', '#communication']);
      assert.equal(await sections.locator('a[href="#code"] img.card-poster').count(), 1);
      assert.equal(await page.locator('#continue-strip').isVisible(), false);
      assert.equal(await sections.evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length),
        touch ? 1 : 3);
      await page.waitForFunction(() => document.querySelector('#hero-preview svg').getAnimations({ subtree: true }).length > 0);
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      assert.equal(await page.locator('#hero-preview svg').evaluate((svg) => svg.getAnimations({ subtree: true }).length), 0);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.evaluate(() => {
        Reflect.deleteProperty(document, 'hidden');
        document.dispatchEvent(new Event('visibilitychange'));
      });
      if (screenshotDirectory) {
        await page.screenshot({ path: join(screenshotDirectory, `home-top-${suffix}.png`) });
        await page.screenshot({ path: join(screenshotDirectory, `home-full-${suffix}.png`), fullPage: true });
      }
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      assert.match(await sections.locator('a[href="#cook"]').textContent(), /5 lessons/);
      await sections.getByRole('link', { name: /^Cook/ }).click();
      await checkRoute(page, 'Cook', 'Cook · Assemblies');
      assert.deepEqual(await page.locator('#gallery-grid a').evaluateAll((links) => links.map(({ hash }) => hash)),
        [assembly, ...drinks].map(({ id }) => `#${id}`));
      assert.match(await page.locator('meta[name="description"]').getAttribute('content'), /real timings/i);
      if (!touch) await capture(page, 'section-cook.png');
      const sectionTile = page.locator('#gallery-grid').getByRole('link', { name: /^Masala Chai/ });
      await sectionTile.click();
      await checkRoute(page, 'Masala Chai', 'Masala Chai · Assemblies');
      await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Cook' }).click();
      await checkRoute(page, 'Cook', 'Cook · Assemblies');
      await page.getByRole('link', { name: '← All sections' }).click();
      await checkRoute(page, hero, 'Assemblies');
      await sections.getByRole('link', { name: /^Fitness/ }).click();
      await checkRoute(page, 'Fitness', 'Fitness · Assemblies');
      for (const session of sessions) {
        await page.locator('#gallery-grid').getByRole('link', { name: new RegExp(session.title) }).waitFor();
      }
      await page.getByRole('link', { name: '← All sections' }).click();
      await checkRoute(page, hero, 'Assemblies');

      const searchButton = page.getByRole('button', { name: 'Search', exact: true });
      await page.keyboard.press('/');
      const dialog = page.getByRole('dialog', { name: 'Search assemblies' });
      const input = dialog.getByRole('combobox');
      await input.waitFor();
      assert.equal(await input.evaluate((element) => element === document.activeElement), true);
      await page.keyboard.press('Tab');
      assert.equal(await dialog.getByRole('button', { name: 'Close' }).evaluate((el) => el === document.activeElement), true);
      await page.keyboard.press('Tab');
      await input.fill('p');
      await dialog.getByRole('status').getByText('Type at least 2 characters to search.').waitFor();
      assert.equal(await dialog.getByRole('option').count(), 0);
      await input.fill('PYTHON');
      await dialog.getByRole('option', { name: /Python Fundamentals/ }).waitFor();
      assert.match(await dialog.getByRole('option').first().textContent(), /^Python Fundamentals/);
      if (!touch && screenshotDirectory) await page.screenshot({ path: join(screenshotDirectory, 'search-dialog.png') });
      for (const { title } of [...drinks, ...sessions, ...systems, engine, brake, turbojet, refrigerator, motor, signBasics, flow, isl, islNote, islPractice, ...dataLessons]) {
        await input.fill(title);
        await dialog.getByRole('option', { name: new RegExp(title) }).waitFor();
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await searchButton.evaluate((element) => element === document.activeElement), true);
      await searchButton.click();
      await input.fill('WEB PAGE');
      await dialog.getByRole('status').getByText('1 result', { exact: true }).waitFor();
      await input.press('ArrowDown');
      await dialog.getByRole('option', { selected: true }).getByText(web.title).waitFor();
      await input.press('Enter');
      await checkRoute(page, web.title, `${web.title} · Assemblies`);
      await page.getByRole('link', { name: 'Assemblies', exact: true }).click();
      await checkRoute(page, hero, 'Assemblies');
      await page.getByRole('link', { name: 'Browse all assemblies', exact: true }).click();
      await checkRoute(page, 'All assemblies', 'All assemblies · Assemblies');
      const grid = page.locator('#gallery-grid');
      const tile = grid.getByRole('link', { name: /^Masala Chai/ });
      const catalogue = page.locator('#all-assemblies');
      const jumpLinks = catalogue.getByRole('navigation', { name: 'Jump to section' });
      assert.deepEqual(await jumpLinks.getByRole('link').allTextContents(), ['Cook', 'Fitness', 'Code', 'Systems', 'Machines', 'Communication']);
      const cards = catalogue.locator('.catalogue-grid a');
      assert.equal(await cards.count(), 25);
      assert.equal(await catalogue.locator('img').count(), await cards.count());
      assert.equal(await page.locator('canvas').count(), 0);
      assert.equal(await page.getByRole('button', { name: 'Sound and haptics' }).isVisible(), true);
      await jumpLinks.getByRole('link', { name: 'Fitness', exact: true }).click();
      await page.waitForURL('**/#all/fitness');
      await page.goto(url + '#fitness');
      await checkRoute(page, 'Fitness', 'Fitness · Assemblies');
      const columns = () => grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
      assert.equal(await columns(), touch ? 1 : 3);
      await page.evaluate(() => document.fonts.ready);
      const fitnessPreviews = await grid.locator('a').evaluateAll((cards) => cards
        .filter((card) => ['#push-pull-legs', '#full-body-alternate-days', '#bro-split'].includes(card.hash))
        .map((card) => {
          const svg = card.querySelector('svg');
          const matrix = svg.getScreenCTM();
          const scale = Math.hypot(matrix.c, matrix.d);
          return [...svg.querySelectorAll('g')].map((group) => {
            const [label, day] = group.querySelectorAll('text');
            return {
              size: Number(label.getAttribute('font-size')) * scale,
              labelVisible: getComputedStyle(label).visibility === 'visible',
              iconVisible: getComputedStyle(group.querySelector('image')).visibility === 'visible',
              day: day.textContent,
              dayVisible: getComputedStyle(day).visibility === 'visible',
            };
          });
        }));
      assert.equal(fitnessPreviews.length, 3);
      let smallLabels = 0;
      for (const preview of fitnessPreviews) {
        assert.deepEqual(preview.map(({ day }) => day), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
        for (const tile of preview) {
          assert.equal(tile.labelVisible, tile.size >= 9);
          assert.equal(tile.iconVisible, tile.size < 9);
          assert.equal(tile.dayVisible, true);
          if (tile.iconVisible) smallLabels++;
        }
      }
      assert.ok(smallLabels > 0);
      await page.goto(url + '#systems');
      await checkRoute(page, 'Systems', 'Systems · Assemblies');
      const labelMargins = await grid.getByRole('link', { name: /^How a Web Page Loads/ }).locator('svg').evaluate((svg) =>
        [...svg.querySelectorAll('g text')].map((label) => {
          const glyphs = label.getBBox();
          const tile = label.parentElement.querySelector('rect').getBBox();
          return Math.min(glyphs.x - tile.x, tile.x + tile.width - glyphs.x - glyphs.width);
        }));
      assert.ok(labelMargins.length === 4 && labelMargins.every((margin) => margin >= 10));
      const previewMargins = await grid.locator('svg').evaluateAll((previews) => previews.flatMap((svg) => {
        const frame = svg.getBoundingClientRect();
        return [...svg.querySelectorAll('g > rect:not([clip-path])')].flatMap((tile) => {
          if (tile.parentElement.hasAttribute('clip-path')) return [];
          const shape = tile.getBoundingClientRect();
          return [shape.left - frame.left, frame.right - shape.right];
        });
      }));
      assert.ok(previewMargins.length && previewMargins.every((margin) => margin >= 12));
      await page.goto(url + '#cook');
      await checkRoute(page, 'Cook', 'Cook · Assemblies');
      if (touch) {
        await tile.tap();
        await page.waitForFunction(() => document.querySelector('#gallery-grid a:not([hidden]) svg')
          ?.getAnimations({ subtree: true }).length > 0);
        await page.waitForURL('**/#masala-chai');
      } else {
        await page.setViewportSize({ width: 820, height: 800 });
        assert.equal(await columns(), 2);
        await page.setViewportSize(viewport);
        await tile.hover();
        const frame = await tile.locator('svg').evaluate((svg) => {
          const animations = svg.getAnimations({ subtree: true });
          for (const animation of animations) {
            animation.pause();
            animation.currentTime = 520;
          }
          return Array.from(svg.querySelectorAll('g rect')).map((layer) => Number(getComputedStyle(layer).opacity));
        });
        assert.ok(frame.some((opacity) => opacity === 1) && frame.some((opacity) => opacity < 0.1));
        if (screenshotDirectory) await tile.screenshot({ path: join(screenshotDirectory, 'assemblies-tile-preview.png') });
        await page.getByRole('link', { name: '← All sections' }).focus();
        await page.keyboard.press('Tab');
        assert.equal(await tile.evaluate((element) => element === document.activeElement), true);
        assert.equal(await tile.evaluate((element) => getComputedStyle(element).outlineStyle), 'solid');
        await page.keyboard.press('Enter');
        await page.waitForURL('**/#masala-chai');
      }
      await checkRoute(page, 'Masala Chai', 'Masala Chai · Assemblies');
      await checkProgress(page, 1);
      await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Cook' }).click();
      await checkRoute(page, 'Cook', 'Cook · Assemblies');
      assert.equal(await page.locator('canvas').count(), 0);
      assert.equal(await grid.getByRole('link').count(), 5);
      await page.goto(url + '#unknown-assembly');
      await checkRoute(page, 'Page not found', 'Page not found · Assemblies');
      await page.reload();
      await checkRoute(page, 'Page not found', 'Page not found · Assemblies');
      await page.goto(url + '#masala-chai');
      await page.reload();
      await checkRoute(page, 'Masala Chai', 'Masala Chai · Assemblies');
      await checkProgress(page, 1);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Cook' }).click();
      await checkRoute(page, 'Cook', 'Cook · Assemblies');
      await tile.focus();
      assert.equal(await tile.locator('svg').evaluate((svg) => svg.getAnimations({ subtree: true }).length), 0);

      await page.addInitScript((id) => localStorage.setItem('assemblies.completed', JSON.stringify([id])), variables.id);
      await page.goto(url);
      await page.reload();
      await checkRoute(page, hero, 'Assemblies');
      const continuation = page.locator('#continue-strip').getByRole('link', { name: /Continue: Conditionals/ });
      await continuation.waitFor();
      assert.match(await continuation.textContent(), /Python Fundamentals/);
      assert.match(await sections.locator('a[href="#code"]').textContent(), /11 lessons/);
      await continuation.click();
      await checkRoute(page, conditionals.title, `${conditionals.title} · Assemblies`);
      await page.close();
      console.log(`${viewport.width}px verified home, section, all assemblies, search, focus order, and preview padding.`);
    }

    await exerciseGallery({ width: 1280, height: 800 }, false);
    await exerciseGallery({ width: 390, height: 844 }, true);

    for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }, { width: 390, height: 844 }]) {
      const touch = viewport.width === 390;
      const page = await open({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
      await page.waitForFunction(() => {
        const canvas = document.querySelector('#scene canvas')?.getBoundingClientRect();
        return canvas && canvas.top >= 0 && canvas.top + canvas.height * 0.7 <= innerHeight + 1;
      });
      const canvas = await page.locator('#scene canvas').boundingBox();
      assert.ok(Math.abs(canvas.width / canvas.height - 5 / 3) < 0.01);
      if (touch) {
        assert.ok(Math.abs(canvas.x + canvas.width / 2 - viewport.width / 2) < 1);
        const card = await page.locator('.stage-card').boundingBox();
        const workspace = await page.locator('.assembly-stage').boundingBox();
        assert.ok(Math.abs(card.width - workspace.width) < 1);
      }
      for (const { label } of assembly.parts) {
        const bench = await partButton(page, label).boundingBox();
        assert.ok(bench.y + bench.height <= viewport.height);
        if (touch) assert.ok(bench.y >= canvas.y + canvas.height * 0.7);
        else assert.ok(bench.x >= canvas.x + canvas.width);
      }
      if (screenshotDirectory) await page.screenshot({
        path: join(screenshotDirectory, `stage-${viewport.width}x${viewport.height}.png`),
      });
      await page.close();
      console.log(`${viewport.width}×${viewport.height} verified a proportional canvas and a fully visible bench.`);
    }

    // Complete the assembly by dragging every part from the bench.
    const desktop = await open({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
    await checkRecipe(desktop, assembly.slots[0]);
    assert.equal(await desktop.locator('.recipe-step[data-state="upcoming"]').count(), 3);
    assert.equal(await desktop.getByRole('timer').count(), 3);
    const stage = await desktop.locator('canvas').boundingBox();
    for (const part of assembly.parts) {
      const tile = await partButton(desktop, part.label).boundingBox();
      assert.ok(tile.x >= stage.x + stage.width);
      assert.ok(tile.y + tile.height <= 800);
    }
    const reset = desktop.getByRole('button', { name: 'Start over', exact: true });
    assert.equal(await reset.isVisible(), false);
    let activeFinale;
    for (const slot of assembly.slots) {
      const { label, info, color } = assembly.parts.find(({ id }) => id === slot.accepts);
      await partButton(desktop, label).scrollIntoViewIfNeeded();
      if (slot.order === assembly.slots.length) {
        assert.equal(await desktop.locator('.finale-image').isVisible(), false);
        activeFinale = await desktop.locator('canvas').screenshot();
      }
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
      await checkLayerColor(desktop, slot, color);
      if (slot.order === 1) {
        assert.equal(await desktop.getByRole('progressbar').getAttribute('aria-valuenow'), '1');
        await capture(desktop, 'tutorial-header-desktop.png');
        const spicesTimer = desktop.getByRole('timer', { name: 'Spices time remaining' });
        await desktop.getByRole('button', { name: 'Start Spices timer' }).click();
        await spicesTimer.getByText('1:59', { exact: true }).waitFor();
        await desktop.getByRole('button', { name: 'Pause Spices timer' }).click();
        await desktop.getByRole('button', { name: 'Resume Spices timer' }).click();
        await desktop.getByRole('button', { name: 'Pause Spices timer' }).waitFor();
        await desktop.getByRole('button', { name: 'Reset timer for step 2' }).click();
        assert.equal(await spicesTimer.textContent(), '2:00');
        assert.equal(await desktop.getByRole('timer', { name: 'Tea leaves time remaining' }).textContent(), '3:00');
      }
    }
    await checkFinale(desktop);
    await verifyCompletion(desktop, assembly);
    await capture(desktop, 'tutorial-chai-complete-desktop.png');
    assert.notDeepEqual(await desktop.locator('canvas').screenshot(), activeFinale);
    const finished = await desktop.locator('#scene').boundingBox();
    const finishedCanvas = await desktop.locator('#scene canvas').boundingBox();
    assert.ok(Math.abs(finished.height - finishedCanvas.height * 0.7) < 1);
    assert.ok(Math.abs(finishedCanvas.x + finishedCanvas.width / 2 - 640) < 1);
    assert.equal(await desktop.getByRole('timer').count(), 3);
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
        assert.equal(await mobile.getByRole('progressbar').getAttribute('aria-valuenow'), '1');
        await capture(mobile, 'tutorial-header-390.png');
        await mobile.clock.install();
        await mobile.getByRole('button', { name: /Start Spices timer/ }).tap();
        await mobile.getByRole('button', { name: /Pause Spices timer/ }).waitFor();
      }
    }
    await checkFinale(mobile);
    await verifyCompletion(mobile, assembly);
    await capture(mobile, 'tutorial-chai-complete-390.png');
    const staticFinale = await mobile.locator('.finale-image').screenshot();
    await mobile.waitForTimeout(250);
    assert.deepEqual(await mobile.locator('.finale-image').screenshot(), staticFinale);
    await mobile.clock.fastForward(121_000);
    const spicesTimer = mobile.getByRole('timer', { name: 'Spices time remaining' });
    assert.equal(await spicesTimer.textContent(), 'Done');
    const spicesRow = mobile.locator('.recipe-step').filter({ has: spicesTimer });
    assert.equal(await spicesRow.locator('[aria-live="polite"]').textContent(), 'Spices timer finished.');
    await mobile.getByRole('button', { name: 'Reset timer for step 2' }).tap();
    assert.equal(await spicesTimer.textContent(), '2:00');
    console.log('390×844 touch verified the visible canvas, reduced-motion completion, and timer expiry and reset.');

    const keyboard = await open();
    await keyboard.getByRole('heading', { name: 'Masala Chai' }).waitFor();
    const feedback = keyboard.getByRole('button', { name: 'Sound and haptics' });
    assert.equal(await feedback.getAttribute('aria-pressed'), 'true');
    await feedback.click();
    await keyboard.reload();
    assert.equal(await feedback.getAttribute('aria-pressed'), 'false');
    await feedback.click();
    await keyboard.reload();
    assert.equal(await feedback.getAttribute('aria-pressed'), 'true');
    await checkProgress(keyboard, 1);
    const skip = keyboard.getByRole('link', { name: 'Skip to main content' });
    await skip.focus();
    await keyboard.keyboard.press('Enter');
    assert.equal(await keyboard.locator('main').evaluate((element) => element === document.activeElement), true);
    await feedback.focus();
    await keyboard.keyboard.press('Tab');
    const trail = keyboard.getByRole('navigation', { name: 'Breadcrumb' });
    for (const label of ['← All sections', 'Cook']) {
      assert.equal(await trail.getByRole('link', { name: label, exact: true })
        .evaluate((link) => link === document.activeElement), true);
      await keyboard.keyboard.press('Tab');
    }
    assert.equal(await partButton(keyboard, 'Water').evaluate((button) => button === document.activeElement), true);
    await keyboard.keyboard.press('Enter');
    for (let index = 0; index < assembly.parts.length; index++) await keyboard.keyboard.press('Tab');
    await keyboard.keyboard.press('Enter');
    await checkProgress(keyboard, 2);
    assert.equal(await partButton(keyboard, 'Spices').evaluate(
      (button) => button === document.activeElement,
    ), true);
    console.log('Tab and Enter placed water and moved focus to the next part.');

    async function checkInk(page, point, expected, accent = false) {
      const bounds = await page.locator('canvas').boundingBox();
      const x = bounds.x + point.x * bounds.width / web.canvas.width;
      const y = bounds.y + point.y * bounds.height / web.canvas.height;
      const png = await page.screenshot({ clip: { x: Math.floor(x) - 2, y: Math.floor(y) - 2, width: 5, height: 5 } });
      const hasInk = await page.evaluate(async ({ encoded, accent }) => {
        const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const bitmap = document.createElement('canvas');
        bitmap.width = bitmap.height = 5;
        const context = bitmap.getContext('2d');
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, 5, 5).data;
        return pixels.some((red, index) => {
          if (index % 4 !== 0) return false;
          const green = pixels[index + 1];
          const blue = pixels[index + 2];
          return accent ? green - red > 50 && blue > 64 && blue < 160 :
            red < 175 && green < 175 && blue < 175;
        });
      }, { encoded: png.toString('base64'), accent });
      assert.equal(hasInk, expected, `Connector ink at ${point.x}, ${point.y}`);
    }

    async function exerciseWeb(page, touch) {
      await checkProgress(page, 1);
      assert.equal(await page.locator('canvas').count(), 1);
      await page.getByRole('heading', { name: web.title }).waitFor();
      assert.equal(await page.getByRole('timer').count(), 0);
      if (touch) {
        for (const { label } of web.parts) {
          const tile = await partButton(page, label).boundingBox();
          const png = await page.screenshot({ clip: {
            x: Math.ceil(tile.x) + 3,
            y: Math.ceil(tile.y + tile.height * 0.58),
            width: Math.floor(tile.width) - 6,
            height: Math.floor(tile.height * 0.31),
          } });
          const margins = await page.evaluate(async (encoded) => {
            const image = await createImageBitmap(new Blob([
              Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)),
            ], { type: 'image/png' }));
            const sample = document.createElement('canvas');
            sample.width = image.width;
            sample.height = image.height;
            const context = sample.getContext('2d');
            context.drawImage(image, 0, 0);
            const pixels = context.getImageData(0, 0, image.width, image.height).data;
            let left = Infinity;
            let right = -1;
            for (let index = 0; index < pixels.length; index += 4) {
              if (Math.max(pixels[index], pixels[index + 1], pixels[index + 2]) > 135) continue;
              const x = (index / 4) % image.width;
              left = Math.min(left, x);
              right = Math.max(right, x);
            }
            return { left, right: image.width - 1 - right, found: right >= 0 };
          }, png.toString('base64'));
          assert.ok(margins.found && margins.left >= 3 && margins.right >= 3, `${label} needs 6px label padding`);
        }
      }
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
      if (!touch) {
        const outline = { x: serverSlot.x + 20, y: serverSlot.y - 76 };
        await checkInk(page, outline, false, true);
        const from = await center(partButton(page, 'Server'));
        const to = await slotCenter(page, serverSlot);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 10 });
        await page.waitForTimeout(60);
        await checkInk(page, outline, true, true);
        await capture(page, 'web-page-drag-highlight.png');
        await page.mouse.up();
      } else {
        await movePart(serverSlot, true);
      }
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
          if (touch) await capture(page, 'web-page-interaction-390.png');
        }
      }

      if (!touch) {
        const active = await page.locator('#scene').screenshot();
        await page.waitForTimeout(650);
        await capture(page, 'web-page-interaction-packet.png');
        await page.waitForTimeout(1450);
        assert.notDeepEqual(await page.locator('#scene').screenshot(), active);
      }
      await checkInk(page, serverToDatabase, true);
      console.log(`${touch ? '390×844 touch' : 'Desktop'} verified web ordering, connector visibility, and the packet finale.`);
    }

    await desktop.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Cook' }).click();
    await checkRoute(desktop, 'Cook', 'Cook · Assemblies');
    await desktop.getByRole('link', { name: /Masala Chai.*Completed/ }).waitFor();
    await desktop.reload();
    await desktop.getByRole('link', { name: /Masala Chai.*Completed/ }).waitFor();
    await desktop.getByRole('link', { name: '← All sections' }).click();
    await desktop.getByRole('link', { name: 'Browse all assemblies', exact: true }).click();
    await desktop.getByRole('link', { name: web.title, exact: false }).click();
    await desktop.waitForURL('**/#web-page-loads');
    await exerciseWeb(desktop, false);
    const webMobile = await open({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    }, '#web-page-loads');
    await exerciseWeb(webMobile, true);
    await desktop.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Systems' }).click();
    await desktop.getByRole('link', { name: /How a Web Page Loads.*Completed/ }).waitFor();
    await desktop.getByRole('link', { name: '← All sections' }).click();
    await desktop.locator('#home-featured').getByRole('link', { name: /Masala Chai.*Completed/ }).click();
    await desktop.getByRole('heading', { name: 'Masala Chai' }).waitFor();
    await checkProgress(desktop, 1);
    assert.equal(await desktop.locator('canvas').count(), 1);
    await Promise.all([desktop.close(), mobile.close(), keyboard.close(), webMobile.close()]);

    async function exerciseWeek(plan, touch) {
      const dimensions = touch ? { width: 390, height: 844 } : { width: 1280, height: 800 };
      const sizeName = touch ? '390' : 'desktop';
      const page = await open({
        viewport: dimensions, hasTouch: touch, isMobile: touch, reducedMotion: touch ? 'reduce' : 'no-preference',
      }, `#${plan.id}`);
      const stepLine = page.locator('#progress');
      await stepLine.getByText(/Step 1 of 7/).waitFor();
      await page.getByRole('heading', { name: 'Weekly plan' }).waitFor();
      const bench = new Map(plan.parts.map((part) => [part.id, partButton(page, part.label)]));
      const remaining = new Map(plan.parts.map((part) => [part.id, part.copies ?? 1]));
      const countText = (count) => `${count} ${count === 1 ? 'copy' : 'copies'} remaining`;
      async function checkBench() {
        for (const [id, count] of remaining) {
          const button = bench.get(id);
          assert.equal(await button.isVisible(), count > 0);
          if (count) assert.equal(await button.getAttribute('aria-description'), countText(count));
        }
      }
      await checkBench();
      const targets = plan.slots.map((slot) => page.getByRole('button', {
        name: new RegExp(`^Step ${slot.order} slot.*${slot.label}$`),
      }));
      const bounds = await Promise.all(targets.map((target) => target.boundingBox()));
      const rows = new Map();
      for (const { x, y, width, height } of bounds) {
        assert.ok(x >= 0 && x + width <= dimensions.width && height >= width);
        rows.set(Math.round(y), (rows.get(Math.round(y)) ?? 0) + 1);
      }
      assert.deepEqual([...rows.values()], touch ? [4, 3] : [7]);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), dimensions.width);

      async function place(index, reject = false) {
        await page.locator('#scene').scrollIntoViewIfNeeded();
        const slot = plan.slots[index];
        const from = await center(bench.get(slot.accepts));
        const to = await center(targets[index]);
        if (!touch) {
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(to.x, to.y, { steps: 10 });
          await page.mouse.up();
        } else if (reject) {
          const input = await page.context().newCDPSession(page);
          await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
          await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
          await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await input.detach();
        } else {
          await page.touchscreen.tap(from.x, from.y);
          await page.touchscreen.tap(to.x, to.y);
        }
      }

      await place(1, true);
      await page.locator('#reason').getByText(plan.slots[1].whyHere, { exact: true }).waitFor();
      await checkBench();
      await page.waitForTimeout(350);

      for (const [index, slot] of plan.slots.entries()) {
        await place(index);
        const next = plan.slots[index + 1];
        const final = plan.parts.find(({ id }) => id === slot.accepts).info;
        await (next ? stepLine.getByText(new RegExp(`Step ${next.order} of 7`)) :
          page.locator('#completion-finale').getByText(final)).waitFor();
        remaining.set(slot.accepts, remaining.get(slot.accepts) - 1);
        await checkBench();
        if (index === 2 && touch && plan !== week) {
          await capture(page, `${plan.id}-mid-${sizeName}.png`);
        }
      }
      assert.equal(await page.locator('.recipe-step[data-state="complete"]').count(), 7);
      assert.equal(await page.locator('.recipe-safety').count(), plan.slots.filter((slot) => slot.accepts !== 'rest').length);
      await page.getByRole('button', { name: 'Start over', exact: true }).click();
      await stepLine.getByText(/Step 1 of 7/).waitFor();
      for (const part of plan.parts) remaining.set(part.id, part.copies ?? 1);
      await checkBench();
      console.log(`${dimensions.width}px verified ${plan.title}, out-of-order rejection, badge counts, and reset.`);
      await page.close();
    }

    for (const plan of [week, fullBody, broSplit]) {
      await exerciseWeek(plan, false);
      await exerciseWeek(plan, true);
    }

    async function exercisePython(touch) {
      const viewport = touch ? { width: 390, height: 844 } : { width: 1280, height: 800 };
      const suffix = touch ? '390' : 'desktop';
      const page = await open({
        viewport, hasTouch: touch, isMobile: touch, reducedMotion: touch ? 'reduce' : 'no-preference',
      }, '#code', () => {
        const animate = Element.prototype.animate;
        Element.prototype.animate = function (...args) {
          if (this.matches('.weave-mark path')) this.setAttribute('data-weave-played', 'true');
          return animate.apply(this, args);
        };
      });
      const seriesTitle = 'Python Fundamentals';
      const seriesTile = page.getByRole('link', { name: 'Python Fundamentals 6 lessons' });
      await seriesTile.waitFor();
      assert.equal(await page.getByRole('link', { name: /Variables and Types/ }).count(), 0);
      const tileMark = seriesTile.locator('.weave-mark');
      assert.equal(await tileMark.getAttribute('aria-hidden'), 'true');
      assert.equal(await tileMark.locator('circle').count(), 20);
      if (!touch) {
        const clearance = await tileMark.evaluate((svg) => {
          const path = svg.querySelector('path');
          const dots = [...svg.querySelectorAll('circle')];
          let minimum = Infinity;
          const length = path.getTotalLength();
          for (let offset = 0; offset <= length; offset++) {
            const point = path.getPointAtLength(offset);
            for (const dot of dots) {
              minimum = Math.min(minimum, Math.hypot(point.x - dot.cx.baseVal.value, point.y - dot.cy.baseVal.value));
            }
          }
          return minimum;
        });
        assert.ok(clearance >= 6, `Weave line must clear each dot, got ${clearance}`);
        if (screenshotDirectory) {
          for (const width of [160, 240, 360]) {
            const standalone = await tileMark.evaluate((svg, width) => {
              const clone = svg.cloneNode(true);
              clone.removeAttribute('class');
              clone.setAttribute('width', width);
              clone.setAttribute('height', width * 170 / 320);
              const dots = [...svg.querySelectorAll('circle')];
              clone.querySelectorAll('circle').forEach((dot, index) => {
                dot.setAttribute('fill', getComputedStyle(dots[index]).fill);
              });
              return new XMLSerializer().serializeToString(clone);
            }, width);
            await writeFile(join(screenshotDirectory, `weave-mark-${width}.svg`), standalone);
          }
        }
        await tileMark.scrollIntoViewIfNeeded();
        await tileMark.locator('path[data-weave-played]').waitFor();
        await page.evaluate(async () => {
          await Promise.all(document.querySelector('#gallery .weave-mark path').getAnimations().map(({ finished }) => finished));
        });
        await capture(page, 'python-series-gallery.png');
        if (screenshotDirectory) await seriesTile.screenshot({
          path: join(screenshotDirectory, 'python-gallery-tile.png'),
        });
        await seriesTile.focus();
        assert.equal(await tileMark.locator('path').evaluate((path) => path.getAnimations().length), 1);
        await seriesTile.hover();
        assert.equal(await tileMark.locator('path').evaluate((path) => path.getAnimations().length), 1);
      } else {
        assert.equal(await tileMark.locator('path').evaluate((path) => path.getAnimations().length), 0);
        assert.equal(await tileMark.locator('path[data-weave-played]').count(), 0);
        assert.equal(await tileMark.locator('path').evaluate((path) => getComputedStyle(path).strokeDasharray), 'none');
      }
      await (touch ? seriesTile.tap() : seriesTile.click());
      await checkRoute(page, seriesTitle, `${seriesTitle} · Assemblies`);
      const lessons = page.locator('#roadmap-lessons');
      assert.deepEqual(await lessons.getByRole('link').evaluateAll((links) => links.map(({ hash }) => hash)),
        [variables, conditionals, loops, functions, exceptions, logging].map(({ id }) => `#${id}`));
      assert.deepEqual(await lessons.locator('.roadmap-node').allTextContents(), ['1', '2', '3', '4', '5', '6']);
      assert.equal(await page.locator('#roadmap-section').textContent(), 'Code');
      assert.equal(await page.locator('#roadmap-description').textContent(), variables.series.description);
      assert.equal(await page.locator('#roadmap-progress-text').textContent(), '0 of 6 complete');
      await lessons.getByText('Start', { exact: true }).waitFor();
      const markBounds = await page.locator('#roadmap-mark .weave-mark').boundingBox();
      const introBounds = await page.locator('.roadmap-intro').boundingBox();
      const previewBounds = await lessons.locator('.gallery-preview').first().boundingBox();
      const detailsBounds = await lessons.locator('.roadmap-details').first().boundingBox();
      const cardHeights = await lessons.locator('.roadmap-lesson').evaluateAll((cards) =>
        cards.map((card) => card.getBoundingClientRect().height));
      assert.ok(cardHeights.every((height) => Math.abs(height - cardHeights[0]) < 1));
      const previewHeight = touch ? 180 : 220;
      const previews = await lessons.locator('.gallery-preview').evaluateAll((frames) =>
        frames.map((frame) => ({ height: getComputedStyle(frame).height, fit: frame.getAttribute('preserveAspectRatio') })));
      assert.ok(previews.every(({ height, fit }) => height === `${previewHeight}px` && fit === 'xMidYMid meet'));
      const portrait = lessons.locator('a[href="#python-conditionals"] .gallery-preview');
      assert.equal(await portrait.getAttribute('viewBox'), thermometer.viewBox.join(' '));
      assert.ok(await portrait.evaluate((svg) => {
        const { x, y, width, height } = svg.viewBox.baseVal;
        const matrix = svg.getScreenCTM();
        const start = new DOMPoint(x, y).matrixTransform(matrix);
        const end = new DOMPoint(x + width, y + height).matrixTransform(matrix);
        const frame = svg.getBoundingClientRect();
        return start.x > frame.left && start.y > frame.top && end.x < frame.right && end.y < frame.bottom &&
          Math.abs((end.x - start.x) / (end.y - start.y) - width / height) < 0.001;
      }));
      if (touch) {
        assert.ok(introBounds.y >= markBounds.y + markBounds.height);
        assert.ok(detailsBounds.y >= previewBounds.y + previewBounds.height);
      } else {
        assert.ok(markBounds.x >= introBounds.x + introBounds.width);
        assert.ok(detailsBounds.x >= previewBounds.x + previewBounds.width);
        await page.locator('#roadmap-mark path[data-weave-played]').waitFor();
        await page.evaluate(async () => {
          await Promise.all(document.querySelector('#roadmap-mark path').getAnimations().map(({ finished }) => finished));
        });
      }
      assert.equal(await page.locator('#roadmap-mark path').evaluate((path) => getComputedStyle(path).strokeDasharray), 'none');
      await capture(page, `python-series-roadmap-${suffix}.png`);
      if (!touch && screenshotDirectory) await page.locator('.roadmap-header').screenshot({
        path: join(screenshotDirectory, 'python-series-header.png'),
      });
      await lessons.getByRole('link', { name: new RegExp(variables.title) }).click();
      await checkRoute(page, variables.title, `${variables.title} · Assemblies`);
      const panel = page.getByRole('region', { name: 'Python', exact: true });
      const region = page.getByRole('region', { name: 'Python code', exact: true });
      const code = region.locator('code');
      const output = page.getByRole('region', { name: 'Output' });
      await panel.waitFor();
      const canvas = await page.locator('canvas').boundingBox();
      const panelBounds = await panel.boundingBox();
      if (touch) {
        assert.ok(canvas.y >= 0 && canvas.y + canvas.height <= viewport.height);
        assert.ok(panelBounds.y >= canvas.y + canvas.height);
      } else {
        assert.ok(panelBounds.x >= canvas.x + canvas.width);
        assert.ok(Math.abs(panelBounds.y - (await page.locator('.stage-card').boundingBox()).y) < 2);
      }
      assert.equal(await output.isVisible(), false);
      assert.equal(await code.count(), 0);
      await region.getByText('Your code appears here as you build.', { exact: true }).waitFor();
      await page.locator('#tutorial-chips').getByText('5 parts', { exact: true }).waitFor();
      const groupLine = `Step 1 of 2 · ${variables.groups['1'].instruction}`;
      await page.locator('#progress').getByText(groupLine, { exact: true }).waitFor();
      for (const slot of variables.slots.filter(({ order }) => order === 1)) {
        await page.locator('#recipe').getByText(slot.whyHere, { exact: true }).waitFor();
      }
      assert.deepEqual(await page.locator('#recipe .recipe-step .method-badge').allTextContents(), ['a', 'b', 'c', 'd', '2']);
      assert.equal(await page.locator('.recipe-parallel-caption .method-badge').textContent(), '1');
      const order = [0, 1, 2, 3];
      for (let index = order.length - 1; index > 0; index--) {
        const swap = Math.floor(Math.random() * (index + 1));
        [order[index], order[swap]] = [order[swap], order[index]];
      }
      if (order.every((value, index) => value === index)) order.reverse();
      const placed = new Set();
      for (const index of [...order, 4]) {
        const slot = variables.slots[index];
        const part = variables.parts.find(({ id }) => id === slot.accepts);
        await page.locator('#scene').scrollIntoViewIfNeeded();
        const from = await center(partButton(page, part.label));
        const target = page.getByRole('button', { name: `Step ${slot.order} slot for ${part.label}, ${slot.label}` });
        const to = await center(target);
        if (touch) {
          await page.touchscreen.tap(from.x, from.y);
          await page.touchscreen.tap(to.x, to.y);
        } else {
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(to.x, to.y, { steps: 10 });
          await page.mouse.up();
        }
        placed.add(index);
        const expectedLines = variables.slots.flatMap(({ code }, i) => placed.has(i) ? code : []);
        await code.getByText(slot.code[0], { exact: true }).waitFor({ timeout: 5000 });
        assert.deepEqual(await code.allTextContents(), expectedLines);
        assert.deepEqual(await region.locator('.code-number').allTextContents(),
          expectedLines.map((_, i) => String(i + 1)));
        if (placed.size === 2) {
          assert.equal(await page.locator('#progress').textContent(), groupLine);
          assert.equal(await region.getByText('Your code appears here as you build.').count(), 0);
          if (!touch) await capture(page, 'python-tutorial-mid-build.png');
          assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '0');
          assert.equal(await page.locator('#recipe .recipe-step[data-state="complete"] .method-badge').count(), 2);
          assert.equal(await page.locator('#recipe .recipe-step[data-state="current"] .method-badge').count(), 2);
          await page.getByText('In any order', { exact: true }).waitFor();
          if (!touch && screenshotDirectory) await page.locator('#recipe').screenshot({
            path: join(screenshotDirectory, 'python-variables-parallel-steps.png'),
          });
        }
      }
      await output.waitFor();
      assert.equal(await output.locator('pre').textContent(), variables.expectedOutput);
      assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '2');
      await verifyCompletion(page, variables, conditionals);
      if (!touch && screenshotDirectory) await page.locator('#completion-panel').screenshot({
        path: join(screenshotDirectory, 'python-completion-panel.png'),
      });
      await capture(page, `tutorial-python-complete-${suffix}.png`);
      const restart = page.getByRole('button', { name: 'Start over', exact: true });
      await restart.click();
      await page.locator('#progress').getByText(/Step 1 of 2/).waitFor();
      assert.equal(await output.isVisible(), false);
      assert.equal(await code.count(), 0);
      await region.getByText('Your code appears here as you build.', { exact: true }).waitFor();
      assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '0');
      await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: seriesTitle }).click();
      await checkRoute(page, seriesTitle, `${seriesTitle} · Assemblies`);
      await page.locator('#roadmap-lessons [aria-label="Completed"]').waitFor();
      assert.equal(await page.locator('#roadmap-progress-text').textContent(), '1 of 6 complete');
      assert.equal(await lessons.locator('.roadmap-node').first().textContent(), '✓');
      await lessons.getByRole('link', { name: /Conditionals.*Continue/ }).waitFor();
      if (!touch) {
        const path = page.locator('#roadmap-mark path[data-weave-played]');
        await path.waitFor();
        await path.evaluate(async (line) => Promise.all(line.getAnimations().map(({ finished }) => finished)));
      }
      await capture(page, `python-six-lesson-roadmap-${suffix}.png`);
      await page.getByRole('link', { name: '← Code' }).click();
      await checkRoute(page, 'Code', 'Code · Assemblies');
      await page.getByRole('link', { name: '← All sections' }).click();
      await checkRoute(page, 'Learn by assembling.', 'Assemblies');

      await page.close();
      console.log(`${viewport.width}px verified Python series routes, layout, canonical code for order ${order.join(',')}, output, and completion.`);
    }

    await exercisePython(false);
    await exercisePython(true);

    async function exerciseStack(lesson, touch, next) {
      const suffix = touch ? '390' : 'desktop';
      const page = await open({
        viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 },
        hasTouch: touch, isMobile: touch, reducedMotion: touch ? 'reduce' : 'no-preference',
      }, `#${lesson.id}`);
      await checkRoute(page, lesson.title, `${lesson.title} · Assemblies`);
      const bench = page.locator('.stack-bench');
      const figure = page.locator('.stack-artwork');
      const stack = page.locator('.stack-slots');
      await bench.waitFor();
      if ([conditionals, exceptions, logging].includes(lesson)) {
        await page.evaluate(() => document.fonts.ready);
        const labelBounds = await figure.locator('svg text').evaluateAll((labels) => labels.map((label) => {
          const rect = label.getBoundingClientRect();
          const frame = label.ownerSVGElement.getBoundingClientRect();
          return { text: label.textContent, height: rect.height, inside: rect.left >= frame.left &&
            rect.top >= frame.top && rect.right <= frame.right && rect.bottom <= frame.bottom };
        }));
        assert.ok(labelBounds.length > 0);
        for (const { text, height, inside } of labelBounds) {
          assert.ok(height >= (touch ? 11 : 13), `${lesson.id} "${text}" is only ${height}px tall`);
          assert.ok(inside, `${lesson.id} "${text}" extends beyond the artwork`);
        }
        console.log(`${lesson.title} ${suffix}: smallest artwork label ${Math.min(...labelBounds.map(({ height }) => height)).toFixed(1)}px.`);
      }
      const figureBounds = await figure.boundingBox();
      const slotsBounds = await stack.boundingBox();
      const scrollable = await bench.evaluate((el) => el.scrollWidth > el.clientWidth);
      if (touch) {
        assert.ok(figureBounds.y + figureBounds.height <= slotsBounds.y);
        assert.equal(scrollable, true);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
        const benchBounds = await bench.boundingBox();
        console.log(`390×844 ${lesson.title} bench runs from y=${Math.round(benchBounds.y)} to ${Math.round(benchBounds.y + benchBounds.height)} before scrolling.`);
      } else {
        assert.ok(slotsBounds.x + slotsBounds.width <= figureBounds.x);
        assert.equal(scrollable, false);
      }
      const revealed = () => figure.locator('[data-revealed]').evaluateAll((nodes) => nodes.map((node) => node.dataset.layer));
      const shot = async (selector, stage) => {
        if (screenshotDirectory) await page.locator(selector).screenshot({
          path: join(screenshotDirectory, `${lesson.id}-${stage}-${suffix}.png`),
          animations: 'disabled',
        });
      };
      assert.deepEqual(await revealed(), []);
      await shot('.stage-card', 'empty');
      const activate = (button) => touch ? button.tap() : button.click();
      const part = (label) => bench.getByRole('button', { name: partName(label) });
      const target = (label, order) => stack.getByRole('button', { name: `Step ${order} slot for ${label}` });
      async function assertNoLigatures(locator) {
        const style = await locator.evaluate((element) => {
          const style = getComputedStyle(element);
          return [style.fontVariantLigatures, style.fontFeatureSettings];
        });
        assert.equal(style[0], 'none');
        assert.match(style[1], /"liga" 0/);
        assert.match(style[1], /"calt" 0/);
      }
      const repeats = lesson.parts.filter(({ copies }) => copies > 1);
      for (const { label } of repeats) {
        await part(label).getByText('x2', { exact: true }).waitFor();
        assert.equal(await part(label).getAttribute('aria-description'), '2 copies remaining');
      }
      await assertNoLigatures(part(lesson.parts[0].label));
      const partsById = new Map(lesson.parts.map((entry) => [entry.id, entry]));
      const second = partsById.get(lesson.slots[1].accepts).label;
      await activate(part(second));
      await activate(target(second, 2));
      await page.locator('#reason').getByText(lesson.slots[1].whyHere, { exact: true }).waitFor();
      assert.deepEqual(await revealed(), []);
      await activate(part(second));
      const layers = new Set();
      const remaining = new Map(lesson.parts.map(({ id, copies }) => [id, copies]));
      for (const [index, slot] of lesson.slots.entries()) {
        const label = partsById.get(slot.accepts).label;
        if (!touch && index === 0) {
          await part(label).press('Enter');
          await target(label, slot.order).press('Enter');
        } else if (!touch && index === 1) {
          await part(label).dragTo(target(label, slot.order));
        } else {
          await activate(part(label));
          await activate(target(label, slot.order));
        }
        assert.equal(await target(label, slot.order).isDisabled(), true);
        await assertNoLigatures(target(label, slot.order));
        remaining.set(slot.accepts, remaining.get(slot.accepts) - 1);
        if (repeats.some(({ id }) => id === slot.accepts)) {
          assert.equal(await part(label).locator('.stack-copy-count').isVisible(), false);
          if (remaining.get(slot.accepts) === 1) {
            assert.equal(await part(label).getAttribute('aria-description'), '1 copy remaining');
            assert.equal(await part(label).isVisible(), true);
          } else {
            assert.equal(await part(label).isVisible(), false);
          }
        }
        for (const id of slot.reveal ?? []) layers.add(id);
        if (index === lesson.slots.length - 1) for (const id of lesson.finale.layers) layers.add(id);
        assert.deepEqual((await revealed()).sort(), [...layers].sort());
        if (lesson === logging && index === 0) {
          const lines = page.locator('.code-line');
          assert.equal(await lines.count(), slot.code.length);
          assert.equal(await lines.nth(2).locator('.code-number').textContent(), '3');
          assert.equal(await lines.nth(2).locator('code').textContent(), '');
          assert.equal(await lines.nth(3).locator('.code-number').textContent(), '4');
          assert.equal(await lines.nth(3).locator('code').textContent(), 'logging.basicConfig(');
          const empty = await lines.nth(2).boundingBox();
          const basicConfig = await lines.nth(3).boundingBox();
          assert.ok(empty.height > 0 && basicConfig.y >= empty.y + empty.height - 1);
        }
        if (lesson === conditionals && index === 0) {
          await figure.getByText('30', { exact: true }).waitFor();
          for (const zone of ['Hot', 'Warm', 'Cool']) await figure.getByText(zone, { exact: true }).waitFor();
        }
        if (lesson === loops && index === 3) {
          const line = page.locator('.code-line').nth(3);
          const code = line.locator('code');
          assert.ok((await code.textContent()).includes('<='));
          await assertNoLigatures(code);
          const widths = await code.evaluate((element) => {
            const tokens = [...element.children];
            const index = tokens.findIndex((token, offset) => token.textContent === '<' && tokens[offset + 1]?.textContent === '=');
            return tokens.slice(index, index + 2).map((token) => {
              const { x, width } = token.getBoundingClientRect();
              return { x, width };
            });
          });
          assert.equal(widths.length, 2);
          assert.ok(widths[0].width > 0 && widths[1].width > 0 && widths[1].x > widths[0].x);
          await shot('.code-line:nth-child(4)', 'line-4');
          await shot('.stage-card', 'diamond');
        }
        const mid = lesson === loops || lesson === functions ? 4 : 3;
        if (index === mid) {
          await shot('#assembly-workspace', 'mid-build');
        }
      }
      const output = page.getByRole('region', { name: 'Output' });
      assert.equal(await output.locator('pre').textContent(), lesson.expectedOutput);
      await assertNoLigatures(output.locator('pre'));
      const animations = await figure.locator(`[data-layer="${lesson.finale.layers[0]}"]`)
        .evaluate((group) => group.getAnimations({ subtree: true }).length);
      assert.equal(animations > 0, !touch);
      await figure.evaluate(async (node) => Promise.all(node.getAnimations({ subtree: true }).map(({ finished }) => finished)));
      await shot('#assembly-workspace', 'complete');
      const nextLink = page.getByRole('link', { name: /^Next lesson/ });
      if (next) assert.equal(await nextLink.getAttribute('href'), `#${next.id}`);
      else assert.equal(await nextLink.count(), 0);
      if (lesson === logging) {
        assert.equal(await page.getByRole('link', { name: 'Next series: Python: Working with Data' }).getAttribute('href'), '#python-data');
      }
      if (lesson.variants?.length) {
        const panel = page.getByRole('region', { name: 'Try changing it' });
        const original = panel.getByRole('button', { name: 'Original', exact: true });
        await original.waitFor();
        assert.equal(await original.getAttribute('aria-pressed'), 'true');
        const layerOpacities = () => figure.locator('[data-layer]').evaluateAll((layers) =>
          Object.fromEntries(layers.map((layer) => [layer.dataset.layer, Number(getComputedStyle(layer).opacity)])));
        const originalOpacity = await layerOpacities();
        const code = page.locator('.code-lines code');
        const originalCode = await code.allTextContents();
        const edited = page.locator('.code-line.code-edited');
        for (const variant of lesson.variants) {
          const choice = panel.getByRole('button', { name: variant.label, exact: true });
          await activate(choice);
          assert.equal(await choice.getAttribute('aria-pressed'), 'true');
          assert.equal(await original.getAttribute('aria-pressed'), 'false');
          await panel.locator('[aria-live="polite"]').getByText('Output updated', { exact: true }).waitFor();
          assert.equal(await output.locator('pre').textContent(), variant.expectedOutput);
          assert.equal(await page.locator('#completion-finale').isVisible(), false);
          assert.equal(await panel.locator('.variant-description').textContent(), variant.description);
          assert.deepEqual(await edited.locator('code').allTextContents(),
            lesson.slots.flatMap(({ id, code }) => (variant.changes[id] ?? [])
              .filter((line, index) => line !== code[index])));
          assert.ok((await edited.locator('.code-edited-label').allTextContents()).every((label) => label === 'edited'));
          const note = output.locator('.code-error-note');
          assert.equal(await note.isVisible(), !!variant.expectError);
          if (variant.expectError) assert.equal(await note.textContent(), variant.errorNote);
          if (touch) assert.equal(await figure.evaluate((node) => node.getAnimations({ subtree: true }).length), 0);
          await figure.evaluate(async (node) => Promise.all(node.getAnimations({ subtree: true }).map(({ finished }) => finished)));
          const opacity = await layerOpacities();
          for (const id of variant.show) assert.ok(opacity[id] > 0);
          for (const id of variant.hide) assert.equal(opacity[id], 0);
          if (['temperature-40', 'division-by-zero', 'level-error'].includes(variant.id)) {
            await shot('#assembly-page', `variant-${variant.id}`);
          }
          await activate(original);
          assert.equal(await original.getAttribute('aria-pressed'), 'true');
          assert.equal(await choice.getAttribute('aria-pressed'), 'false');
          assert.equal(await output.locator('pre').textContent(), lesson.expectedOutput);
          assert.equal(await page.locator('#completion-finale').isVisible(), true);
          assert.equal(await note.isVisible(), false);
          assert.equal(await edited.count(), 0);
          assert.deepEqual(await code.allTextContents(), originalCode);
          await figure.evaluate(async (node) => Promise.all(node.getAnimations({ subtree: true }).map(({ finished }) => finished)));
          assert.deepEqual(await layerOpacities(), originalOpacity);
        }
        await activate(panel.getByRole('button', { name: lesson.variants[0].label, exact: true }));
      }
      await page.getByRole('button', { name: 'Start over', exact: true }).click();
      assert.deepEqual(await revealed(), []);
      assert.equal(await page.locator('#variants-panel').isVisible(), false);
      if (lesson.variants?.length) assert.equal(await page.locator('#variants-panel button').first()
        .getAttribute('aria-pressed'), 'true');
      for (const { label } of repeats) await part(label).getByText('x2', { exact: true }).waitFor();
      await page.close();
      console.log(`${suffix} verified ${lesson.title} order, block selection, staged artwork, finale, output, and reset.`);
    }
    for (const [lesson, next] of [[conditionals, loops], [loops, functions], [functions, exceptions],
      [exceptions, logging], [logging, undefined]]) {
      await exerciseStack(lesson, false, next);
      await exerciseStack(lesson, true, next);
    }

    async function exercisePythonData(touch) {
      const width = touch ? 390 : 1280;
      const page = await open({ viewport: { width, height: 844 }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' }, '#code');
      const activate = (locator) => touch ? locator.tap() : locator.click();
      await checkRoute(page, 'Code', 'Code · Assemblies');
      const grid = page.locator('#gallery-grid');
      assert.deepEqual(await grid.locator('a').evaluateAll((links) => links.map(({ hash }) => hash)),
        ['#python-fundamentals', '#python-data']);
      await activate(grid.getByRole('link', { name: 'Python: Working with Data 5 lessons' }));
      await checkRoute(page, strings.series.title, `${strings.series.title} · Assemblies`);
      await page.locator('#roadmap-mark .data-boxes-mark').waitFor();
      assert.deepEqual(await page.locator('#roadmap-lessons a').evaluateAll((links) => links.map(({ hash }) => hash)),
        dataLessons.map(({ id }) => `#${id}`));
      const miniatures = page.locator('#roadmap-lessons .data-picture-mini');
      assert.deepEqual(await miniatures.evaluateAll((pictures) => pictures.map((picture) => ({
        step: Number(picture.dataset.pictureStep), width: picture.offsetWidth,
        animations: picture.getAnimations({ subtree: true }).length,
      }))), dataLessons.map(({ slots }) => ({ step: slots.length, width: 120, animations: 0 })));
      await activate(page.locator(`#roadmap-lessons a[href="#${strings.id}"]`));
      for (const [index, lesson] of dataLessons.entries()) {
        await checkRoute(page, lesson.title, `${lesson.title} · Assemblies`);
        const bench = page.getByRole('group', { name: 'Code blocks on the bench' });
        const picture = page.getByRole('group', { name: 'Data picture' });
        for (const slot of lesson.slots) {
          const part = lesson.parts.find(({ id }) => id === slot.accepts);
          await activate(bench.getByRole('button', { name: partName(part.label) }));
          await activate(page.getByRole('button', { name: `Step ${slot.order} slot for ${part.label}` }));
          assert.equal(await picture.getAttribute('data-picture-step'), String(slot.order));
          assert.deepEqual(JSON.parse(await picture.getAttribute('data-picture-value')), lesson.dataPicture.frames[slot.order - 1].value);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        }
        await page.getByRole('heading', { name: 'Assembly complete' }).waitFor();
        const output = page.getByRole('region', { name: 'Output' }).locator('pre');
        assert.equal(await output.textContent(), lesson.expectedOutput);
        const checkType = async () => {
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
          const sizing = await picture.evaluate((element, narrow) => ({
            ratio: element.offsetWidth / (narrow ? element.closest('.data-stack').clientWidth : element.parentElement.clientWidth),
            height: element.offsetHeight,
            overflow: element.scrollWidth - element.clientWidth,
          }), touch);
          assert.ok(sizing.ratio >= (touch ? 0.8 : 0.6));
          assert.ok(touch || sizing.height >= 240);
          assert.equal(sizing.overflow, 0);
          assert.equal(await page.locator('.data-stack .stack-slots button').evaluateAll((buttons) =>
            buttons.every((button) => button.getBoundingClientRect().height >= 44)), true);
          assert.equal(await picture.locator('.picture-cell, .picture-file, .picture-ghost, .picture-folder').evaluateAll((cells) =>
            cells.every((cell) => {
              const { width, height } = cell.getBoundingClientRect();
              return width >= 40 && height >= 44;
            })), true);
          assert.equal(await page.locator('#assembly-workspace').evaluate((workspace) => {
            const walker = document.createTreeWalker(workspace, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
              const node = walker.currentNode;
              const parent = node.parentElement;
              if (!node.textContent.trim() || parent.closest('svg, .sr-only, [hidden]') || !parent.getClientRects().length) continue;
              if (parseFloat(getComputedStyle(parent).fontSize) < 12) return false;
            }
            return true;
          }), true);
          const labels = picture.locator('p, span, strong, div').filter({ visible: true });
          assert.ok(await labels.count() > 0);
          assert.equal(await labels.evaluateAll((nodes, minimum) => nodes.every((label) =>
            parseFloat(getComputedStyle(label).fontSize) >= (label.matches('.picture-index') ? 12 : minimum)), touch ? 14 : 16), true);
          assert.equal(await page.locator('.code-line code').evaluateAll((nodes) =>
            nodes.every((code) => getComputedStyle(code).whiteSpace === 'pre')), true);
        };
        await checkType();
        if (lesson === strings) {
          assert.equal((await picture.locator('.picture-tag .picture-cell').allTextContents()).join(''), 'PIXEL-CAFE');
          assert.match(await picture.locator('.picture-raw').textContent(), /  pixel cafe  /);
        }
        const variant = lesson.variants[0];
        await activate(page.getByRole('button', { name: variant.label, exact: true }));
        assert.equal(await output.textContent(), variant.expectedOutput);
        assert.deepEqual(JSON.parse(await picture.getAttribute('data-picture-value')), variant.pictureValues.at(-1));
        assert.ok(await page.locator('.code-edited').count() > 0);
        await checkType();
        await activate(page.getByRole('button', { name: 'Original', exact: true }));
        assert.equal(await output.textContent(), lesson.expectedOutput);
        assert.equal(await page.locator('.code-edited').count(), 0);
        if (!index) {
          await page.getByRole('navigation', { name: 'Breadcrumb' })
            .getByRole('link', { name: strings.series.title }).click();
          const finished = page.locator(`#roadmap-lessons a[href="#${strings.id}"]`);
          await finished.locator('.roadmap-status[aria-label="Completed"]').waitFor();
          assert.equal(await finished.locator('.picture-tag').count(), 1);
          await page.getByRole('link', { name: 'Assemblies', exact: true }).click();
          await activate(page.locator('#continue-strip').getByRole('link', { name: 'Continue: Lists' }));
        } else if (lesson === fileHandling) {
          assert.equal(await page.locator('.code-note a').getAttribute('href'), '#python-exceptions');
          assert.equal(await page.locator('#completion-next').isVisible(), false);
          if (touch) assert.ok(await page.locator('.code-lines').evaluate((block) => block.scrollWidth > block.clientWidth));
        } else {
          await activate(page.getByRole('link', { name: `Next lesson: ${dataLessons[index + 1].title}` }));
        }
        console.log(`${width}×844 verified ${lesson.title} placement, output, layout and variant.`);
      }
      await page.close();
    }
    await exercisePythonData(true);
    await exercisePythonData(false);

    for (const session of sessions) {
      const page = await open({
        viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
      }, `#${session.id}`);
      await checkRoute(page, session.title, `${session.title} · Assemblies`);
      await page.locator('.recipe-safety').getByText(/Stop if you feel pain/).waitFor();
      const stage = page.locator('.session-timeline');
      const bench = stage.getByRole('group', { name: 'Session blocks on the bench' });
      const checkFigures = async (tiles) => {
        assert.deepEqual(await tiles.evaluateAll((buttons) => buttons.map((button) => {
          const svg = button.querySelector('svg');
          const name = button.querySelector('.session-part-name');
          if (!svg || !name) return false;
          const figure = svg.getBoundingClientRect();
          return figure.width === 56 && figure.height === 56 &&
            figure.bottom <= name.getBoundingClientRect().top;
        })), Array(await tiles.count()).fill(true));
        assert.equal(await tiles.evaluateAll((buttons) =>
          new Set(buttons.map((button) => button.getBoundingClientRect().height)).size), 1);
      };
      const checkTileText = async () => {
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
        assert.deepEqual(await stage.locator('button:visible').evaluateAll((tiles) => tiles.flatMap((tile) => {
          const bounds = tile.getBoundingClientRect();
          const walker = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT);
          const failures = [];
          while (walker.nextNode()) {
            const text = walker.currentNode;
            const range = document.createRange();
            range.selectNodeContents(text);
            const size = parseFloat(getComputedStyle(text.parentElement).fontSize);
            const minimum = text.parentElement.matches('.stack-copy-count, .interval-duration') ? 12 : 14;
            if (size < minimum || [...range.getClientRects()].some((box) => (
              box.left < bounds.left - 1 || box.right > bounds.right + 1 ||
              box.top < bounds.top - 1 || box.bottom > bounds.bottom + 1
            ))) failures.push(text.textContent);
          }
          return failures;
        })), []);
      };
      await checkTileText();
      await checkFigures(bench.getByRole('button'));
      if (screenshotDirectory) {
        await bench.screenshot({ path: join(screenshotDirectory, `${session.id}-tray-390.png`) });
      }
      if (session === cardio) {
        const strip = stage.getByRole('group', { name: 'Interval strip' });
        const blocks = strip.getByRole('button');
        const geometry = await blocks.evaluateAll((buttons) => buttons.map((button) => {
          const { left, right, width } = button.getBoundingClientRect();
          return { left, right, width, fill: getComputedStyle(button).backgroundColor };
        }));
        const totalWidth = geometry.at(-1).right - geometry[0].left;
        const minutes = session.slots.reduce((sum, slot) => sum + slot.recipe.minutes, 0);
        assert.equal(geometry.length, session.slots.length);
        geometry.forEach(({ width, left, right }, index) => {
          assert.ok(width >= 6 && left >= 0 && right <= 390);
          assert.ok(Math.abs(width - totalWidth * session.slots[index].recipe.minutes / minutes) < 1);
          if (index > 0) assert.equal(left, geometry[index - 1].right);
        });
        assert.deepEqual(geometry.slice(0, 3).map(({ fill }) => fill),
          ['rgb(222, 215, 202)', 'rgb(35, 96, 83)', 'rgb(213, 233, 223)']);
        assert.deepEqual(await strip.locator('.interval-duration').allTextContents(), ['5 min', '5 min']);
        assert.deepEqual(await bench.locator('.stack-copy-count').allTextContents(), ['x8', 'x7']);
        if (screenshotDirectory) await strip.screenshot({ path: join(screenshotDirectory, 'cardio-strip-390.png') });
      }
      await page.getByRole('button', { name: 'Sources', exact: true }).tap();
      const sources = page.getByRole('dialog', { name: 'Training sources' });
      assert.equal(await sources.getByRole('link').count(), session.sources.length);
      await page.keyboard.press('Escape');
      await sources.waitFor({ state: 'hidden' });
      const timedSlots = session.slots.filter((slot) => slot.recipe.minutes);
      assert.equal(await page.getByRole('timer').count(), timedSlots.length);
      const firstTimed = timedSlots[0];
      const row = page.locator('.recipe-step').nth(firstTimed.order - 1);
      const timer = row.getByRole('timer');
      const initialTime = await timer.textContent();
      await row.getByRole('button', { name: /^Start / }).tap();
      await page.waitForFunction(({ order, initial }) => {
        const chip = document.querySelectorAll('.recipe-step')[order - 1].querySelector('[role="timer"]');
        return chip.textContent !== initial;
      }, { order: firstTimed.order, initial: initialTime });
      await row.getByRole('button', { name: /^Pause / }).tap();
      await row.getByRole('button', { name: /^Resume / }).tap();
      await row.getByRole('button', { name: /^Pause / }).waitFor();
      await row.getByRole('button', { name: `Reset timer for step ${firstTimed.order}` }).tap();
      await row.getByRole('button', { name: /^Start / }).waitFor();
      assert.equal(await timer.textContent(), initialTime);
      for (const slot of session.slots) {
        const part = session.parts.find(({ id }) => id === slot.accepts);
        await bench.getByRole('button', { name: partName(part.label) }).tap();
        await stage.getByRole('button', { name: `Step ${slot.order} slot for ${part.label}` }).tap();
      }
      await page.locator('#completion-panel').waitFor();
      assert.equal(await page.locator('#completion-idea span').textContent(), session.keyIdea);
      await page.getByRole('button', { name: 'Share', exact: true }).waitFor();
      assert.equal(await page.locator('#completion-next').getAttribute('href'), `#${session.nextLesson}`);
      assert.equal(await page.getByRole('timer').count(), timedSlots.length);
      await checkTileText();
      if (session !== cardio) await checkFigures(stage.locator('.stack-slots button'));
      await page.close();
      console.log(`390×844 touch verified ${session.title}, including completion, tile fit, sources, and timer controls.`);
    }

    for (const lesson of systems) {
      const page = await open({
        viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
      }, `#${lesson.id}`);
      await checkRoute(page, lesson.title, `${lesson.title} · Assemblies`);
      const stage = page.locator('#scene');
      await stage.getByRole('button', { name: partName(lesson.parts[0].label) }).waitFor();
      const slotBounds = await stage.getByRole('button', { name: /Step \d+ slot for/ }).evaluateAll((buttons) =>
        buttons.map((button) => button.getBoundingClientRect().toJSON()));
      for (const [index, slot] of slotBounds.entries()) {
        assert.ok(slot.height >= 44);
        for (const other of slotBounds.slice(index + 1)) {
          assert.ok(other.left - slot.right >= 7.9 || slot.left - other.right >= 7.9 ||
            other.top - slot.bottom >= 7.9 || slot.top - other.bottom >= 7.9);
        }
      }
      const checkText = async () => {
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
        assert.deepEqual(await stage.locator('button:visible, .diagram-lanes span').evaluateAll((tiles) => tiles.flatMap((tile) => {
          const bounds = tile.getBoundingClientRect();
          const walker = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT);
          const problems = [];
          while (walker.nextNode()) {
            const text = walker.currentNode;
            if (!text.textContent.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(text);
            const parent = text.parentElement;
            const minimum = parent.matches('code, small, .diagram-lanes span') ? 12 : 14;
            if (parseFloat(getComputedStyle(parent).fontSize) < minimum ||
                [...range.getClientRects()].some((box) => box.left < bounds.left - 1 ||
                  box.right > bounds.right + 1 || box.top < bounds.top - 1 || box.bottom > bounds.bottom + 1)) {
              problems.push(text.textContent);
            }
          }
          return problems;
        })), []);
      };
      await checkText();
      if (lesson === git) assert.deepEqual(await stage.locator('.command-chip').allTextContents(),
        lesson.parts.flatMap(({ command }) => command ? [command] : []));
      await page.getByRole('button', { name: 'Sources', exact: true }).tap();
      const sources = page.getByRole('dialog', { name: 'Learning sources' });
      assert.equal(await sources.getByRole('link').count(), lesson.sources.length);
      await page.keyboard.press('Escape');
      for (const [index, slot] of lesson.slots.entries()) {
        const part = lesson.parts.find(({ id }) => id === slot.accepts);
        await stage.getByRole('button', { name: partName(part.label) }).tap();
        const target = stage.getByRole('button', { name: `Step ${slot.order} slot for ${part.label}` });
        if (lesson.diagram) {
          await target.scrollIntoViewIfNeeded();
          const { x, y } = await center(target);
          await page.touchscreen.tap(x, y);
        } else await target.tap();
        if (index === lesson.slots.length - 1) await page.locator('#completion-panel').waitFor();
        else await page.locator('#progress').getByText(new RegExp(`Step ${index + 2} of`)).waitFor();
        assert.equal(await target.isDisabled(), true);
        await checkText();
      }
      assert.equal(await page.locator('#completion-idea span').textContent(), lesson.keyIdea);
      await page.getByRole('button', { name: 'Share', exact: true }).waitFor();
      if (lesson.nextLesson) assert.equal(await page.locator('#completion-next').getAttribute('href'), `#${lesson.nextLesson}`);
      if (lesson.diagram) await stage.locator('canvas[data-finale-state="complete"]').waitFor();
      if (screenshotDirectory) await capture(page, `${lesson.id}-complete-390.png`);
      await page.locator('#completion-back').tap();
      await checkRoute(page, 'Systems', 'Systems · Assemblies');
      assert.equal(await page.locator('#gallery-grid a').count(), 4);
      await page.getByRole('link', { name: '← All sections' }).tap();
      if (lesson.nextLesson) {
        await page.locator(`#continue-strip a[href="#${lesson.nextLesson}"]`).waitFor();
      }
      await page.goto(url + `#${lesson.id}`);
      await checkRoute(page, lesson.title, `${lesson.title} · Assemblies`);
      const first = stage.getByRole('button', { name: partName(lesson.parts[0].label) });
      const firstSlot = stage.getByRole('button', { name: `Step 1 slot for ${lesson.parts[0].label}` });
      await first.scrollIntoViewIfNeeded();
      const from = await center(first);
      const to = await center(firstSlot);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
      await page.locator('#progress').getByText(/Step 2 of/).waitFor();
      await page.close();
      console.log(`390×844 touch verified ${lesson.title}, including completion, drag, tile fit, sources and Systems discovery.`);
    }

    for (const reducedMotion of ['reduce', 'no-preference']) {
      const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion }, '#machines');
      await checkRoute(page, 'Machines', 'Machines · Assemblies');
      assert.equal(await page.locator('#gallery-grid a').count(), 5);
      await page.locator(`#gallery-grid a[href="#${engine.id}"]`).click();
      await checkRoute(page, engine.title, `${engine.title} · Assemblies`);
      const stage = page.locator('.exploded-stage');
      const controls = page.getByRole('region', { name: 'Engine strokes' });
      const tray = page.getByRole('group', { name: 'Engine parts' });
      await tray.getByRole('button').first().waitFor();
      const targets = await stage.locator('button').evaluateAll((buttons) =>
        buttons.map((button) => button.getBoundingClientRect().toJSON()));
      for (const [i, target] of targets.entries()) {
        assert.ok(target.height >= 44);
        for (const other of targets.slice(i + 1)) {
          assert.ok(other.left - target.right >= 8 || target.left - other.right >= 8 ||
            other.top - target.bottom >= 8 || target.top - other.bottom >= 8);
        }
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      assert.equal(await page.locator('.exploded-layout button').evaluateAll((buttons) =>
        buttons.every((button) => parseFloat(getComputedStyle(button).fontSize) >= 12)), true);
      await tray.getByRole('button', { name: 'Crankshaft' }).tap();
      await stage.getByRole('button', { name: /slot for Piston/ }).tap();
      await page.locator('#reason').getByText(/.+/).waitFor();
      for (const [index, part] of engine.parts.entries()) {
        if (await tray.getByRole('button', { name: partName(part.label) }).getAttribute('aria-pressed') !== 'true') {
          await tray.getByRole('button', { name: partName(part.label) }).tap();
        }
        await stage.getByRole('button', { name: `Step ${index + 1} slot for ${part.label}` }).tap();
        if (index === 0) {
          await page.getByRole('link', { name: 'Assemblies', exact: true }).click();
          const resume = page.locator('#continue-strip').getByRole('link', { name: /Four-Stroke Engine/ });
          await resume.click();
          await tray.getByRole('button', { name: 'Connecting rod' }).waitFor();
          assert.equal(await stage.getByRole('button', { name: /slot for Crankshaft/ }).isDisabled(), true);
        }
      }
      await stage.locator('svg').waitFor();
      await page.locator('.exploded-stage[data-assembled="true"]').waitFor();
      const playback = controls.getByRole('button', { name: /Play|Pause/ });
      if (reducedMotion === 'reduce') assert.equal(await playback.isVisible(), false);
      else {
        await controls.getByRole('button', { name: 'Pause' }).tap();
        await controls.getByRole('button', { name: 'Play' }).tap();
        const rotation = await stage.getAttribute('data-rotation');
        await page.waitForFunction((previous) => document.querySelector('.exploded-stage').dataset.rotation !== previous, rotation);
        await controls.getByRole('button', { name: 'Pause' }).tap();
      }
      for (const { stroke, intake, exhaust, direction, spark, gas } of engine.exploded.strokes) {
        await controls.getByRole('button', { name: new RegExp(`^${stroke}$`, 'i') }).tap();
        for (const [name, value] of Object.entries({ stroke, intake, exhaust, piston: direction, spark: spark ? 'on' : 'off', gas })) {
          assert.equal(await stage.getAttribute(`data-${name}`), value);
        }
      }
      const rotation = await stage.getAttribute('data-rotation');
      await page.waitForTimeout(350);
      assert.equal(await stage.getAttribute('data-rotation'), rotation);
      await page.locator('#completion-idea').getByText(engine.keyIdea, { exact: true }).waitFor();
      assert.equal(await page.getByRole('link', { name: 'Next lesson: Hydraulic Disc Brake' }).getAttribute('href'), '#hydraulic-disc-brake');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      if (screenshotDirectory) await capture(page, `engine-complete-${reducedMotion}.png`);
      if (reducedMotion === 'reduce') {
        await page.getByRole('button', { name: 'Start over' }).tap();
        const crank = tray.getByRole('button', { name: 'Crankshaft' });
        await stage.evaluate((element) => element.scrollIntoView({ block: 'start' }));
        const from = await center(crank);
        const to = await center(stage.getByRole('button', { name: /slot for Crankshaft/ }));
        assert.ok(from.y >= 0 && from.y < 844 && to.y >= 0 && to.y < 844);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
        await page.locator('#progress').getByText(/Step 2 of/).waitFor();
      }
      await page.close();
      console.log(`390×844 verified the engine build, Continue, stroke states, and ${reducedMotion} playback.`);
    }

    for (const reducedMotion of ['reduce', 'no-preference']) {
      const page = await open({
        viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion,
      }, `#${brake.id}`, () => localStorage.setItem('assemblies.completed', '["four-stroke-engine"]'));
      await checkRoute(page, brake.title, `${brake.title} · Assemblies`);
      await page.getByRole('link', { name: 'Assemblies', exact: true }).click();
      await page.locator('#continue-strip').getByRole('link', { name: 'Continue: Hydraulic Disc Brake' }).tap();
      const stage = page.locator('.exploded-stage');
      const tray = page.getByRole('group', { name: 'Brake parts' });
      await tray.getByRole('button').first().waitFor();
      const ghosts = await stage.locator('button').evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().toJSON()));
      assert.equal(ghosts.length, brake.parts.length);
      for (const [index, slot] of ghosts.entries()) {
        assert.ok(slot.height >= 44);
        for (const other of ghosts.slice(index + 1)) {
          assert.ok(other.left - slot.right >= 8 || slot.left - other.right >= 8 ||
            other.top - slot.bottom >= 8 || slot.top - other.bottom >= 8);
        }
      }
      for (const slot of brake.slots) {
        const part = brake.parts.find(({ id }) => id === slot.accepts);
        if (slot.order === 6) {
          const hint = page.locator('#progress');
          await hint.getByText(/Fit the lever and master cylinder/).waitFor();
          assert.doesNotMatch(await hint.textContent(), /brake hose/i);
        }
        await tray.getByRole('button', { name: partName(part.label) }).tap();
        await stage.getByRole('button', { name: `Step ${slot.order} slot for ${part.label}` }).tap();
      }
      await page.locator('.exploded-stage[data-assembled="true"]').waitFor();
      const controls = page.getByRole('region', { name: 'Brake cycle' });
      if (reducedMotion === 'reduce') assert.equal(await controls.getByRole('button', { name: /Play|Pause/ }).count(), 0);
      else await controls.getByRole('button', { name: 'Pause' }).tap();
      for (const frame of brake.exploded.brakeFrames) {
        await controls.getByRole('button', { name: frame.label, exact: true }).tap();
        assert.equal(await stage.getAttribute('data-brake-frame'), frame.label);
        for (const [attr, value] of Object.entries({ lever: frame.lever, pressure: frame.pressure,
          piston: frame.piston, 'pad-gap': frame.padGap, 'rotor-speed': frame.rotorSpeed })) {
          assert.equal(await stage.getAttribute(`data-${attr}`), String(value));
        }
        assert.equal(await stage.locator('.brake-pressure').evaluate((path) => Number(getComputedStyle(path).opacity)), frame.pressure);
      }
      if (reducedMotion === 'no-preference') {
        const angle = await stage.getAttribute('data-rotation');
        await controls.getByRole('button', { name: 'Play' }).tap();
        await page.waitForFunction((before) => document.querySelector('.exploded-stage').dataset.rotation !== before, angle);
        await controls.getByRole('button', { name: 'Pause' }).tap();
      }
      const pausedAngle = await stage.getAttribute('data-rotation');
      await page.waitForTimeout(350);
      assert.equal(await stage.getAttribute('data-rotation'), pausedAngle);
      await page.locator('#completion-idea').getByText(brake.keyIdea, { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      assert.equal(await page.locator('.exploded-layout button, .stroke-controls p').evaluateAll((nodes) =>
        nodes.every((node) => parseFloat(getComputedStyle(node).fontSize) >= 12)), true);
      if (screenshotDirectory) await capture(page, `brake-complete-${reducedMotion}.png`);
      await page.close();
      console.log(`390×844 verified brake placement, all frames, and ${reducedMotion} playback.`);
    }

    for (const [index, lesson] of [turbojet, refrigerator, motor].entries()) {
      for (const reducedMotion of ['reduce', 'no-preference']) {
        const previous = [brake, turbojet, refrigerator][index];
        const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion },
          '');
        await page.evaluate((id) => localStorage.setItem('assemblies.completed', JSON.stringify([id])), previous.id);
        await page.reload();
        await page.getByRole('link', { name: 'Continue: ' + lesson.title }).tap();
        await checkRoute(page, lesson.title, lesson.title + ' · Assemblies');
        const stage = page.locator('.exploded-stage');
        const tray = page.getByRole('group', { name: lesson.title + ' parts' });
        const controls = page.getByRole('region', { name: lesson.title + ' cycle' });
        await tray.getByRole('button').first().waitFor();
        const targets = await stage.locator('button').evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON()));
        for (const [position, target] of targets.entries()) {
          assert.ok(target.height >= 44);
          for (const other of targets.slice(position + 1)) {
            assert.ok(other.left >= target.right || target.left >= other.right || other.top >= target.bottom || target.top >= other.bottom);
          }
        }
        if (lesson === motor) {
          const endpoints = await stage.locator('.engine-leader').evaluateAll((lines) =>
            lines.map((line) => [Number(line.getAttribute('x2')), Number(line.getAttribute('y2'))]));
          assert.deepEqual(endpoints, Object.values(lesson.exploded.parts).map(({ assembled }) => [assembled.x, assembled.y]));
          assert.equal(new Set(endpoints.map(String)).size, 7);
          for (const pole of ['N magnet', 'S magnet']) await tray.getByRole('button', { name: pole, exact: true }).waitFor();
        }
        if (lesson === refrigerator) {
          const tubing = tray.getByRole('button', { name: 'Refrigerant tubing' }).locator('.tubing-preview');
          assert.match(await tubing.getAttribute('d'), /Q.*M-68 24l8 6-8 6$/);
          assert.equal(await stage.locator('.engine-ghost.tubing-preview').getAttribute('d'), await tubing.getAttribute('d'));
        }
        const last = lesson.parts.at(-1);
        await tray.getByRole('button', { name: last.label, exact: true }).tap();
        await stage.getByRole('button', { name: 'Step ' + lesson.parts.length + ' slot for ' + last.label }).tap();
        await page.locator('#reason').getByText(lesson.slots[0].whyHere, { exact: true }).waitFor();
        for (const [position, part] of lesson.parts.entries()) {
          await page.locator('#progress').getByText('Step ' + (position + 1) + ' of ' + lesson.parts.length + ' · ' + lesson.slots[position].whyHere, { exact: true }).waitFor();
          await tray.getByRole('button', { name: partName(part.label) }).tap();
          await stage.getByRole('button', { name: 'Step ' + (position + 1) + ' slot for ' + part.label }).tap();
        }
        await page.locator('#completion-finale').getByText(lesson.completionText, { exact: true }).waitFor();
        if (lesson === refrigerator) {
          assert.equal(await stage.locator('[data-exploded-part="tubing"] path').getAttribute('d'),
            lesson.exploded.parts.tubing.shape);
        }
        await controls.waitFor();
        if (reducedMotion === 'reduce') assert.equal(await controls.getByRole('button', { name: /Play|Pause/ }).count(), 0);
        else {
          await controls.getByRole('button', { name: 'Pause' }).tap();
          const current = await stage.getAttribute('data-machine-frame');
          await controls.getByRole('button', { name: 'Play' }).tap();
          await page.waitForFunction((label) => document.querySelector('.exploded-stage').dataset.machineFrame !== label, current);
          await controls.getByRole('button', { name: 'Pause' }).tap();
        }
        for (const frame of lesson.exploded.machineCycle.frames) {
          const step = controls.getByRole('button', { name: frame.label, exact: true });
          await step.tap();
          assert.equal(await step.getAttribute('aria-pressed'), 'true');
          assert.equal(await stage.getAttribute('data-machine-frame'), frame.label);
          assert.equal(await stage.locator('.machine-indicator').first().getAttribute('d'), frame.indicator);
          await controls.getByText(frame.caption, { exact: true }).waitFor();
          if (lesson === motor) {
            const transform = await stage.locator('[data-exploded-part="coil"]').getAttribute('transform');
            assert.ok(transform.includes('rotate(' + frame.angle + ')'));
            assert.equal(!!await stage.locator('.motor-current').getAttribute('d'), frame.force !== 'none');
            assert.equal(transform.endsWith('scale(1 .18)'), frame.force === 'none');
          }
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
        assert.ok(await page.locator('.exploded-layout button, .stroke-controls p, .exploded-slot-badge').evaluateAll((nodes) =>
          nodes.every((node) => parseFloat(getComputedStyle(node).fontSize) >= 12)));
        if (lesson.nextLesson) assert.equal(await page.locator('#completion-next').getAttribute('href'), '#' + lesson.nextLesson);
        if (screenshotDirectory) await capture(page, lesson.id + '-' + reducedMotion + '.png');
        await page.close();
        console.log('390×844 verified ' + lesson.title + ' all frames, hints, and ' + reducedMotion + ' playback.');
      }
    }

    {
      const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }, '#communication');
      await checkRoute(page, 'Communication', 'Communication · Assemblies');
      await page.locator('#gallery-grid').getByRole('link', { name: new RegExp(signBasics.title) }).tap();
      for (const lesson of [signBasics, flow]) {
        await checkRoute(page, lesson.title, `${lesson.title} · Assemblies`);
        const stage = page.locator('.communication-stack');
        const bench = stage.locator('.stack-bench');
        await bench.getByRole('button').first().waitFor();
        const note = page.getByRole('complementary', { name: 'Learning aid' });
        const issue = new URL(await note.getByRole('link', { name: 'Report a sign error' }).getAttribute('href'));
        assert.equal(issue.searchParams.get('template'), 'sign-accuracy.yml');
        assert.equal(issue.searchParams.get('lesson'), lesson.title);
        await page.getByRole('button', { name: 'Sources', exact: true }).tap();
        const popover = page.getByRole('dialog', { name: 'Learning sources' });
        await popover.waitFor();
        assert.deepEqual(await popover.getByRole('link').evaluateAll((links) =>
          links.map((link) => [link.getAttribute('href'), link.rel])), lesson.sources.map(({ url }) => [url, 'noopener noreferrer']));
        await page.keyboard.press('Escape');
        await popover.waitFor({ state: 'hidden' });
        const checkBounds = async () => {
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
          assert.equal(await stage.locator('button:visible').evaluateAll((tiles) => tiles.every((tile) =>
            tile.getBoundingClientRect().height >= 44 && tile.scrollWidth <= tile.clientWidth &&
            [tile, ...tile.querySelectorAll('span')].every((label) =>
              parseFloat(getComputedStyle(label).fontSize) >= 12 &&
              label.getBoundingClientRect().right <= tile.getBoundingClientRect().right))), true);
        };
        const checkOHeight = async (tiles) => {
          const sizes = await tiles.locator('svg').evaluateAll((drawings) =>
            drawings.map((svg) => svg.getBBox().height * svg.getScreenCTM().d));
          const letters = lesson.parts.map(({ label }) => label);
          assert.ok(sizes[letters.indexOf('O')] >= sizes[letters.indexOf('W')] * .8, JSON.stringify(sizes));
        };
        await checkBounds();
        if (lesson === flow) {
          await checkOHeight(bench);
          assert.equal(await bench.locator('.hand-draft-ribbon').count(), 0);
          assert.deepEqual(await bench.getByRole('button').allTextContents(), Array(4).fill(''));
          const approval = stage.locator('.handshape-review-notes');
          await approval.getByText('Reviewed by Assembly author against the Cleary School for the Deaf chart (CDC) and the ASL University manual alphabet. Not yet reviewed by a Deaf signer.').waitFor();
          assert.equal(await approval.getByRole('link', { name: 'Report a sign error' }).getAttribute('href'), issue.href);
          const reviewPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
          await reviewPage.goto(url + '?reveal=1#' + flow.id);
          const revealed = reviewPage.locator('.stack-bench .handshape-letter');
          await revealed.last().waitFor();
          assert.deepEqual(await revealed.allTextContents(), flow.parts.map(({ label }) => label));
          assert.equal(await bench.locator('svg[data-handshape-style="natural"]').count(), 4);
          await reviewPage.goto(url + '?style=rig#' + flow.id);
          await reviewPage.locator('.stack-bench svg[data-handshape-version="3"]').last().waitFor();
          assert.equal(await reviewPage.locator('.stack-bench svg[data-handshape-version="3"]').count(), 4);
          const oldId = 'asl-fingerspelling-wild';
          await reviewPage.addInitScript((id) => localStorage.setItem('assemblies.completed', JSON.stringify([id])), oldId);
          await reviewPage.goto(url + '#' + oldId);
          await checkRoute(reviewPage, flow.title, flow.title + ' · Assemblies');
          assert.equal(new URL(reviewPage.url()).hash, '#' + flow.id);
          await reviewPage.getByRole('link', { name: /Communication/ }).first().click();
          await reviewPage.locator('#gallery-grid').getByRole('link', { name: /FLOW.*Completed/ }).waitFor();
          await reviewPage.getByRole('button', { name: 'Search' }).click();
          const search = reviewPage.getByRole('dialog', { name: 'Search assemblies' });
          await search.locator('input').fill('WILD');
          await search.getByRole('option', { name: /FLOW/ }).waitFor();
          await search.locator('input').press('Enter');
          await checkRoute(reviewPage, flow.title, flow.title + ' · Assemblies');
          await reviewPage.close();
        }
        for (const slot of lesson.slots) {
          const part = lesson.parts.find(({ id }) => id === slot.accepts);
          const name = part.handshape ? hands.find(({ id }) => id === part.handshape).description : part.label;
          await bench.getByRole('button', { name, exact: true }).tap();
          await stage.getByRole('button', { name: `Step ${slot.order} slot for ${part.label}` }).tap();
        }
        await page.locator('#completion-panel').waitFor();
        await checkBounds();
        const finale = page.locator('#completion-finale');
        await finale.waitFor();
        assert.equal(await finale.textContent(), lesson === flow
          ? 'You spelled FLOW in the American Sign Language manual alphabet.'
          : signBasics.completionText);
        if (lesson === flow) {
          const shapes = stage.locator('.stack-slots button');
          await checkOHeight(shapes);
          assert.equal(await shapes.locator('.hand-draft-ribbon').count(), 0);
          await stage.locator('.handshape-review-notes').getByRole('link', { name: 'Report a sign error' }).waitFor();
          assert.equal(await shapes.locator('svg[data-handshape-version="3"]').count(), 4);
          assert.equal((await shapes.allTextContents()).map((text) => text[0]).join(''), 'FLOW');
          assert.equal(await shapes.locator('svg').count(), 4);
          assert.ok((await shapes.locator('svg').evaluateAll((drawings) =>
            drawings.map((drawing) => drawing.getBoundingClientRect().height))).every((height) => height >= 110));
          assert.ok((await shapes.locator('.handshape-letter').evaluateAll((letters) =>
            letters.map((letter) => getComputedStyle(letter).fontSize))).every((size) => size === '18px'));
          for (const id of 'FLOW') {
            const descriptor = hands.find((hand) => hand.id === id).description;
            await page.getByText(id + ': ' + descriptor, { exact: true }).waitFor();
          }
          await stage.getByText('Drawn as the viewer sees the hand.').waitFor();
        } else {
          assert.deepEqual(await stage.locator('.sign-recipe-explanation').allTextContents(),
            lesson.slots.map(({ accepts }) => lesson.parts.find(({ id }) => id === accepts).info));
          await page.getByRole('link', { name: 'Assemblies', exact: true }).click();
          await page.locator('#continue-strip').getByRole('link', { name: `Continue: ${flow.title}` }).tap();
        }
        console.log(`390×844 verified ${lesson.title}, sources, feedback link, and tile sizing.`);
      }
      await page.close();
    }

    async function exerciseDrink(drink, touch) {
      const suffix = touch ? '390' : 'desktop';
      const page = await open({
        viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 },
        hasTouch: touch, isMobile: touch, reducedMotion: touch ? 'reduce' : 'no-preference',
      }, `#${drink.id}`);
      await checkRoute(page, drink.title, `${drink.title} · Assemblies`);
      await page.locator('#progress').getByText(/Step 1 of/).waitFor();
      const canvas = page.locator('#scene canvas');
      await canvas.waitFor();
      if (drink === coffee) {
        const powder = page.locator('[data-cook-part="coffee"] svg');
        const icon = await readFile(new URL('../src/assets/icons/coffee-powder.svg', import.meta.url), 'utf8');
        const scoop = icon.match(/<path [^>]*d="([^"]+)"/)[1];
        assert.equal(await powder.locator('path').first().getAttribute('d'), scoop);
      }
      if (touch) {
        const tiles = await page.locator('.cook-part').evaluateAll((buttons) => buttons.map((button) => {
          const tile = button.getBoundingClientRect();
          const style = getComputedStyle(button);
          const inset = parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth);
          return { height: tile.height, text: [...button.querySelectorAll('.cook-part-name, .cook-part-quantity')]
            .map((label) => {
              const range = document.createRange();
              range.selectNodeContents(label);
              const bounds = range.getBoundingClientRect();
              const textStyle = getComputedStyle(label);
              return {
                content: label.textContent, size: parseFloat(textStyle.fontSize),
                lines: label.clientHeight / parseFloat(textStyle.lineHeight),
                padded: bounds.left >= tile.left + inset - 1 && bounds.right <= tile.right - inset + 1 &&
                  bounds.top >= tile.top + inset - 1 && bounds.bottom <= tile.bottom - inset + 1,
              };
            }) };
        }));
        assert.equal(tiles.length, drink.parts.length);
        assert.ok(tiles.every(({ height }) => Math.abs(height - tiles[0].height) < 1));
        for (const { text } of tiles) {
          assert.ok(text[0].size >= 14);
          for (const { content, size, lines, padded } of text) {
            assert.ok(size >= 12 && lines <= 2.03 && padded, `Tile text does not fit: ${content}`);
          }
        }
      }
      if (screenshotDirectory && !touch) await page.locator('.stage-card').screenshot({
        path: join(screenshotDirectory, `${drink.id}-empty-desktop.png`),
      });
      if (drink === nimbu) {
        assert.equal(await page.getByRole('timer').textContent(), '0:30');
      }
      const hit = ({ x, y }) => touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
      async function place(slot) {
        const { label } = drink.parts.find(({ id }) => id === slot.accepts);
        const part = partButton(page, label);
        await part.scrollIntoViewIfNeeded();
        await hit(await center(part));
        assert.equal(await part.getAttribute('aria-pressed'), 'true');
        await hit(await slotCenter(page, slot));
      }

      await place(drink.slots[1]);
      await page.locator('#reason').getByText(drink.slots[1].whyHere, { exact: true }).waitFor();
      await page.locator('#progress').getByText(new RegExp(`Step 1 of ${drink.slots.length}`)).waitFor();
      await page.waitForTimeout(400);
      for (const [index, slot] of drink.slots.entries()) {
        await place(slot);
        if (index + 1 < drink.slots.length) {
          await page.locator('#progress').getByText(new RegExp(`Step ${index + 2} of`)).waitFor();
        }
      }
      await page.getByRole('heading', { name: 'Assembly complete' }).waitFor();
      await canvas.and(page.locator('[data-finale-state="complete"]')).waitFor();
      assert.equal(await page.locator('.recipe-step[data-state="complete"]').count(), drink.slots.length);
      if (drink === lassi) await checkLayerColor(page, { x: 550, y: 245 }, drink.finale.color);
      if (screenshotDirectory) await capture(page, `${drink.id}-complete-${suffix}.png`);
      await page.getByRole('button', { name: 'Start over' }).click();
      assert.equal(await canvas.getAttribute('data-finale-state'), null);
      await page.close();
      console.log(`${suffix} verified ${drink.title}, rejected placement, tap-to-place, finale end state, and reset.`);
    }

    for (const drink of drinks) {
      await exerciseDrink(drink, false);
      await exerciseDrink(drink, true);
    }
    assert.deepEqual(browserErrors, []);
    assert.deepEqual(externalRequests, []);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
