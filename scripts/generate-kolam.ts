import { mkdir, mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const size = 420;
const spacing = 60;
const positions = Array.from({ length: 5 }, (_, index) => size / 2 + (index - 2) * spacing);
const dots = positions.flatMap((y, row) => positions.flatMap((x, col) =>
  Math.abs(row - 2) + Math.abs(col - 2) <= 2 ? [{ x, y }] : []));
const radius = 17;
const accent = '#4B3A9A';
const rings = dots.map(({ x, y }) =>
  `M ${x + radius} ${y} A ${radius} ${radius} 0 1 0 ${x - radius} ${y} A ${radius} ${radius} 0 1 0 ${x + radius} ${y} Z`);
const joins = dots.flatMap((dot) => [false, true].flatMap((vertical) => {
  if (!dots.some(({ x, y }) => x === dot.x + (vertical ? 0 : spacing) &&
      y === dot.y + (vertical ? spacing : 0))) return [];
  return [-1, 1].map((side) => {
    const at = (along: number, across: number) =>
      `${dot.x + (vertical ? side * across : along)} ${dot.y + (vertical ? along : side * across)}`;
    const crown = radius + 8;
    return `M ${at(0, radius)} C ${at(12, radius)} ${at(18, crown)} ${at(spacing / 2, crown)} S ${at(spacing - 12, radius)} ${at(spacing, radius)}`;
  });
}));
const artwork = {
  viewBox: [0, 0, size, size],
  credit: 'Inspired by the South Indian kolam tradition.',
  layers: [
    { id: 'guides-rows', kind: 'lines', stroke: '#827A74', opacity: 0.45,
      elements: positions.map((y) => [positions[0] - 30, y, positions[4] + 30, y]) },
    { id: 'guides-cols', kind: 'lines', stroke: '#827A74', opacity: 0.45,
      elements: positions.map((x) => [x, positions[0] - 30, x, positions[4] + 30]) },
    { id: 'diamond', kind: 'paths', fill: accent, opacity: 0.15, elements: dots.map(({ x, y }) =>
      `M ${x - 27} ${y - 27} h 54 v 54 h -54 Z`) },
    { id: 'dots', kind: 'dots', elements: dots.map(({ x, y }) => [x, y, 3.5]) },
    { id: 'rings', kind: 'paths', stroke: accent, elements: rings },
    { id: 'joins', kind: 'paths', stroke: accent, elements: joins },
  ],
};
const output = fileURLToPath(new URL('../content/artwork/', import.meta.url));
const check = process.argv.includes('--check');
const directory = check ? await mkdtemp(join(tmpdir(), 'assemblies-kolam-')) : output;
const rowArtwork = {
  viewBox: artwork.viewBox,
  credit: artwork.credit,
  layers: [
    ...positions.map((y, row) => ({
      id: `row-${row}`, kind: 'dots', elements: dots.filter((dot) => dot.y === y).map(({ x, y }) => [x, y, 3.5]),
    })),
    ...artwork.layers.slice(-2),
  ],
};
const files: Record<string, unknown> = { 'kolam-diamond.json': artwork, 'kolam-diamond-rows.json': rowArtwork };
const dataPatterns = [
  ['strings', 'Name tag', [2, 5, 6, 7, 10]],
  ['lists', 'Playlist', [4, 5, 6, 7, 8]],
  ['dictionaries', 'Menu', [1, 3, 6, 9, 11]],
  ['comprehensions', 'Filter', [0, 2, 6, 10, 12]],
  ['file-handling', 'To-do file', [1, 4, 6, 8, 11, 12]],
] as const;
for (const [id, label, indices] of dataPatterns) {
  const selected = indices.map((index) => dots[index]);
  files[`kolam-${id}.json`] = {
    viewBox: artwork.viewBox, credit: artwork.credit, title: `${label} kolam`, labelSize: 32,
    layers: [
      ...selected.map(({ x, y }, index) => ({
        id: `step-${index + 1}`, kind: 'dots', elements: [[x, y, 4]],
        ...(index === 0 ? { labels: [{ x: 210, y: 47, text: label }] } : {}),
      })),
      { id: 'rings', kind: 'paths', stroke: accent, elements: rings },
      { id: 'joins', kind: 'paths', stroke: accent, elements: joins },
    ],
  };
}
try {
  await mkdir(directory, { recursive: true });
  for (const [name, value] of Object.entries(files)) {
    const generated = join(directory, name);
    await writeFile(generated, JSON.stringify(value, null, 2) + '\n');
    if (check) {
      const actual = await readFile(generated);
      await unlink(generated);
      if (!actual.equals(await readFile(join(output, name)))) {
        throw new Error(`${name} is out of date. Run npm run generate:kolam.`);
      }
    }
  }
} finally {
  if (check) await rmdir(directory);
}
