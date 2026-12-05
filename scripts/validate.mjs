import { readFile, readdir } from 'node:fs/promises';
import Ajv from 'ajv';

const readJson = async (url) => JSON.parse(await readFile(url, 'utf8'));
const validate = new Ajv({ allErrors: true }).compile(
  await readJson(new URL('../schema/assembly.schema.json', import.meta.url)),
);
const directory = new URL('../content/assemblies/', import.meta.url);
const files = (await readdir(directory)).filter((file) => file.endsWith('.json'));

if (files.length === 0) throw new Error('No assemblies found.');

for (const file of files) {
  const assembly = await readJson(new URL(encodeURIComponent(file), directory));
  if (!validate(assembly)) {
    console.error(file, validate.errors);
    process.exitCode = 1;
  } else if (assembly.slot.accepts !== assembly.part.id) {
    console.error(`${file}: slot.accepts must match the part ID.`);
    process.exitCode = 1;
  } else {
    console.log(`Validated ${file}`);
  }
}
