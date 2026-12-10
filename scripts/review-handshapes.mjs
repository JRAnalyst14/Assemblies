import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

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
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
