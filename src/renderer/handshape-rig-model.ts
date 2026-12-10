export const digits = ['index', 'middle', 'ring', 'little', 'thumb'] as const;
export type Digit = typeof digits[number];
type Point = readonly [number, number];

// Lengths and widths are measured in middle-finger widths.
const middleLength = 4.2;
const fingerSegments = [1, 0.65, 0.5] as const;
function finger(width: number, relativeLength: number, root: Point) {
  const length = middleLength * relativeLength / 2.15;
  return { width, root, lengths: fingerSegments.map((ratio) => ratio * length) };
}

export const handModel = {
  palm: { width: 4, length: 4.5 },
  outline: 0.12,
  digits: {
    index: finger(1, 0.93, [1.48, 0]),
    middle: finger(1, 1, [0.47, -0.14]),
    ring: finger(0.95, 0.92, [-0.52, -0.03]),
    little: finger(0.85, 0.75, [-1.48, 0.22]),
    thumb: { width: 1.25, root: [1.65, 2.35] as Point, lengths: [1.65, 1.2] },
  },
} as const;
