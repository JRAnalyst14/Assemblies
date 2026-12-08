import type { Assembly, Slot, Variant } from './snap.ts';

export function canonicalSlots(slots: Slot[]): Slot[] {
  // A stable sort preserves the JSON declaration order within parallel steps.
  return [...slots].sort((a, b) => a.order - b.order);
}

export function applyVariant(assembly: Assembly, variant?: Variant) {
  const lines = canonicalSlots(assembly.slots).flatMap(({ id, code = [] }) => {
    const changes = variant?.changes;
    const replacement = changes && Object.hasOwn(changes, id) ? changes[id] : code;
    let sharedSuffix = 0;
    if (replacement.length !== code.length) {
      const shorter = Math.min(code.length, replacement.length);
      let sharedPrefix = 0;
      while (sharedPrefix < shorter && replacement[sharedPrefix] === code[sharedPrefix]) sharedPrefix++;
      while (sharedSuffix < shorter - sharedPrefix &&
          replacement.at(-1 - sharedSuffix) === code.at(-1 - sharedSuffix)) {
        sharedSuffix++;
      }
    }
    return replacement.map((text, index) => ({
      text, slotId: id, edited: index < replacement.length - sharedSuffix && text !== code[index],
    }));
  });
  return {
    lines,
    expectedOutput: variant?.expectedOutput ?? assembly.expectedOutput ?? '',
    expectError: variant?.expectError ?? false,
    errorNote: variant?.expectError ? variant.errorNote : undefined,
  };
}
