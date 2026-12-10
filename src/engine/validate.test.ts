import { expect, it } from 'vitest';
import chai from '../../content/assemblies/masala-chai.json';
import web from '../../content/assemblies/web-page-loads.json';
import week from '../../content/assemblies/push-pull-legs.json';
import cardio from '../../content/assemblies/cardio-intervals.json';
import handshake from '../../content/assemblies/https-handshake.json';
import engine from '../../content/assemblies/four-stroke-engine.json';
import brake from '../../content/assemblies/hydraulic-disc-brake.json';
import brokenBrakeFrames from '../../tests/fixtures/brake-frames-invalid.json';
import strings from '../../content/assemblies/python-strings.json';
import incompletePicture from '../../tests/fixtures/data-picture-invalid.json';
import brokenStrokes from '../../tests/fixtures/exploded-invalid.json';
import placeholder from '../../tests/fixtures/placeholder.json';
import lesson from '../../content/assemblies/python-variables-and-types.json';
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
import { validateAssembly, validateCatalog, validateSeries } from './validate';

it('accepts the chai assembly and its recipe and tutorial metadata', () => {
  expect(validateAssembly(chai)).toBe(chai);
});

it('requires version 26 and non-blank completion copy for an explicit completion line', () => {
  const completionText = 'Your chai is ready.';
  expect(validateAssembly({ ...chai, schemaVersion: 26, completionText }).completionText).toBe(completionText);
  expect(() => validateAssembly({ ...chai, schemaVersion: 25, completionText })).toThrow(/completionText/);
  expect(() => validateAssembly({ ...chai, schemaVersion: 26, completionText: ' ' })).toThrow();
});

it('only allows the session presentation on a timeline', () => {
  expect(validateAssembly({ ...week, timelineStyle: 'session' }).timelineStyle).toBe('session');
  expect(() => validateAssembly({ ...chai, timelineStyle: 'session' })).toThrow(/timeline layout/);
});

it('requires a duration for every interval', () => {
  expect(validateAssembly(cardio)).toBe(cardio);
  expect(() => validateAssembly({ ...week, timelineStyle: 'intervals' })).toThrow(/requires recipe.minutes/);
});

it('requires connectors and two lanes for a locked message diagram', () => {
  expect(validateAssembly(handshake)).toBe(handshake);
  expect(() => validateAssembly({ ...handshake, links: [] })).toThrow(/connector layout/);
  expect(() => validateAssembly({ ...handshake, diagram: { ...handshake.diagram, lanes: ['One', 'Two', 'Three'] } }))
    .toThrow(/two lanes/);
  expect(() => validateAssembly({ ...handshake, diagram: { ...handshake.diagram, messages: false } }))
    .toThrow(/locked packet finale/);
});

it('requires a next lesson to reference a different assembly in the catalog', () => {
  const first = validateAssembly(chai);
  const next = validateAssembly(week);
  expect(() => validateCatalog([{ ...first, nextLesson: next.id }, next])).not.toThrow();
  for (const nextLesson of [first.id, 'missing']) {
    expect(() => validateCatalog([{ ...first, nextLesson }, next])).toThrow(/invalid nextLesson/);
  }
});

it('requires a section from the catalog', () => {
  const { section: _removed, ...missing } = chai;
  expect(() => validateAssembly(missing)).toThrow(/section/);
  expect(() => validateAssembly({ ...chai, section: 'missing' })).toThrow(/Unknown section/);
});

it.each([{ minutes: 0 }, { minutes: 1.5 }, { level: 'Expert' }, { summary: '' }, { keyIdea: '' }])(
  'rejects invalid tutorial metadata %o',
  (metadata) => expect(() => validateAssembly({ ...chai, ...metadata })).toThrow(),
);

it('requires expected output and at least one coded slot in a Python lesson', () => {
  expect(validateAssembly(lesson)).toBe(lesson);
  const { expectedOutput: _removed, ...withoutOutput } = lesson;
  expect(() => validateAssembly(withoutOutput)).toThrow(/expectedOutput/);
  const slots = lesson.slots.map(({ code: _removed, ...slot }) => slot);
  expect(() => validateAssembly({ ...lesson, slots })).toThrow(/at least one slot/);
});

it('rejects code without a language and code entries spanning multiple lines', () => {
  const { language: _removed, ...withoutLanguage } = lesson;
  expect(() => validateAssembly(withoutLanguage)).toThrow(/language/);
  const slots = [{ ...lesson.slots[0], code: ['a\nb'] }, ...lesson.slots.slice(1)];
  expect(() => validateAssembly({ ...lesson, slots })).toThrow(/code/);
});

it('requires positive, unique positions and a consistent series title', () => {
  const first = validateAssembly(lesson);
  const next = { ...first, id: 'next', series: { ...first.series!, position: 3 } };
  expect(() => validateSeries([first, next])).not.toThrow();
  expect(() => validateSeries([first, { ...next, series: first.series }])).toThrow(/duplicate position 1/);
  expect(() => validateSeries([first, { ...next, series: { ...next.series, title: 'Different' } }])).toThrow(/conflicting titles/);
  expect(() => validateAssembly({ ...lesson, series: { ...lesson.series, position: 0 } })).toThrow(/position/);
});

it('accepts optional series description and the built-in weave mark', () => {
  const { id, title, position } = lesson.series;
  expect(validateAssembly({ ...lesson, series: { id, title, position } })).toBeTruthy();
  expect(validateAssembly(lesson).series).toMatchObject({ mark: 'weave', description: expect.any(String) });
});

it('limits the catalog to one featured assembly', () => {
  const assembly = validateAssembly(chai);
  const independent = { ...validateAssembly(web), nextLesson: undefined };
  expect(() => validateCatalog([assembly, independent])).not.toThrow();
  expect(() => validateCatalog([assembly, { ...independent, featured: true }])).toThrow(/featured/);
  expect(() => validateAssembly({ ...chai, featured: 'yes' })).toThrow(/featured/);
});

it('requires an existing, different assembly for a related lesson', () => {
  const first = validateAssembly(chai);
  const related = { ...validateAssembly(web), nextLesson: undefined };
  expect(() => validateCatalog([{ ...first, relatedLesson: related.id }, related])).not.toThrow();
  expect(() => validateCatalog([{ ...first, relatedLesson: 'missing' }])).toThrow(/invalid relatedLesson/);
  expect(() => validateCatalog([{ ...first, relatedLesson: first.id }])).toThrow(/invalid relatedLesson/);
});

it('rejects duplicate, reserved, and non-ASCII route IDs across the catalog', () => {
  const assembly = validateAssembly(chai);
  const python = validateAssembly(lesson);
  for (const id of ['cook', 'all', 'café', python.series!.id]) {
    expect(() => validateCatalog([{ ...assembly, id }, python])).toThrow(/route ID/i);
  }
  expect(() => validateCatalog([assembly, assembly])).toThrow(/already in use/);
  expect(() => validateCatalog([{ ...python, series: { ...python.series!, id: 'all' } }])).toThrow(/reserved/);
  expect(() => validateCatalog([], ['code', 'code'])).toThrow(/already in use/);
  expect(() => validateCatalog([], ['all'])).toThrow(/reserved/);
});

it('accepts a group instruction on a parallel order and allows the field to be omitted', () => {
  expect(validateAssembly(lesson).groups?.[1]?.instruction).toBe(lesson.groups['1'].instruction);
  const { groups: _groups, ...withoutGroups } = lesson;
  expect(validateAssembly(withoutGroups).groups).toBeUndefined();
});

it.each([
  { '0': { instruction: 'Place the parts.' } },
  { '01': { instruction: 'Place the parts.' } },
  { '1': { instruction: '' } },
  { '1': {} },
  { '2': { instruction: 'Place the part.' } },
  { '3': { instruction: 'Place the parts.' } },
])('rejects invalid group definitions %o', (groups) => {
  expect(() => validateAssembly({ ...lesson, groups })).toThrow(/group/i);
});

it.each([{ mark: 'unknown' }, { description: 42 }])('rejects invalid series metadata %o', (fields) => {
  expect(() => validateAssembly({ ...lesson, series: { ...lesson.series, ...fields } }))
    .toThrow(new RegExp(Object.keys(fields)[0]));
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

it.each([{ type: 'steam' }, { type: 'bubbles' }, { type: 'blend', color: '#F1BD52' }])(
  'accepts a silhouette finale %o',
  (finale) => expect(validateAssembly({ ...chai, finale }).finale).toEqual(finale),
);

it('rejects invalid drink finale colors or missing silhouettes', () => {
  expect(() => validateAssembly({ ...chai, finale: { type: 'blend', color: 'yellow' } })).toThrow(/color/);
  expect(() => validateAssembly({ ...placeholder, finale: { type: 'bubbles' } })).toThrow(/require a silhouette/);
  expect(() => validateAssembly({ ...chai, silhouetteDetails: 'M 0 0 Q' })).toThrow(/silhouetteDetails/);
});

it('accepts fractional minutes for a recipe timer', () => {
  const slots = chai.slots.map((slot) => ({ ...slot, recipe: { ...slot.recipe, minutes: 0.5 } }));
  expect(validateAssembly({ ...chai, slots }).slots[0].recipe?.minutes).toBe(0.5);
});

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
it('accepts exploded positions and rejects missing or overlapping ghosts', () => {
  expect(validateAssembly(engine)).toBe(engine);
  const { rod, ...other } = engine.exploded.parts;
  expect(() => validateAssembly({ ...engine, exploded: { ...engine.exploded, parts: other } })).toThrow(/match/);
  const parts = { ...other, rod: { ...rod, exploded: other.piston.exploded } };
  expect(() => validateAssembly({ ...engine, exploded: { ...engine.exploded, parts } })).toThrow(/gap/);
});

it.each(brokenStrokes)('rejects an invalid stroke with $error', ({ step, change, error }) => {
  const strokes = engine.exploded.strokes.map((stroke, index) => step === index ? { ...stroke, ...change } : stroke);
  expect(() => validateAssembly({ ...engine, exploded: { ...engine.exploded, strokes } })).toThrow(error);
});
it('requires a data picture frame for every sequential part', () => {
  expect(validateAssembly(strings)).toBe(strings);
  expect(() => validateAssembly({ ...strings, dataPicture: { ...strings.dataPicture, frames: incompletePicture } }))
    .toThrow(/one frame per sequential code block/);
});
it.each(brokenBrakeFrames)('rejects an inconsistent brake frame with $error', ({ step, change, error }) => {
  expect(validateAssembly(brake)).toBe(brake);
  const brakeFrames = brake.exploded.brakeFrames.map((frame, index) => index === step ? { ...frame, ...change } : frame);
  expect(() => validateAssembly({ ...brake, exploded: { ...brake.exploded, brakeFrames } })).toThrow(error);
});
