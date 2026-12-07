import { expect, it } from 'vitest';
import { tokenizePython } from './python';

it('recognizes literals, builtins, keywords and comments without changing the source', () => {
  const line = 'if True: print("Asha #", 1.62, type(age)) # hello';
  const tokens = tokenizePython(line);
  expect(tokens.map(({ text }) => text).join('')).toBe(line);
  expect(tokens.filter(({ kind }) => kind !== 'plain')).toEqual([
    { kind: 'keyword', text: 'if' }, { kind: 'keyword', text: 'True' },
    { kind: 'builtin', text: 'print' }, { kind: 'string', text: '"Asha #"' },
    { kind: 'number', text: '1.62' }, { kind: 'builtin', text: 'type' },
    { kind: 'comment', text: '# hello' },
  ]);
});

it('keeps escaped quotes inside strings and leaves builtin-like names plain', () => {
  expect(tokenizePython(String.raw`'it\'s' printer 2e-3`).filter(({ kind }) => kind !== 'plain')).toEqual([
    { kind: 'string', text: String.raw`'it\'s'` }, { kind: 'number', text: '2e-3' },
  ]);
});
