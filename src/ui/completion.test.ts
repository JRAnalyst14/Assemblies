import { describe, expect, it } from 'vitest';
import { completionKey, readCompleted, rememberCompletion, shouldShowFinale } from './completion';

function storage(initial?: string) {
  const entries = new Map(initial === undefined ? [] : [[completionKey, initial]]);
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
  };
}

describe('completion memory', () => {
  it('starts empty for a missing key or unavailable storage', () => {
    expect(readCompleted(storage()).size).toBe(0);
    expect(readCompleted(undefined).size).toBe(0);
  });

  it('adds each completed ID once and preserves previous completions', () => {
    const store = storage('["masala-chai"]');
    rememberCompletion(store, 'web-page-loads');
    rememberCompletion(store, 'masala-chai');
    expect(store.getItem(completionKey)).toBe('["masala-chai","web-page-loads"]');
  });

  it.each(['broken JSON', '{"masala-chai":true}', 'null'])('recovers from corrupt data: %s', (value) => {
    const store = storage(value);
    expect(readCompleted(store).size).toBe(0);
    rememberCompletion(store, 'masala-chai');
    expect([...readCompleted(store)]).toEqual(['masala-chai']);
  });

  it('maps the former WILD completion to FLOW and writes it once', () => {
    const store = storage('["asl-fingerspelling-wild","asl-fingerspelling-flow"]');
    expect([...readCompleted(store)]).toEqual(['asl-fingerspelling-flow']);
    rememberCompletion(store, 'asl-fingerspelling-wild');
    expect(store.getItem(completionKey)).toBe('["asl-fingerspelling-flow"]');
  });

  it('keeps valid entries in a partially corrupt array', () => {
    expect([...readCompleted(storage('["masala-chai",42,"",null,"masala-chai"]'))])
      .toEqual(['masala-chai']);
  });

  it('tolerates storage access failures', () => {
    const blocked = () => { throw new Error('Storage denied'); };
    const store = { getItem: blocked, setItem: blocked };
    expect(readCompleted(store).size).toBe(0);
    expect(() => rememberCompletion(store, 'masala-chai')).not.toThrow();
  });
});

it.each([
  ['', undefined, false],
  ['Ready to serve.', undefined, true],
  ['Ready to serve!', 'READY TO SERVE.', false],
  ['The cup is ready to serve.', 'Your cup is ready to serve.', false],
  ['one two three four five', 'one two three six seven', true],
  ['rest rest rest rest rest', 'rest for at least a day', true],
  ['You have four variables and four types.', 'A variable is a name for a value, and Python works out the type from the value.', true],
])('checks overlap for %j and %j', (finale, idea, visible) => {
  expect(shouldShowFinale(finale, idea)).toBe(visible);
});
