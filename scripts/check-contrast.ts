import { readdir, readFile } from 'node:fs/promises';
import { sections } from '../src/engine/sections.ts';
import { validateAssembly } from '../src/engine/validate.ts';
import { artworks } from './artwork.ts';
import { colors } from '../src/ui/tokens.ts';

function luminance(hex: string) {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(foreground: string, background: string) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const directory = new URL('../content/assemblies/', import.meta.url);
const files = (await readdir(directory)).filter((file) => file.endsWith('.json')).sort();
const assemblies = await Promise.all(files.map(async (file) =>
  validateAssembly(JSON.parse(await readFile(new URL(encodeURIComponent(file), directory), 'utf8')), artworks)));
const colorsToCheck = [
  ...sections.map(({ id, accent }) => ({ item: `section:${id}`, accent })),
  ...assemblies.map(({ id, accent }) => ({ item: `assembly:${id}`, accent })),
];
const paper = luminance(colors.paper);
const design = await readFile(new URL('../src/ui/design-tokens.css', import.meta.url), 'utf8');
const hexToken = (name: string) => design.match(new RegExp(`--${name}:\\s*(#[\\da-f]{6})`, 'i'))?.[1];
const paper2 = hexToken('paper-2');
console.table(sections.map(({ id, accent }) => {
  const text = hexToken(`accent-${id}-text`);
  const onPaper = text ? contrast(text, colors.paper) : 0;
  const onPaper2 = text && paper2 ? contrast(text, paper2) : 0;
  if (hexToken(`accent-${id}`) !== accent || Math.min(onPaper, onPaper2) < 4.5) process.exitCode = 1;
  return { section: id, accent, text, onPaper: onPaper.toFixed(2), onPaper2: onPaper2.toFixed(2) };
}));
console.table(colorsToCheck.map(({ item, accent }) => {
  if (!/^#[\da-f]{6}$/i.test(accent)) {
    process.exitCode = 1;
    return { item, accent, contrast: 'Invalid hex', text: 'FAIL', outlinesAndFills: 'FAIL' };
  }
  const foreground = luminance(accent);
  const ratio = (Math.max(paper, foreground) + 0.05) / (Math.min(paper, foreground) + 0.05);
  if (ratio < 4.5) process.exitCode = 1;
  return {
    item, accent, contrast: `${ratio.toFixed(2)}:1`,
    text: ratio >= 4.5 ? 'Pass' : 'FAIL',
    outlinesAndFills: ratio >= 3 ? 'Pass' : 'FAIL',
  };
}));

const originals = ['turmeric', 'sugar-crystals', 'black-pepper', 'black-salt-cumin', 'coffee-powder', 'yogurt'];
const exerciseIcons = new Set(assemblies.flatMap(({ parts }) =>
  parts.flatMap(({ icon }) => icon && /^(pose|move|system|sign|isl)-/.test(icon) ? [icon] : [])));
console.table(await Promise.all([...originals, ...exerciseIcons].map(async (id) => {
  const svg = await readFile(new URL(`../src/assets/icons/${id}.svg`, import.meta.url), 'utf8');
  const outline = svg.match(/stroke="(#[\da-f]{6})"/i)?.[1];
  const ratio = outline ? contrast(outline, exerciseIcons.has(id) ? colors.paper : '#FFFFFF') : 0;
  if (ratio < 3) process.exitCode = 1;
  return { icon: id, outlineOnTile: `${ratio.toFixed(2)}:1`, result: ratio >= 3 ? 'Pass' : 'FAIL' };
})));

for (const { id, accent, exploded } of assemblies) {
  if (!exploded) continue;
  const ratio = contrast(accent, colors.paper);
  if (ratio < 3) process.exitCode = 1;
  console.log(`${id}: ${Object.keys(exploded.parts).length} SVG tile icons, ${ratio.toFixed(2)}:1 against paper`);
}
