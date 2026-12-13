import { mkdir, readdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const directory = 'content/assemblies';
const sections = JSON.parse(await readFile('content/sections.json', 'utf8'));
const lessons = await Promise.all((await readdir(directory)).filter((file) => file.endsWith('.json'))
  .map(async (file) => JSON.parse(await readFile(directory + '/' + file, 'utf8'))));
lessons.sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.title.localeCompare(b.title));
const series = [...new Set(lessons.flatMap((lesson) => lesson.series ? [lesson.series.id] : []))]
  .map((id) => lessons.filter((lesson) => lesson.series?.id === id).sort((a, b) => a.series.position - b.series.position));
const samples = lessons.map((lesson) => ({ name: lesson.id, lesson }));
for (const group of series) {
  samples.push({ name: group[0].series.id, lesson: group[0], mark: group.find((lesson) => lesson.series.mark)?.series.mark });
}
// The pre-foundation home used the first ordered lesson, or its series' weave.
for (const { id } of sections) {
  const first = lessons.find((lesson) => lesson.section === id);
  if (!first) continue;
  const group = first.series && series.find(([lesson]) => lesson.series.id === first.series.id);
  const lesson = group?.[0] ?? first;
  const mark = group?.some((entry) => entry.series.mark === 'weave') ? 'weave' : undefined;
  samples.push({ name: 'section-' + (id === 'move' ? 'fitness' : id), lesson, mark });
}

const server = await createServer({ server: { host: '127.0.0.1', port: 0, watch: { ignored: ['**/public/posters/**'] } } });
await server.listen();
const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
try {
  await mkdir('public/posters', { recursive: true });
  const page = await browser.newPage({ viewport: { width: 480, height: 260 }, reducedMotion: 'reduce' });
  await page.goto(server.resolvedUrls.local[0]);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    document.body.replaceChildren();
    document.body.style.margin = '0';
  });
  for (const sample of samples) {
    await page.evaluate(async ({ name, lesson, mark }) => {
      const [{ createPreview }, { createSeriesMark }] = await Promise.all([
        import('/src/ui/gallery.ts'), import('/src/ui/marks/series-mark.ts'),
      ]);
      const card = document.createElement('div');
      card.style.cssText = 'width:480px;height:260px;box-sizing:border-box;padding:12px;background:color-mix(in srgb, var(--tile-accent) 10%, var(--paper));';
      card.style.setProperty('--tile-accent', lesson.accent);
      const preview = mark ? createSeriesMark(mark, lesson.accent) : createPreview(lesson, name);
      const svg = preview.svg;
      svg.style.cssText = 'display:block;width:100%;height:100%';
      card.append(svg);
      document.body.replaceChildren(card);
      preview.fitLabels?.();
      preview.stop();
    }, sample);
    await page.screenshot({ path: 'public/posters/' + sample.name + '.png' });
  }
  console.log('Exported ' + samples.length + ' posters.');
} finally {
  await browser.close();
  await server.close();
}
