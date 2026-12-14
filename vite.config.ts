import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { lessonListing, lessonPreview } from './src/ui/catalogue-data.ts';
import sharp from 'sharp';
import { buildPosters } from './scripts/build-images.mjs';
import type { Assembly } from './src/engine/snap.ts';

function catalogue(): Plugin {
  const directory = new URL('./content/assemblies/', import.meta.url);
  const listing = 'virtual:lesson-listing';
  const previews = 'virtual:lesson-previews';
  const responsive = 'virtual:poster-sizes';
  let posters: Promise<Awaited<ReturnType<typeof buildPosters>>> | undefined;
  return {
    configResolved(config) {
      if (config.command === 'build') posters = buildPosters();
    },
    async buildStart() {
      if (!posters) return;
      const assets = await posters;
      for (const { variants } of assets) {
        for (const { path, bytes } of variants) this.emitFile({ type: 'asset', fileName: path, source: bytes });
      }
      this.emitFile({ type: 'asset', fileName: '.vite/posters.json', source: JSON.stringify(
        Object.fromEntries(assets.map(({ id, sourceBytes, variants }) => [id, {
          sourceBytes, variants: variants.map(({ path, width, bytes }) => ({ path, width, bytes: bytes.length })),
        }]))
      ) });
    },
    name: 'assemblies-discovery',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = new URL(request.url ?? '/', 'http://localhost');
        if (!/^\/move\/?$/.test(url.pathname)) return next();
        response.writeHead(302, { Location: '/fitness/' + url.search });
        response.end();
      });
    },
    resolveId(id) {
      if (posters && id.endsWith('/assets/icons/milk-3d.png')) return '\0milk-webp';
      if (id === listing || id === previews || id === responsive) return '\0' + id;
    },
    async load(id) {
      if (id === '\0milk-webp') {
        const bytes = await sharp(fileURLToPath(new URL('./src/assets/icons/milk-3d.png', import.meta.url))).resize(96, 96, { fit: 'inside' })
          .webp({ quality: 85 }).toBuffer();
        return 'export default ' + JSON.stringify('data:image/webp;base64,' + bytes.toString('base64'));
      }
      if (id === '\0' + responsive) {
        const assets = posters ? await posters : [];
        return 'export default ' + JSON.stringify(Object.fromEntries(assets
          .map(({ variants }) => [variants[1].path, variants[0].path])));
      }
      if (id !== '\0' + listing && id !== '\0' + previews) return;
      const files = (await readdir(directory)).filter((file) => file.endsWith('.json'));
      const entries = await Promise.all(files.map(async (file) => {
        const path = new URL(file, directory);
        this.addWatchFile(fileURLToPath(path));
        return { file, lesson: JSON.parse(await readFile(path, 'utf8')) as Assembly };
      }));
      entries.sort(({ lesson: a }, { lesson: b }) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.title.localeCompare(b.title));
      const lessons = entries.map(({ lesson }) => lesson);
      if (id === '\0' + previews) return 'export default ' + JSON.stringify(lessons.map(lessonPreview));
      const featured = lessons.find((lesson) => lesson.featured);
      const images = new Set(await readdir(new URL('./public/posters/', import.meta.url)));
      const optimized = posters && new Map((await posters).map(({ id, variants }) => [id, variants.at(-1)!.path]));
      const poster = (id: string) => optimized?.get(id) ?? (images.has(id + '.png') ? 'posters/' + id + '.png' : undefined);
      const listingData = entries.map(({ file, lesson }) => ({ file, ...lessonListing(lesson),
        poster: poster(lesson.id) ?? poster('section-' + lesson.section) ?? '' }));
      const sectionPosters = Object.fromEntries(lessons.map(({ section }) => [section, poster('section-' + section)]));
      const seriesPosters = Object.fromEntries(lessons.flatMap(({ series }) => series ? [[series.id, poster(series.id)]] : []));
      return 'export const lessons = ' + JSON.stringify(listingData) +
        '; export const sectionPosters = ' + JSON.stringify(sectionPosters) +
        '; export const seriesPosters = ' + JSON.stringify(seriesPosters) +
        '; export const starter = ' + JSON.stringify(featured ? lessonPreview(featured) : null);
    },
  };
}

export default defineConfig(({ isPreview }) => ({
  base: isPreview ? process.env.ASSEMBLIES_BASE_PATH ?? '/Assemblies/' : '/',
  build: { manifest: true, cssCodeSplit: false },
  plugins: [catalogue()],
  server: { watch: { ignored: ['**/docs/**', '**/public/posters/**'] } },
}));
