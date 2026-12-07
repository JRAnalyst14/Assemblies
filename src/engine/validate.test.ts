import { expect, it } from 'vitest';
import chai from '../../content/assemblies/masala-chai.json';
import web from '../../content/assemblies/web-page-loads.json';
import week from '../../content/assemblies/push-pull-legs.json';
import placeholder from '../../tests/fixtures/placeholder.json';
import duplicateLink from '../../tests/fixtures/duplicate-link.json';
import selfLink from '../../tests/fixtures/self-link.json';
import unknownLinkSlot from '../../tests/fixtures/unknown-link-slot.json';
import unknownPacketSlot from '../../tests/fixtures/unknown-packet-slot.json';
import unlinkedPacketPair from '../../tests/fixtures/unlinked-packet-pair.json';
import duplicateIds from '../../tests/fixtures/duplicate-ids.json';
import emptyLabel from '../../tests/fixtures/empty-label.json';
import outsideCanvas from '../../tests/fixtures/outside-canvas.json';
import reusedPart from '../../tests/fixtures/reused-part.json';
import skippedOrder from '../../tests/fixtures/skipped-order.json';
import unknownPart from '../../tests/fixtures/unknown-part.json';
import { validateAssembly } from './validate';

it('accepts the version 8 chai assembly and its recipe and visual metadata', () => {
  expect(validateAssembly(chai)).toBe(chai);
});

it.each([-1, 0, 2])('accepts an optional integer assembly order: %s', (order) => {
  expect(validateAssembly({ ...placeholder, order }).order).toBe(order);
});

it.each([1.5, '1', null])('rejects a noninteger assembly order: %s', (order) => {
  expect(() => validateAssembly({ ...placeholder, order })).toThrow(/order/);
});

it('accepts the weekly timeline and matches each declared copy to a slot', () => {
  expect(validateAssembly(week)).toBe(week);
});

it.each([0, -1, 1.5])('rejects a nonpositive or fractional copy count: %s', (copies) => {
  const parts = [{ ...week.parts[0], copies }, ...week.parts.slice(1)];
  expect(() => validateAssembly({ ...week, parts })).toThrow(/copies/);
});

it('rejects fewer slots than declared copies', () => {
  const parts = [{ ...week.parts[0], copies: 3 }, ...week.parts.slice(1)];
  expect(() => validateAssembly({ ...week, parts })).toThrow(/3 copies but has 2 accepting slots/);
});

it('rejects a part with no accepting slot', () => {
  const parts = [...week.parts, { ...week.parts[0], id: 'unassigned', copies: 1 }];
  expect(() => validateAssembly({ ...week, parts })).toThrow(/1 copy but has 0 accepting slots/);
});

it('accepts packet routes that revisit nodes and travel against arrow direction', () => {
  expect(validateAssembly(web)).toBe(web);
});

it.each([
  ['unknown link endpoint', unknownLinkSlot, /link references an unknown slot/],
  ['self-link', selfLink, /cannot link to itself/],
  ['duplicate link in reverse', duplicateLink, /Duplicate link/],
  ['unknown packet stop', unknownPacketSlot, /packet path references unknown slot/],
  ['missing link in either direction', unlinkedPacketPair, /No link connects "dns" and "server"/],
])('rejects a %s', (_name, fixture, reason) => {
  expect(() => validateAssembly(fixture)).toThrow(reason);
});

it('accepts the test fixture without optional visual or recipe metadata', () => {
  expect(validateAssembly(placeholder)).toBe(placeholder);
});

it.each([
  [{ ...chai, parts: [{ ...chai.parts[0], quantity: '' }, ...chai.parts.slice(1)] }, /quantity/],
  [{ ...chai, slots: [{ ...chai.slots[0], recipe: { minutes: 2 } }, ...chai.slots.slice(1)] }, /instruction/],
  [{ ...chai, slots: [{ ...chai.slots[0], recipe: { instruction: 'Boil.', minutes: 0 } }, ...chai.slots.slice(1)] }, /minutes/],
  [{ ...chai, sources: [{ name: 'Recipe site', url: 'https://[bad' }] }, /source URL/],
  [{ ...chai, finaleImage: { src: 'https://example.com/chai.png' } }, /finaleImage/],
])('rejects invalid recipe metadata', (assembly, reason) => {
  expect(() => validateAssembly(assembly)).toThrow(reason);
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
  ['extra accepting slot for a default single copy', reusedPart, /1 copy but has 2 accepting slots/],
  ['skipped order', skippedOrder, /contiguous from 1/],
  ['coordinate outside the canvas', outsideCanvas, /outside the canvas/],
  ['empty label', emptyLabel, /label/],
])('rejects %s', (_name, fixture, reason) => {
  expect(() => validateAssembly(fixture)).toThrow(reason);
});
