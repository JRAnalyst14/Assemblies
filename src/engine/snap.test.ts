import { describe, expect, it } from 'vitest';
import { trySnap, type SnapState } from './snap';

function makeState(): SnapState {
  return {
    assembly: {
      schemaVersion: 1,
      part: { id: 'part', x: 32, y: 96 },
      slot: { id: 'slot', accepts: 'part', x: 200, y: 96, snapRadius: 32 },
    },
    position: { x: 232, y: 96 },
    placed: false,
  };
}

describe('trySnap', () => {
  it('places a part at the slot center from the edge of the snap radius', () => {
    const state = makeState();
    expect(trySnap(state, 'part', 'slot')).toEqual({ ok: true });
    expect(state.position).toEqual({ x: 200, y: 96 });
    expect(state.placed).toBe(true);
  });

  it.each([
    ['missing', 'slot', 'unknown-part'],
    ['part', 'missing', 'unknown-slot'],
  ])('rejects invalid IDs without changing state', (partId, slotId, reason) => {
    const state = makeState();
    expect(trySnap(state, partId, slotId)).toEqual({ ok: false, reason });
    expect(state).toEqual(makeState());
  });

  it('rejects an incompatible part without changing state', () => {
    const state = makeState();
    state.assembly.slot.accepts = 'other';
    const before = structuredClone(state);
    expect(trySnap(state, 'part', 'slot')).toEqual({ ok: false, reason: 'incompatible' });
    expect(state).toEqual(before);
  });

  it('rejects a diagonal drop outside the radius without changing state', () => {
    const state = makeState();
    state.position.y += 1;
    const before = structuredClone(state);
    expect(trySnap(state, 'part', 'slot')).toEqual({ ok: false, reason: 'out-of-range' });
    expect(state).toEqual(before);
  });

  it('rejects a second placement without changing state', () => {
    const state = makeState();
    trySnap(state, 'part', 'slot');
    const before = structuredClone(state);
    expect(trySnap(state, 'part', 'slot')).toEqual({ ok: false, reason: 'occupied' });
    expect(state).toEqual(before);
  });
});
