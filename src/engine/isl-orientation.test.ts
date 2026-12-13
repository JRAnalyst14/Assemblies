import { expect, it } from 'vitest';
import lesson from '../../content/assemblies/indian-sign-language-what-to-know-first.json';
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

it('rejects a claim part without sources', () => {
  const changed = structuredClone(lesson);
  Reflect.deleteProperty(changed.parts[0], 'sources');
  expect(() => validateAssembly(changed)).toThrow('at least two distinct sources');
});
