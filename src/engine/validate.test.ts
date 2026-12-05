import { expect, it } from 'vitest';
import chai from '../../content/assemblies/masala-chai.json';
import duplicateIds from '../../tests/fixtures/duplicate-ids.json';
import emptyLabel from '../../tests/fixtures/empty-label.json';
import outsideCanvas from '../../tests/fixtures/outside-canvas.json';
import reusedPart from '../../tests/fixtures/reused-part.json';
import skippedOrder from '../../tests/fixtures/skipped-order.json';
import unknownPart from '../../tests/fixtures/unknown-part.json';
import { validateAssembly } from './validate';

it('accepts the version 3 chai assembly', () => {
  expect(validateAssembly(chai)).toBe(chai);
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
