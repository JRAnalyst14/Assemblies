import { expect, it } from 'vitest';
import chai from '../../content/assemblies/masala-chai.json';
import duplicateIds from '../../tests/fixtures/duplicate-ids.json';
import emptyLabel from '../../tests/fixtures/empty-label.json';
import outsideCanvas from '../../tests/fixtures/outside-canvas.json';
import reusedPart from '../../tests/fixtures/reused-part.json';
import skippedOrder from '../../tests/fixtures/skipped-order.json';
import unknownPart from '../../tests/fixtures/unknown-part.json';
import { validateAssembly } from './validate';

it('accepts the version 4 chai assembly and its visual metadata', () => {
  expect(validateAssembly(chai)).toBe(chai);
});

it('accepts an assembly without optional visual metadata', () => {
  const { silhouette: _silhouette, ...assembly } = chai;
  const parts = assembly.parts.map(({ icon: _icon, color: _color, ...part }) => part);
  expect(() => validateAssembly({ ...assembly, parts })).not.toThrow();
});

it.each(['<svg></svg>', 'M 0 0 L 10 10', 'M 0 L 10 10 Z', 'M 0 0 Z'])(
  'rejects an invalid silhouette: %s',
  (silhouette) => {
  expect(() => validateAssembly({ ...chai, silhouette })).toThrow(/silhouette/);
  },
);

it('rejects icons outside the supported Lucide set and invalid colors', () => {
  const parts = [{ ...chai.parts[0], icon: 'missing', color: 'red' }, ...chai.parts.slice(1)];
  expect(() => validateAssembly({ ...chai, parts })).toThrow(/icon.*color/);
});

it.each([
  ['duplicate IDs', duplicateIds, /unique/],
  ['unknown accepted part', unknownPart, /unknown part/],
  ['reused part', reusedPart, /more than one slot/],
  ['skipped order', skippedOrder, /contiguous from 1/],
  ['coordinate outside the canvas', outsideCanvas, /outside the canvas/],
  ['empty label', emptyLabel, /label/],
])('rejects %s', (_name, fixture, reason) => {
  expect(() => validateAssembly(fixture)).toThrow(reason);
});
