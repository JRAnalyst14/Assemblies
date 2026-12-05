import { expect, it } from 'vitest';
import placeholder from '../../content/assemblies/placeholder.json';
import { validateAssembly } from './validate';

it('accepts the version 2 placeholder', () => {
  expect(validateAssembly(placeholder)).toBe(placeholder);
});

it('requires each slot to have a non-blank message', () => {
  const assembly = structuredClone(placeholder);
  assembly.slots[0].whyHere = ' ';
  expect(() => validateAssembly(assembly)).toThrow(/whyHere/);
});

it('rejects duplicate slot IDs', () => {
  const assembly = structuredClone(placeholder);
  assembly.slots[1].id = assembly.slots[0].id;
  expect(() => validateAssembly(assembly)).toThrow(/unique/);
});

it('rejects multiple compatible slots', () => {
  const assembly = structuredClone(placeholder);
  assembly.slots[0].accepts = assembly.part.id;
  expect(() => validateAssembly(assembly)).toThrow(/Exactly one/);
});

it('rejects a slot whose shape extends beyond the canvas', () => {
  const assembly = structuredClone(placeholder);
  assembly.slots[0].x = assembly.width;
  expect(() => validateAssembly(assembly)).toThrow(/fit within the canvas/);
});
