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
      return 'export const lessons = ' + JSON.stringify(entries.map(({ file, lesson }) => ({ file, ...lessonListing(lesson) }))) +
        '; export const starter = ' + JSON.stringify(featured ? lessonPreview(featured) : null);
    },
  };
}

export default defineConfig({ plugins: [catalogue()] });
