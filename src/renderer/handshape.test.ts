import { expect, it } from 'vitest';
import { aslHandshapes, validateHandshapeCatalog, validateHandshapeLessons } from '../engine/handshapes';
import { validateAssembly } from '../engine/validate';
import flow from '../../content/assemblies/asl-fingerspelling-flow.json';
import basics from '../../content/assemblies/how-sign-languages-work.json';
import { signIssueUrl } from '../ui/learning-aid';
import { handSvg } from './handshape';

it('draws each static letter as a distinct SVG', () => {
  expect([...aslHandshapes.keys()].join('')).toBe('ABCDEFGHIKLMNOPQRSTUVWXY');
  const drawings = [...aslHandshapes.values()].map((hand) => handSvg(hand));
  expect(new Set(drawings).size).toBe(24);
  for (const drawing of drawings) {
    expect(drawing).toMatch(/^<svg.*<path.*<\/svg>$/s);
    expect(drawing).not.toMatch(/undefined|NaN/);
  }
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
  expect(() => validateHandshapeLessons([lesson])).toThrow(/requires approval/);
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

it('defaults to a constant natural outline and offers distinct D candidates', () => {
  const d = aslHandshapes.get('D')!;
  expect(handSvg(d)).toBe(handSvg(d, { style: 'natural' }));
  expect(handSvg(d, { dView: 'front' })).not.toEqual(handSvg(d));
  const natural = handSvg(d, { style: 'natural' });
  expect(natural).toContain('vector-effect="non-scaling-stroke"');
  expect(natural).toContain('stroke-width="2"');
  const o = aslHandshapes.get('O')!;
  expect(handSvg(o, { style: 'natural' })).not.toContain('M79 71A7 8');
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
