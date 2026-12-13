import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { lessonListing, lessonPreview } from './src/ui/catalogue-data.ts';
import type { Assembly } from './src/engine/snap.ts';

function catalogue(): Plugin {
  const directory = new URL('./content/assemblies/', import.meta.url);
  const listing = 'virtual:lesson-listing';
  const previews = 'virtual:lesson-previews';
  return {
    name: 'assemblies-discovery',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = new URL(request.url ?? '/', 'http://localhost');
        if (!/^\/move\/?$/.test(url.pathname)) return next();
        response.writeHead(302, { Location: '/fitness/' + url.search });
        response.end();
      });
    },
    resolveId(id) {
      if (id === listing || id === previews) return '\0' + id;
    },
    async load(id) {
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
      const poster = (id: string) => images.has(id + '.png') ? 'posters/' + id + '.png' : undefined;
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

export default defineConfig({ plugins: [catalogue()], server: { watch: { ignored: ['**/docs/**', '**/public/posters/**'] } } });
