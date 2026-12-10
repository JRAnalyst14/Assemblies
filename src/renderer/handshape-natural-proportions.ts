export const naturalDigits = ['index', 'middle', 'ring', 'little'] as const;
export type NaturalDigit = typeof naturalDigits[number];

// One unit is the index finger's width. Width is measured across the shaft
// before the rounded tip. The length includes the fingertip cap.
export const naturalHandProportions = {
  palm: { width: 4, length: 5.4 },
  fingers: {
    index: { width: 1, length: 3.8 },
    middle: { width: 1, length: 4.1 },
    ring: { width: 0.95, length: 3.7 },
    little: { width: 0.85, length: 3 },
  },
  thumb: { width: 1.25, length: 3.4, padWidth: 1.36 },
  tipTaper: 0.06,
} as const;
