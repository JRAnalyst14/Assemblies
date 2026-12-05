export interface Point {
  x: number;
  y: number;
}

export interface Assembly {
  schemaVersion: 1;
  part: Point & { id: string };
  slot: Point & { id: string; accepts: string; snapRadius: number };
}

export interface SnapState {
  assembly: Assembly;
  position: Point;
  placed: boolean;
}

export type SnapResult =
  | { ok: true }
  | { ok: false; reason: 'unknown-part' | 'unknown-slot' | 'incompatible' | 'occupied' | 'out-of-range' };

/** On success, place the part at the slot center. Failure leaves state intact. */
export function trySnap(state: SnapState, partId: string, slotId: string): SnapResult {
  const { part, slot } = state.assembly;
  if (part.id !== partId) return { ok: false, reason: 'unknown-part' };
  if (slot.id !== slotId) return { ok: false, reason: 'unknown-slot' };
  if (slot.accepts !== partId) return { ok: false, reason: 'incompatible' };
  if (state.placed) return { ok: false, reason: 'occupied' };

  const distance = Math.hypot(state.position.x - slot.x, state.position.y - slot.y);
  if (!(distance <= slot.snapRadius)) return { ok: false, reason: 'out-of-range' };

  state.position = { x: slot.x, y: slot.y };
  state.placed = true;
  return { ok: true };
}
