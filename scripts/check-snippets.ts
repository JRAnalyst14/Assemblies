import { readFile, readdir } from 'node:fs/promises';
import { validateAssembly } from '../src/engine/validate.ts';
import { checkSnippet, findPython } from './snippets.ts';
import { artworks } from './artwork.ts';

const directory = new URL('../content/assemblies/', import.meta.url);
const files = (await readdir(directory)).filter((file) => file.endsWith('.json')).sort();
const picturesOnly = process.argv.includes('--data-pictures');
let python: ReturnType<typeof findPython> | undefined;
let checked = 0;
for (const file of files) {
  try {
    const raw = await readFile(new URL(encodeURIComponent(file), directory), 'utf8');
    const assembly = validateAssembly(JSON.parse(raw), artworks);
    if (assembly.language !== 'python') continue;
    if (picturesOnly && !assembly.dataPicture) continue;
    python ??= findPython();
    checkSnippet(assembly, python);
    checked++;
    console.log(`Checked ${file}`);
  } catch (error) {
    console.error(`${file}: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
}
if (picturesOnly && !checked && !process.exitCode) throw new Error('No data pictures were checked.');
