import { beforeAll, expect, it } from 'vitest';
import good from '../tests/fixtures/python-snippet-pass.json';
import bad from '../tests/fixtures/python-snippet-fail.json';
import loops from '../content/assemblies/python-loops.json';
import wrongIndentation from '../tests/fixtures/python-loops-wrong-indentation.json';
import kolam from '../content/artwork/kolam-diamond.json';
import { validateAssembly } from '../src/engine/validate';
import { checkSnippet, findPython } from './snippets';

let python: ReturnType<typeof findPython>;
beforeAll(() => { python = findPython(); }, 16000);

it('runs a fixture in canonical order and accepts trailing whitespace', () => {
  expect(() => checkSnippet(validateAssembly(good), python)).not.toThrow();
});

it('reports expected and actual lines for a failing fixture', () => {
  expect(() => checkSnippet(validateAssembly(bad), python))
    .toThrow('Output differs (- expected, + actual):\n- "wrong"\n+ "first second"');
});

it('preserves blank source lines when passing a program to Python', () => {
  const assembly = validateAssembly(good);
  const slots = [{ ...assembly.slots[0], order: 1, code: ['import sys', '', 'print(sys._getframe().f_lineno)'] }];
  expect(() => checkSnippet({ ...assembly, slots, expectedOutput: '3' }, python)).not.toThrow();
});

const artworks = new Map([['kolam-diamond', kolam]]);

it('runs the Loops program and preserves the diamond’s leading spaces', () => {
  expect(() => checkSnippet(validateAssembly(loops, artworks), python)).not.toThrow();
  expect(() => checkSnippet(validateAssembly(wrongIndentation, artworks), python)).toThrow(/Output differs/);
});
