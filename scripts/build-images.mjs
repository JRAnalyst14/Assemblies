import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import sharp from 'sharp';

export function hashedAsset(name, extension, bytes) {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  return 'assets/' + name + '-' + hash + '.' + extension;
}

export async function buildPosters() {
  const directory = new URL('../public/posters/', import.meta.url);
  const filenames = (await readdir(directory)).filter((name) => name.endsWith('.png')).sort();
  return Promise.all(filenames.map(async (filename) => {
    const input = await readFile(new URL(filename, directory));
    const id = filename.slice(0, -4);
    const variants = [];
    for (const width of [320, 480]) {
      const bytes = await sharp(input).resize({ width, withoutEnlargement: true })
        .webp({ quality: 78, effort: 6 }).toBuffer();
      variants.push({ width, bytes, path: hashedAsset(id + '-' + width, 'webp', bytes) });
    }
    return { id, sourceBytes: input.length, variants };
  }));
}
