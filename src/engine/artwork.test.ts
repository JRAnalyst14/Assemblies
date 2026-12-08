import { expect, it } from 'vitest';
import kolam from '../../content/artwork/kolam-diamond.json';
import thermometer from '../../content/artwork/thermometer.json';
import rows from '../../content/artwork/kolam-diamond-rows.json';
import loops from '../../content/assemblies/python-loops.json';
import { revealedLayers, validateArtwork } from './artwork';
import { validateAssembly } from './validate';

const catalog = new Map([['kolam-diamond', kolam]]);

it('validates labelled artwork and rejects invalid label geometry', () => {
  expect(validateArtwork(thermometer)).toBe(thermometer);
  expect(() => validateArtwork({ ...thermometer, layers: [
    { ...thermometer.layers[0], labels: [{ x: 'left', y: 2, text: 'Hot' }] },
  ] })).toThrow();
});

it('groups the generated dots by row and preserves the original finale', () => {
  const layers = validateArtwork(rows).layers;
  expect(layers.slice(0, 5).map(({ id, elements }) => [id, elements.length])).toEqual([
    ['row-0', 1], ['row-1', 3], ['row-2', 5], ['row-3', 3], ['row-4', 1],
  ]);
  expect(layers.slice(-2)).toEqual(kolam.layers.slice(-2));
});

it('validates artwork by ID or local path', () => {
  expect(validateAssembly(loops, catalog)).toBe(loops);
  expect(() => validateAssembly({ ...loops, artworkRef: 'content/artwork/kolam-diamond.json' }, catalog)).not.toThrow();
  expect(() => validateAssembly(loops)).toThrow(/does not exist/);
});

it('rejects missing references, invalid slot metadata and unknown or nondrawable layers', () => {
  const firstSlot = loops.slots[0];
  for (const fields of [{ indent: 4 }, { indent: 1.5 }, { reveal: ['missing'] }]) {
    expect(() => validateAssembly({ ...loops, slots: [{ ...firstSlot, ...fields }, ...loops.slots.slice(1)] }, catalog)).toThrow();
  }
  expect(() => validateAssembly({ ...loops, artworkRef: undefined }, catalog)).toThrow();
  for (const id of ['missing', 'dots']) {
    expect(() => validateAssembly({ ...loops, finale: { type: 'draw', layers: [id] } }, catalog)).toThrow();
  }
  expect(() => validateAssembly({ ...loops, parts: [{ ...loops.parts[0], mono: 'yes' }, ...loops.parts.slice(1)] }, catalog)).toThrow(/mono/);
});

it('rejects malformed artwork, invalid paths and duplicate IDs', () => {
  expect(() => validateArtwork({ ...kolam, viewBox: [0, 0, 0, 420] })).toThrow();
  expect(() => validateArtwork({ ...kolam, layers: [kolam.layers[0], kolam.layers[0]] })).toThrow(/unique/);
  expect(() => validateArtwork({ ...kolam, layers: [{ id: 'bad', kind: 'paths', elements: ['M 0 0 L'] }] })).toThrow();
});

it('selects only layers belonging to placed slots, without duplicates', () => {
  const slots = validateAssembly(loops, catalog).slots;
  expect([...revealedLayers(slots, { placed: {} })]).toEqual([]);
  const placed = { 'row-loop-slot': 'row-loop', 'diamond-rule-slot': 'diamond-rule', 'add-dot-slot': 'add-dot' };
  expect([...revealedLayers(slots, { placed })]).toEqual(['guides-rows', 'diamond', 'dots']);
});
