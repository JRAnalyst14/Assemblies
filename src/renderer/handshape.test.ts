import { expect, it } from 'vitest';
import parsePath from 'parse-svg-path';
import { aslHandshapes, handshapesFor, islHandshapes, validateHandshapeCatalog, validateHandshapeLessons } from '../engine/handshapes';
import noteLesson from '../../content/assemblies/isl-fingerspelling-note.json';
import { validateAssembly } from '../engine/validate';

it('resolves the shared letters in the lesson language and never falls back across catalogs', () => {
  const lesson = validateAssembly(noteLesson);
  expect([...islHandshapes.keys()]).toEqual(['C', 'E', 'L', 'M', 'N', 'O', 'T']);
  for (const letter of ['C', 'L', 'O']) {
    expect(handshapesFor(lesson).get(letter)).toBe(islHandshapes.get(letter));
    expect(handshapesFor({}).get(letter)).toBe(aslHandshapes.get(letter));
    expect(islHandshapes.get(letter)).not.toBe(aslHandshapes.get(letter));
  }
  expect(() => validateAssembly({ ...noteLesson, handshapeLanguage: 'asl' })).toThrow(/must use the ISL catalog/);
  const unknown = { ...lesson, parts: [{ ...lesson.parts[0], handshape: 'W' }] };
  expect(() => validateHandshapeLessons([unknown], true)).toThrow(/unknown handshape W/);
});

it('permits exactly the four author-checked NOTE letters in production', () => {
  const lesson = validateAssembly(noteLesson);
  const approved = [...islHandshapes.values()].filter(({ status }) => status === 'approved');
  expect(approved.map(({ id }) => id)).toEqual(['E', 'N', 'O', 'T']);
  for (const hand of approved) {
    expect(hand.reviewerKind).toBe('author-chart-check');
    expect(handshapeReviewText(hand)).toBe('Checked against the ISLRTC chart. Not reviewed by a Deaf signer.');
  }
  expect(() => validateHandshapeLessons([lesson])).not.toThrow();
});

it('requires a valid reviewer kind and rejects false claims in approval text', () => {
  const hand = islHandshapes.get('N')!;
  for (const reviewerKind of [undefined, 'unknown']) {
    expect(() => validateHandshapeCatalog([{ ...hand, reviewerKind }], 'isl')).toThrow(/reviewerKind/);
  }
  const method = 'Reviewed by a Deaf ISL signer.';
  expect(() => validateHandshapeCatalog([{ ...hand, method }], 'isl')).toThrow(/claims Deaf signer review/);
  const reviewed = { ...hand, method, reviewerKind: 'deaf-signer-review' as const };
  expect(() => validateHandshapeCatalog([reviewed], 'isl')).not.toThrow();
  expect(handshapeReviewText(reviewed)).toBe(method);
});

it.each(['Reviewed by a Deaf signer.', 'Reviewed by a Deaf ISL signer.'])('rejects a false lesson claim (%s)', (summary) => {
  const lesson = validateAssembly({ ...noteLesson, summary });
  expect(() => validateHandshapeLessons([lesson])).toThrow(/review claims require/);
});

it.each(['M', 'N'])('validates %s roles and contact landmarks', (id) => {
  const hand = islHandshapes.get(id)!;
  const repeatedRole = structuredClone(hand);
  repeatedRole.twoHand!.hands[0].role = repeatedRole.twoHand!.hands[1].role;
  expect(() => validateHandshapeCatalog([repeatedRole])).toThrow(/Invalid two-hand descriptor/);
  const badContact = structuredClone(hand);
  Object.assign(badContact.twoHand!.contacts[0], { producing: 'not-a-landmark' });
  expect(() => validateHandshapeCatalog([badContact])).toThrow(/Invalid two-hand descriptor/);
  expect(hand.twoHand!.contacts).toHaveLength(id === 'M' ? 3 : 2);
  const drawing = handSvg(hand, { size: 140 });
  const producing = drawing.split('data-hand-role="producing"')[1];
  expect([...producing.matchAll(/data-extended-finger=/g)]).toHaveLength(id === 'M' ? 3 : 2);
  expect(handSvg(hand, { size: 140, leftHanded: true })).toContain('scale(-1 1)');
});

it('gives NOTE one tile per letter and keeps M out of the lesson', () => {
  const lesson = validateAssembly(noteLesson);
  expect(lesson.parts.map(({ handshape, copies }) => [handshape, copies ?? 1])).toEqual([
    ['N', 1], ['O', 1], ['T', 1], ['E', 1],
  ]);
  expect(lesson.slots.map(({ accepts }) => lesson.parts.find(({ id }) => id === accepts)?.handshape))
    .toEqual(['N', 'O', 'T', 'E']);
  expect(islHandshapes.get('M')?.lessonUse).toBe(true);
});

it('validates the T side-edge contact and its drawing bounds', () => {
  const hand = islHandshapes.get('T')!;
  expect(hand.twoHand?.contacts).toEqual([{ producing: 'index-pad', supporting: 'side-edge', kind: 'touch' }]);
  expect(hand.twoHand?.hands.find(({ role }) => role === 'producing')?.fingers)
    .toEqual(['extended', 'closed', 'closed', 'closed']);
  const invalid = structuredClone(hand);
  invalid.twoHand!.viewBox![2] = 0;
  expect(() => validateHandshapeCatalog([invalid])).toThrow(/Invalid two-hand descriptor/);
});

it('draws E with one extended index on each hand and records the two index pads touching', () => {
  const hand = islHandshapes.get('E')!;
  expect(hand.twoHand?.contacts).toEqual([{ producing: 'index-pad', supporting: 'index-pad', kind: 'touch' }]);
  for (const pose of hand.twoHand!.hands) {
    expect(pose.fingers).toEqual(['extended', 'closed', 'closed', 'closed']);
  }
  const drawing = handSvg(hand, { size: 140 });
  expect([...drawing.matchAll(/data-extended-finger="index"/g)]).toHaveLength(2);
  expect(validateHandshapeCatalog([hand]).get('E')).toEqual(hand);
});
import flow from '../../content/assemblies/asl-fingerspelling-flow.json';
import basics from '../../content/assemblies/how-sign-languages-work.json';
import { handshapeReviewText, signIssueUrl } from '../ui/learning-aid';
import { handSvg } from './handshape';
import { naturalDigits, naturalHandProportions as model } from './handshape-natural-proportions';

it('draws each static letter as a distinct SVG', () => {
  expect([...aslHandshapes.keys()].join('')).toBe('ABCDEFGHIKLMNOPQRSTUVWXY');
  const drawings = [...aslHandshapes.values()].map((hand) => handSvg(hand));
  expect(new Set(drawings).size).toBe(24);
  for (const drawing of drawings) {
    expect(drawing).toMatch(/^<svg.*<path.*<\/svg>$/s);
    expect(drawing).not.toMatch(/undefined|NaN/);
  }
});

it('approves exactly the FLOW letters and renders the wording from the approval record', () => {
  expect([...aslHandshapes.values()].filter(({ status }) => status === 'approved').map(({ id }) => id))
    .toEqual(['F', 'L', 'O', 'W']);
  const hand = aslHandshapes.get('F')!;
  expect(hand.reviewedOn).toBe('2026-12-11');
  expect(handshapeReviewText(hand)).toBe('Reviewed by Assembly author against the Cleary School for the Deaf chart (CDC) and the ASL University manual alphabet. Not yet reviewed by a Deaf signer.');
  expect(handshapeReviewText({ ...hand, method: 'Compared with a different chart; checked again.' }))
    .toBe('Reviewed by Assembly author against a different chart. Checked again.');
  expect(handshapeReviewText({ ...hand, method: 'Reviewed in person.' }))
    .toBe('Reviewed by Assembly author. Reviewed in person.');
  expect(handshapeReviewText(aslHandshapes.get('D')!)).toBeUndefined();
});

it('rejects incomplete descriptors', () => {
  const hand = aslHandshapes.get('W')!;
  expect(() => validateHandshapeCatalog([{ ...hand, fingers: [] }])).toThrow(/Invalid/);
});

const approval = { reviewedBy: 'Test reviewer', reviewedOn: '2026-02-28', method: 'Compared both charts' };

it.each([
  { reviewedBy: undefined }, { reviewedOn: undefined }, { method: undefined },
  { reviewedOn: '2026-02-30' }, { reviewedBy: ' ' },
])('requires a complete approval record (%j)', (invalid) => {
  const hand = { ...aslHandshapes.get('W')!, status: 'approved' as const, ...approval };
  expect(() => validateHandshapeCatalog([hand])).not.toThrow();
  expect(() => validateHandshapeCatalog([{ ...hand, ...invalid }])).toThrow(/reviewedBy/);
});

it('blocks a draft or unknown letter in production and permits drafts in a preview', () => {
  const lesson = validateAssembly(flow);
  expect(() => validateHandshapeLessons([lesson])).not.toThrow();
  const draft = new Map(aslHandshapes).set('F', { ...aslHandshapes.get('F')!, status: 'draft' });
  expect(() => validateHandshapeLessons([lesson], false, draft)).toThrow(/requires approval/);
  expect(() => validateHandshapeLessons([lesson], true, draft)).not.toThrow();
  expect(() => validateHandshapeLessons([lesson], true)).not.toThrow();
  expect(() => validateHandshapeLessons([lesson], true, new Map())).toThrow(/unknown handshape/);
  const approved = new Map([...aslHandshapes].map(([id, hand]) => [id, { ...hand, status: 'approved' as const, ...approval }]));
  expect(() => validateHandshapeLessons([lesson], false, approved)).not.toThrow();
});

it.each([basics, flow])('supplies named lesson sources and an issue form for $id', (content) => {
  const lesson = validateAssembly(content);
  expect(lesson.sources!.length).toBeGreaterThanOrEqual(2);
  expect(lesson.learningAid).toHaveLength(2);
  const url = new URL(signIssueUrl(lesson.title));
  expect(url.pathname).toBe('/JRAnalyst14/Assemblies/issues/new');
  expect(url.searchParams.get('template')).toBe('sign-accuracy.yml');
  expect(url.searchParams.get('lesson')).toBe(lesson.title);
});

it('draws the draft D with an outlined round .8-width aperture', () => {
  const svg = handSvg(aslHandshapes.get('D')!);
  expect(svg).toContain('vector-effect="non-scaling-stroke"');
  expect(svg).toContain('stroke-width="2"');
  expect(svg).toContain('a0.4 0.4 0 1 0 0.8 0');
});

it('drops minor details below 110px', () => {
  const hand = aslHandshapes.get('W')!;
  expect(handSvg(hand, { size: 109 }).match(/<path/g)!.length)
    .toBeLessThan(handSvg(hand, { size: 110 }).match(/<path/g)!.length);
});

it('blocks D in both preview and production, even with a valid approval record', () => {
  const lesson = validateAssembly({ ...flow, parts: flow.parts.map((part, i) => i === 0 ? { ...part, label: 'D', handshape: 'D' } : part) });
  const d = { ...aslHandshapes.get('D')!, status: 'approved' as const, ...approval };
  expect(() => validateHandshapeLessons([lesson], true)).toThrow(/D is disabled for lesson use/);
  expect(() => validateHandshapeLessons([lesson], false, new Map([['D', d]]))).toThrow(/D is disabled for lesson use/);
});

it.each([['M', 3], ['N', 2]] as const)('shows %s with %s folded fingertip pads at 110px', (letter, count) => {
  const svg = handSvg(aslHandshapes.get(letter)!, { size: 110 });
  expect(svg.match(/data-folded-pad/g)).toHaveLength(count);
});

it('keeps width and length out of natural pose data', () => {
  for (const hand of aslHandshapes.values()) {
    const keys = Object.keys(hand);
    expect(keys.every((key) => ['id', 'description', 'fingers', 'thumb', 'facing', 'tilt',
      'spread', 'status', 'sources', 'review', 'reviewedBy', 'reviewedOn', 'method', 'lessonUse'].includes(key))).toBe(true);
    expect(hand.fingers.every((finger) => typeof finger === 'string')).toBe(true);
    expect(typeof hand.thumb).toBe('string');
  }
});

it('renders every extended finger at its shared shaft width and length', () => {
  for (const hand of aslHandshapes.values()) {
    const svg = handSvg(hand);
    for (const [index, name] of naturalDigits.entries()) {
      const expected = hand.fingers[index] === 'extended' || hand.fingers[index] === 'crossed';
      const segment = svg.match(new RegExp('data-extended-finger="' + name + '"[^>]*><path d="M(-?[\\d.]+) 0 L(-?[\\d.]+) (-?[\\d.]+)\\s+A([\\d.]+) [\\d.]+ 0 0 1 [\\d.]+ -?[\\d.]+ L([\\d.]+) 0'));
      expect(Boolean(segment), hand.id + ' ' + name).toBe(expected);
      if (!segment) continue;
      const [, left, tipLeft, capY, radius, right] = segment.map(Number);
      const { width, length } = model.fingers[name];
      expect(right - left).toBeCloseTo(width);
      expect(-capY + radius).toBeCloseTo(length);
      expect(-tipLeft * 2).toBeCloseTo(width * (1 - model.tipTaper));
    }
  }
});

it('gives O at least 80% of W’s illustrated height in the shared viewport', () => {
  const o = aslHandshapes.get('O')!;
  const svg = handSvg(o, { size: 110 });
  const w = handSvg(aslHandshapes.get('W')!, { size: 110 });
  expect(svg.match(/viewBox="[^"]+"/)?.[0]).toBe(w.match(/viewBox="[^"]+"/)?.[0]);
  const outline = svg.match(/<path d="([^"]+)"/)![1];
  const angle = o.tilt * Math.PI / 180;
  const endpoints = parsePath(outline).filter(([command]) => /^[MCQL]$/.test(command));
  // Path endpoints give a lower bound after rotation. The tallest straight
  // finger plus the palm gives an upper bound for unrotated W.
  const ys = endpoints.map((segment) => Number(segment.at(-2)) * Math.sin(angle) + Number(segment.at(-1)) * Math.cos(angle));
  const oHeight = Math.max(...ys) - Math.min(...ys);
  const wHeight = model.palm.length + Math.max(...naturalDigits.map((digit) => model.fingers[digit].length));
  expect(oHeight / wHeight).toBeGreaterThanOrEqual(.8);
  expect(outline).toContain('a0.5 0.5 0 1 0 1 0');
});
