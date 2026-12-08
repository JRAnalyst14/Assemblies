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

const artworks = new Map([['kolam-diamond', kolam]]);

it('runs the Loops program and preserves the diamond’s leading spaces', () => {
  expect(() => checkSnippet(validateAssembly(loops, artworks), python)).not.toThrow();
  expect(() => checkSnippet(validateAssembly(wrongIndentation, artworks), python)).toThrow(/Output differs/);
});
