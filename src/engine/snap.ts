export interface Point {
  x: number;
  y: number;
}

export interface Part {
  id: string;
  label: string;
  kit: string;
  info: string;
  icon?: 'droplet' | 'spices' | 'leaf' | 'milk' | 'laptop' | 'notebook' | 'gear' | 'card-file-box';
  color?: string;
  quantity?: string;
}

export interface Slot extends Point {
  id: string;
  accepts: string;
  order: number;
  whyHere: string;
  recipe?: { instruction: string; minutes?: number; safety?: string };
}

export interface Assembly {
  schemaVersion: 6;
  id: string;
  title: string;
  category: string;
  accent: string;
  canvas: { width: 1000; height: 600 };
  silhouette?: string;
  sources?: { name: string; url: string }[];
  finaleImage?: { src: string; credit?: string; placeholder?: boolean };
  links?: { from: string; to: string }[];
  finale?: { type: 'packet'; path: string[] };
  parts: Part[];
  slots: Slot[];
}

export interface SnapState {
  placed: Partial<Record<string, string>>;
}

export type SnapResult = { ok: true } | { ok: false; reason: string };

export function resetState(): SnapState {
  return { placed: {} };
}

export function createEngine(assembly: Assembly) {
  const slotsById = new Map(assembly.slots.map((slot) => [slot.id, slot]));
  const totalSteps = Math.max(...assembly.slots.map(({ order }) => order));

  function currentStep(state: SnapState): number | null {
    let firstOpen = totalSteps + 1;
    for (const slot of assembly.slots) {
      if (!Object.hasOwn(state.placed, slot.id)) firstOpen = Math.min(firstOpen, slot.order);
    }
    return firstOpen <= totalSteps ? firstOpen : null;
  }

  function isComplete(state: SnapState): boolean {
    return currentStep(state) === null;
  }

  function trySnap(state: SnapState, partId: string, slotId: string): SnapResult {
    const slot = slotsById.get(slotId);
    if (!slot) return { ok: false, reason: 'Choose an outlined slot.' };
    if (slot.accepts !== partId) return { ok: false, reason: 'Choose a different part for this slot.' };
    if (Object.hasOwn(state.placed, slotId)) return { ok: false, reason: 'This slot is already filled.' };
    if (slot.order !== currentStep(state)) return { ok: false, reason: slot.whyHere };

    state.placed = { ...state.placed, [slotId]: partId };
    return { ok: true };
  }

  return { trySnap, isComplete, currentStep, totalSteps };
}
