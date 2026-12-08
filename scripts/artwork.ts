import { readFile, readdir } from 'node:fs/promises';
import { artworkId, validateArtwork } from '../src/engine/artwork.ts';

const directory = new URL('../content/artwork/', import.meta.url);
const files = (await readdir(directory)).filter((file) => file.endsWith('.json'));
export const artworks = new Map(await Promise.all(files.map(async (file) => [
  artworkId(file),
  validateArtwork(JSON.parse(await readFile(new URL(encodeURIComponent(file), directory), 'utf8'))),
] as const)));
