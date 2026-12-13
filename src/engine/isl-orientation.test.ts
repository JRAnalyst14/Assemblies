import { expect, it } from 'vitest';
import lesson from '../../content/assemblies/indian-sign-language-what-to-know-first.json';
import lookup from '../../content/assemblies/indian-sign-language-try-a-lookup.json';
import noteLesson from '../../content/assemblies/isl-fingerspelling-note.json';
import { validateAssembly } from './validate';

it('validates the orientation with named sources for every part', () => {
  expect(validateAssembly(lesson).parts).toHaveLength(6);
  for (const part of lesson.parts) {
    expect(new Set(part.sources.map(({ url }) => url)).size).toBeGreaterThanOrEqual(2);
    expect(part.sources.every(({ name }) => name.trim())).toBe(true);
  }
});

it.each([
  'universal', 'OFFICIAL LANGUAGE', 'Eighth Schedule', 'all ISL',
  'always two-handed', 'approved by', 'reviewed by', 'One national form per sign',
  'The same sign is used throughout India',
])('rejects the claim %s', (info) => {
  const changed = structuredClone(lesson);
  changed.parts[0].info = info;
  expect(() => validateAssembly(changed)).toThrow('prohibited claim');
});

it.each([
  'universal', 'official', 'the correct sign', 'approved', 'reviewed by', 'used everywhere',
  'This is how signers spell NOTE', 'You can spell NOTE naturally',
])('rejects the NOTE claim %s', (summary) => {
  expect(() => validateAssembly({ ...noteLesson, summary })).toThrow('prohibited claim');
});

it('rejects a claim part without sources', () => {
  const changed = structuredClone(lesson);
  Reflect.deleteProperty(changed.parts[0], 'sources');
  expect(() => validateAssembly(changed)).toThrow('at least two distinct sources');
});

it('gives sources to the four claim steps and leaves both advice steps unsourced', () => {
  expect(validateAssembly(lookup).parts).toHaveLength(6);
  for (const { order, accepts } of lookup.slots) {
    const part = lookup.parts.find(({ id }) => id === accepts)!;
    if (order === 1 || order === 5) {
      expect(part.sources).toBeUndefined();
    } else {
      expect(new Set(part.sources?.map(({ url }) => url)).size).toBeGreaterThanOrEqual(2);
      expect(part.sources?.every(({ name }) => name.trim())).toBe(true);
    }
  }
  const changed = structuredClone(lookup);
  Reflect.deleteProperty(changed.parts[1], 'sources');
  expect(() => validateAssembly(changed)).toThrow('two distinct sources');
});

it.each([
  'universal', 'official language', 'Eighth Schedule', 'all ISL', 'always two-handed',
  'approved', 'reviewed by', 'the correct sign', 'official sign', 'one sign for',
  'The same sign is used throughout India',
])('rejects the practice claim %s', (instruction) => {
  const changed = structuredClone(lookup);
  changed.slots[0].recipe.instruction = instruction;
  expect(() => validateAssembly(changed)).toThrow('prohibited claim');
});
