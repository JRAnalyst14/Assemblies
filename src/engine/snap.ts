export interface Point {
  x: number;
  y: number;
}

export interface Slot extends Point {
  id: string;
  accepts: string;
  whyHere: string;
}

export interface Assembly {
  schemaVersion: 2;
  width: number;
  height: number;
  part: Point & { id: string; size: number };
  slots: Slot[];
  snapRadius: number;
}

export interface SnapState {
  assembly: Assembly;
  position: Point;
  placed: boolean;
}

export type SnapResult =
  | { ok: true }
  | { ok: false; reason: 'unknown-part' | 'unknown-slot' | 'incompatible' | 'occupied' | 'out-of-range' };

export function nearestSlot({ assembly, position }: SnapState): Slot {
  return assembly.slots.reduce((nearest, slot) =>
    distance(position, slot) < distance(position, nearest) ? slot : nearest,
  );
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** On success, place the part at the slot center. Failure leaves state intact. */
export function trySnap(state: SnapState, partId: string, slotId: string): SnapResult {
  if (state.assembly.part.id !== partId) return { ok: false, reason: 'unknown-part' };
  const slot = state.assembly.slots.find(({ id }) => id === slotId);
  if (!slot) return { ok: false, reason: 'unknown-slot' };
  if (slot.accepts !== partId) return { ok: false, reason: 'incompatible' };
  if (state.placed) return { ok: false, reason: 'occupied' };
  if (!(distance(state.position, slot) <= state.assembly.snapRadius)) {
    return { ok: false, reason: 'out-of-range' };
  }

  state.position = { x: slot.x, y: slot.y };
  state.placed = true;
  return { ok: true };
}
