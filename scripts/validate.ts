import { access, readFile, readdir } from 'node:fs/promises';
import { validateAssembly, validateSeries } from '../src/engine/validate.ts';

const directory = new URL('../content/assemblies/', import.meta.url);
const files = (await readdir(directory)).filter((file) => file.endsWith('.json'));
const assemblyIds = new Set<string>();
const assemblies: ReturnType<typeof validateAssembly>[] = [];

if (files.length === 0) throw new Error('No assemblies found.');

for (const file of files) {
  try {
    const raw = await readFile(new URL(encodeURIComponent(file), directory), 'utf8');
    const assembly = validateAssembly(JSON.parse(raw));
    if (assembly.finaleImage) {
      const image = new URL(`../src/assets/finales/${assembly.finaleImage.src}`, import.meta.url);
      await access(image).catch(() => {
        throw new Error(`Finale image "${assembly.finaleImage!.src}" does not exist.`);
      });
    }
    if (assemblyIds.has(assembly.id)) throw new Error(`Duplicate assembly ID "${assembly.id}".`);
    assemblyIds.add(assembly.id);
    assemblies.push(assembly);
    console.log(`Validated ${file}`);
  } catch (error) {
    console.error(`${file}: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
}

try {
  validateSeries(assemblies);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
