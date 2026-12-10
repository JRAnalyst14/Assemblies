import { expect, it } from 'vitest';
import { aslHandshapes, validateHandshapeCatalog, validateHandshapeLessons } from '../engine/handshapes';
import { validateAssembly } from '../engine/validate';
import wild from '../../content/assemblies/asl-fingerspelling-wild.json';
import basics from '../../content/assemblies/how-sign-languages-work.json';
import { signIssueUrl } from '../ui/learning-aid';
import { handSvg } from './handshape';

it('draws each static letter as a distinct SVG', () => {
  expect([...aslHandshapes.keys()].join('')).toBe('ABCDEFGHIKLMNOPQRSTUVWXY');
  const drawings = [...aslHandshapes.values()].map((hand) => handSvg(hand));
  expect(new Set(drawings).size).toBe(24);
  for (const drawing of drawings) {
    expect(drawing).toMatch(/^<svg.*<path.*<\/svg>$/);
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
  const lesson = validateAssembly(wild);
  expect(() => validateHandshapeLessons([lesson])).toThrow(/requires approval/);
  expect(() => validateHandshapeLessons([lesson], true)).not.toThrow();
  expect(() => validateHandshapeLessons([lesson], true, new Map())).toThrow(/unknown handshape/);
  const approved = new Map([...aslHandshapes].map(([id, hand]) => [id, { ...hand, status: 'approved' as const, ...approval }]));
  expect(() => validateHandshapeLessons([lesson], false, approved)).not.toThrow();
});

it.each([basics, wild])('supplies named lesson sources and an issue form for $id', (content) => {
  const lesson = validateAssembly(content);
  expect(lesson.sources!.length).toBeGreaterThanOrEqual(2);
  expect(lesson.learningAid).toHaveLength(2);
  const url = new URL(signIssueUrl(lesson.title));
  expect(url.pathname).toBe('/JRAnalyst14/Assemblies/issues/new');
  expect(url.searchParams.get('template')).toBe('sign-accuracy.yml');
  expect(url.searchParams.get('lesson')).toBe(lesson.title);
});

it('keeps bold as the default and gives natural drawings a constant thin outline', () => {
  const d = aslHandshapes.get('D')!;
  expect(handSvg(d)).toBe(handSvg(d, { style: 'bold' }));
  const natural = handSvg(d, { style: 'natural' });
  expect(natural).toContain('vector-effect="non-scaling-stroke"');
  expect(natural).toContain('stroke-width="2"');
  const o = aslHandshapes.get('O')!;
  expect(handSvg(o, { style: 'natural' })).not.toContain('M79 71A7 8');
});
