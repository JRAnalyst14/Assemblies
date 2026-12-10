import { access, readFile, readdir } from 'node:fs/promises';
import { validateAssembly, validateCatalog } from '../src/engine/validate.ts';
import { artworks } from './artwork.ts';
import { validateHandshapeLessons } from '../src/engine/handshapes.ts';

const directory = new URL('../content/assemblies/', import.meta.url);
const files = (await readdir(directory)).filter((file) => file.endsWith('.json'));
const assemblies: ReturnType<typeof validateAssembly>[] = [];

if (files.length === 0) throw new Error('No assemblies found.');

for (const file of files) {
  try {
    const raw = await readFile(new URL(encodeURIComponent(file), directory), 'utf8');
    const assembly = validateAssembly(JSON.parse(raw), artworks);
    if (assembly.finaleImage) {
      const image = new URL(`../src/assets/finales/${assembly.finaleImage.src}`, import.meta.url);
      await access(image).catch(() => {
        throw new Error(`Finale image "${assembly.finaleImage!.src}" does not exist.`);
      });
    }
    assemblies.push(assembly);
    console.log(`Validated ${file}`);
  } catch (error) {
    console.error(`${file}: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
}

try {
  validateCatalog(assemblies);
  validateHandshapeLessons(assemblies, process.argv.includes('--preview'));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
