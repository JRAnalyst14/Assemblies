import { describe, expect, it } from 'vitest';
import chai from '../../content/assemblies/masala-chai.json';
import week from '../../content/assemblies/push-pull-legs.json';
import { createEngine, resetState } from './snap';
import { validateAssembly } from './validate';

const assembly = validateAssembly(chai);

describe('part copies', () => {
  const weekly = validateAssembly(week);
  const engine = createEngine(weekly);

  it('uses one copy per placed slot, even when the same part appears on two different steps', () => {
    const state = resetState();
    expect(engine.remainingCopies(state, 'push')).toBe(2);
    expect(engine.trySnap(state, 'push', 'mon')).toEqual({ ok: true });
    expect(engine.remainingCopies(state, 'push')).toBe(1);
    expect(engine.trySnap(state, 'push', 'thu')).toEqual({ ok: false, reason: weekly.slots[3].whyHere });
    expect(engine.remainingCopies(state, 'push')).toBe(1);
    for (const slot of weekly.slots.slice(1)) {
      expect(engine.trySnap(state, slot.accepts, slot.id)).toEqual({ ok: true });
    }
    expect(engine.remainingCopies(state, 'push')).toBe(0);
    expect(engine.isComplete(state)).toBe(true);
    expect(engine.remainingCopies(resetState(), 'push')).toBe(2);
  });

  it('enforces the default of one copy and refuses to exceed declared copies', () => {
    const state = resetState();
    const defensiveEngine = createEngine({
      ...weekly,
      parts: weekly.parts.map((part) => part.id === 'push' ? { ...part, copies: undefined } : part),
    });
    expect(defensiveEngine.remainingCopies(state, 'push')).toBe(1);
    for (const slot of weekly.slots.slice(0, 3)) {
      expect(defensiveEngine.trySnap(state, slot.accepts, slot.id)).toEqual({ ok: true });
    }
    expect(defensiveEngine.trySnap(state, 'push', 'thu')).toEqual({
      ok: false, reason: 'All copies of this part are placed.',
    });
    expect(state.placed.thu).toBeUndefined();
  });
});

describe('assembly engine', () => {
  const engine = createEngine(assembly);

  it('places the right parts in order and advances the step', () => {
    const state = resetState();
    expect(engine.currentStep(state)).toBe(1);
    expect(engine.trySnap(state, 'water', 'pot-water')).toEqual({ ok: true });
    expect(engine.currentStep(state)).toBe(2);
    expect(engine.trySnap(state, 'spices', 'pot-spices')).toEqual({ ok: true });
    expect(engine.currentStep(state)).toBe(3);
    expect(engine.trySnap(state, 'tea', 'pot-tea')).toEqual({ ok: true });
    expect(engine.currentStep(state)).toBe(4);
    expect(state.placed).toEqual({ 'pot-water': 'water', 'pot-spices': 'spices', 'pot-tea': 'tea' });
  });

  it('rejects an out-of-order drop with the slot instruction', () => {
    const state = resetState();
    expect(engine.trySnap(state, 'milk', 'pot-milk')).toEqual({
      ok: false, reason: chai.slots[3].whyHere,
    });
    expect(state.placed).toEqual({});
  });

  it('rejects a wrong part with a generic reason', () => {
    const state = resetState();
    expect(engine.trySnap(state, 'tea', 'pot-water')).toEqual({
      ok: false, reason: 'Choose a different part for this slot.',
    });
    expect(state.placed).toEqual({});
  });

  it('rejects a second drop into an occupied slot', () => {
    const state = resetState();
    engine.trySnap(state, 'water', 'pot-water');
    expect(engine.trySnap(state, 'water', 'pot-water')).toEqual({
      ok: false, reason: 'This slot is already filled.',
    });
    expect(state.placed).toEqual({ 'pot-water': 'water' });
  });

  it('allows parallel slots in either order and waits for both before advancing', () => {
    const parallel = createEngine({
      ...assembly,
      slots: assembly.slots.map((slot) => ({ ...slot, order: Math.max(1, slot.order - 1) })),
    });

    for (const [first, second] of [['water', 'spices'], ['spices', 'water']]) {
      const state = resetState();
      expect(parallel.trySnap(state, first, `pot-${first}`)).toEqual({ ok: true });
      expect(parallel.currentStep(state)).toBe(1);
      expect(parallel.trySnap(state, 'milk', 'pot-milk').ok).toBe(false);
      expect(parallel.trySnap(state, second, `pot-${second}`)).toEqual({ ok: true });
      expect(parallel.currentStep(state)).toBe(2);
    }
  });

  it('reports completion only after all slots are filled', () => {
    const state = resetState();
    for (const slot of assembly.slots) {
      expect(engine.isComplete(state)).toBe(false);
      expect(engine.trySnap(state, slot.accepts, slot.id)).toEqual({ ok: true });
    }
    expect(engine.currentStep(state)).toBeNull();
    expect(engine.isComplete(state)).toBe(true);
  });

  it('resets to an empty, independent state at step one', () => {
    const oldState = resetState();
    engine.trySnap(oldState, 'water', 'pot-water');
    const state = resetState();

    expect(state).toEqual({ placed: {} });
    expect(engine.currentStep(state)).toBe(1);
    expect(engine.isComplete(state)).toBe(false);
    expect(oldState.placed).toEqual({ 'pot-water': 'water' });
  });
});
