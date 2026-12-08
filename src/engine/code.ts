import type { Slot } from './snap.ts';

export function canonicalSlots(slots: Slot[]): Slot[] {
  // A stable sort preserves the JSON declaration order within parallel steps.
  return [...slots].sort((a, b) => a.order - b.order);
}

export function codeLines(slots: Slot[]) {
  return canonicalSlots(slots).flatMap(({ id, code }) => (code ?? []).map((text) => ({ text, slotId: id })));
}
