import { expect, it } from 'vitest';
import logging from '../../content/assemblies/python-logging.json';
import logLevels from '../../content/artwork/log-levels.json';
import { applyVariant } from './code';
import { validateAssembly } from './validate';

const artworks = new Map([['log-levels', logLevels]]);
const assembly = validateAssembly(logging, artworks);
const original = assembly.variants![0];

it('replaces code in canonical slot order and marks only edited lines', () => {
  const base = applyVariant(assembly);
  const edited = applyVariant({ ...assembly, slots: assembly.slots.toReversed() }, original);
  expect(edited.lines.filter(({ edited }) => edited).map(({ text }) => text)).toEqual(['    level=logging.INFO,']);
  expect(edited.lines[2]).toMatchObject({ text: '', edited: false });
  expect(edited.expectedOutput).toBe(original.expectedOutput);
  expect(edited.expectError).toBe(false);
  expect(applyVariant(assembly)).toEqual(base);
});

it('marks an inserted repeated line and supports replacing a slot with no lines', () => {
  const slot = { ...assembly.slots[0], code: ['same'] };
  const inserted = applyVariant({ ...assembly, slots: [slot] }, {
    ...original, changes: { [slot.id]: ['same', 'same'] },
  });
  expect(inserted.lines.map(({ edited }) => edited)).toEqual([false, true]);
  expect(applyVariant({ ...assembly, slots: [slot] }, {
    ...original, changes: { [slot.id]: [] },
  }).lines).toEqual([]);
});

it('returns the expected stdout and note for an expected error', () => {
  const result = applyVariant(assembly, { ...original, expectedOutput: '', expectError: true, errorNote: 'Expected.' });
  expect(result).toMatchObject({ expectedOutput: '', expectError: true, errorNote: 'Expected.' });
});

it.each([
  [{ changes: { missing: ['pass'] } }, /unknown slot/],
  [{ show: ['missing'] }, /Unknown artwork layer/],
  [{ hide: ['missing'] }, /Unknown artwork layer/],
  [{ expectedOutput: undefined }, /expectedOutput/],
  [{ expectError: true }, /errorNote/],
  [{ changes: { 'config-slot': ['one\ntwo'] } }, /changes/],
])('rejects malformed variant properties %o', (fields, message) => {
  expect(() => validateAssembly({ ...logging, variants: [{ ...original, ...fields }] }, artworks)).toThrow(message);
});

it('limits variants to four unique choices on code lessons', () => {
  expect(() => validateAssembly({ ...logging, variants: Array(5).fill(original) }, artworks)).toThrow(/4 items/);
  expect(() => validateAssembly({ ...logging, variants: [original, original] }, artworks)).toThrow(/Duplicate variant ID/);
  expect(() => validateAssembly({ ...logging, language: undefined }, artworks)).toThrow(/language/);
});
