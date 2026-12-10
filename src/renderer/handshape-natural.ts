import type { Handshape } from '../engine/handshapes';

const paper = 'var(--paper, #F7F3EA)';
const ink = 'var(--ink, #1F1E24)';

function path(d: string, fill = 'none', stroke = ink) {
  return `<path d="${d}" fill="${fill}" fill-rule="evenodd" stroke="${stroke}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export function naturalHand(hand: Handshape, bases: number[], lengths: number[], thumb: string,
  special: string | undefined, detailed: boolean, dView?: 'front' | 'three-quarter') {
  if (dView) {
    const side = dView === 'three-quarter';
    // A closed aperture sits against the outside contour. The seam joins its
    // rim to the silhouette where the middle fingertip meets the thumb pad.
    const contour = side
      ? 'M44 121Q42 110 34 102C25 91 28 76 39 75Q43 68 53 71Q59 63 68 70L69 36C69 27 81 27 81 36L80 65C91 61 105 68 109 78C114 90 103 96 94 98Q78 105 77 121'
      : 'M41 121Q39 109 33 101C25 90 28 77 39 75Q43 68 52 71Q57 64 64 69L65 36C65 27 77 27 77 36L76 64C87 62 99 66 104 75C111 86 104 95 93 98Q77 105 75 121';
    const opening = side
      ? 'M84 72C92 69 101 74 102 80C103 86 95 91 87 89C78 87 77 77 84 72Z'
      : 'M78 73C85 70 95 72 97 79C99 85 92 90 84 89C75 88 71 79 78 73Z';
    const folds = side
      ? 'M39 75Q34 80 39 86M53 71Q47 76 51 82M68 70Q61 73 64 79M102 80Q106 78 109 78'
      : 'M39 75Q34 80 39 86M52 71Q46 75 50 81M64 69Q58 73 61 79M97 79Q101 76 104 75';
    return path(contour + ' ' + opening, paper) + path(folds);
  }
  if (hand.thumb === 'between-ring-little' || hand.thumb === 'between-middle-ring') {
    const padCount = hand.thumb === 'between-ring-little' ? 3 : 2;
    const heel = path('M44 121Q42 110 35 101Q27 91 30 78Q32 69 42 68L80 68Q92 72 90 89Q88 102 79 108Q75 113 75 121', paper);
    const foldedBeside = Array.from({ length: 4 - padCount }, (_, index) => {
      const x = 35 + index * 12;
      return path(`M${x - 4} 80Q${x - 6} 67 ${x + 1} 66Q${x + 8} 66 ${x + 9} 79`, paper);
    });
    const thumbX = 39 + (3 - padCount) * 12;
    const restingThumb = path(`M60 100Q54 91 ${thumbX} 88Q${thumbX - 6} 81 ${thumbX + 2} 79L77 80Q90 83 85 94`, paper);
    const pads = Array.from({ length: padCount }, (_, index) => {
      const x = 80 - index * 13;
      const y = 63 + index;
      const finger = path(`M${x - 6} ${y + 12}V${y + 6}Q${x - 6} ${y} ${x} ${y}
        Q${x + 6} ${y} ${x + 6} ${y + 6}V${y + 12}
        A6 6 0 0 1 ${x - 6} ${y + 12}Z`, paper);
      return finger + (detailed ? path(`M${x - 3} ${y + 11}q3-3 6 0`) : '');
    });
    return heel + foldedBeside.join('') + restingThumb + pads.join('');
  }
  if (special) {
    const openWrist = special.replace(/Z(?= M|$)/, '');
    const creases = hand.thumb === 'curve'
      ? 'M83 53Q80 57 80 61M83 90Q86 92 88 96'
      : 'M31 60q3-2 6-1M47 50q3-2 6-1M62 57q3-1 7 0M91 81q3 2 5 0';
    return path(openWrist, paper) + (detailed ? path(creases) : '');
  }
  if (hand.thumb === 'contact' && hand.fingers.every((finger) => finger === 'touching-thumb')) {
    const ring = 'M43 119C40 109 32 97 34 84C32 70 39 56 54 50C70 43 87 50 94 64C101 76 96 88 86 95Q75 105 76 119';
    return path(ring + ' M62 63C51 67 48 79 56 85C66 92 81 83 81 74C81 65 71 59 62 63Z', paper) +
      (detailed ? path('M85 58Q89 63 85 68M94 72Q89 72 83 77M46 62Q48 65 49 69') : '');
  }
  const fingers = hand.fingers.map((state, index) => {
    const x = bases[index];
    const splay = hand.spread * (1.1 - index) * 7;
    const tipX = x + (state === 'crossed' ? index === 0 ? -12 : 13 : splay);
    const tipY = 79 - lengths[index];
    if (state === 'extended' || state === 'crossed') {
      const finger = path(`M${x - 6} 81Q${x - 5} 64 ${tipX - 4} ${tipY + 2}
        C${tipX - 4} ${tipY - 5} ${tipX + 5} ${tipY - 6} ${tipX + 5} ${tipY + 1}
        Q${x + 6} 66 ${x + 6} 82`, paper);
      const detail = hand.facing === 'back'
        ? path(`M${tipX - 2} ${tipY + 5}q3-3 5 0`)
        : path(`M${(x + tipX) / 2 - 2} ${(tipY + 79) / 2}q3-1 5 0`);
      return finger + (detailed ? detail : '');
    }
    const knuckle = state === 'curled' ? 58 : state === 'bent' ? 62 : 68;
    return path(`M${x - 7} 84C${x - 8} 75 ${x - 7} ${knuckle} ${x} ${knuckle}
      C${x + 7} ${knuckle} ${x + 10} ${knuckle + 7} ${x + 8} ${knuckle + 13}
      Q${x + 5} ${knuckle + 18} ${x + 1} ${knuckle + 13}L${x - 1} ${knuckle + 9}`, paper) +
      (detailed ? path(`M${x - 5} ${knuckle + 6}q3-2 6 0`) : '');
  });
  const palm = path('M44 121Q45 114 40 108Q31 97 32 85Q33 78 38 76Q43 79 48 76Q54 78 60 75Q66 77 72 74Q84 72 87 85Q89 96 81 106Q76 112 76 121', paper);
  const [, , controlX, controlY, tipX, tipY] = thumb.match(/-?\d+/g)!.map(Number);
  const rootX = 77;
  const rootY = 94;
  const jointX = (rootX + tipX + 2 * controlX) / 4;
  const jointY = (rootY + tipY + 2 * controlY) / 4;
  const normal = (x: number, y: number) => {
    const length = Math.hypot(x, y);
    return [-y / length, x / length] as const;
  };
  const [baseNx, baseNy] = normal(jointX - rootX, jointY - rootY);
  const [tipNx, tipNy] = normal(tipX - jointX, tipY - jointY);
  const [jointNx, jointNy] = normal(tipX - rootX, tipY - rootY);
  const edge = (x: number, y: number, nx: number, ny: number, radius: number) =>
    [x + nx * radius, y + ny * radius] as const;
  const near = (from: readonly number[], to: readonly number[]) =>
    from.map((value, index) => value + (to[index] - value) * 0.28).join(' ');
  const outline = (sign: number) => {
    const base = edge(rootX, rootY, baseNx, baseNy, sign * 10);
    const bend = edge(jointX, jointY, jointNx, jointNy, sign * 7);
    const end = edge(tipX, tipY, tipNx, tipNy, sign * 6);
    const cap = edge(tipX + tipNy * 5, tipY - tipNx * 5, tipNx, tipNy, sign * 6);
    return { base, bend, end, cap };
  };
  const outside = outline(1);
  const inside = outline(-1);
  const digit = path(`M${outside.base.join(' ')} L${near(outside.bend, outside.base)}
    Q${outside.bend.join(' ')} ${near(outside.bend, outside.end)} L${outside.end.join(' ')}
    C${outside.cap.join(' ')} ${inside.cap.join(' ')} ${inside.end.join(' ')}
    L${near(inside.bend, inside.end)} Q${inside.bend.join(' ')} ${near(inside.bend, inside.base)}
    L${inside.base.join(' ')}`, paper);
  const crease = path(`M${jointX + jointNx * 4} ${jointY + jointNy * 4}
    Q${jointX + 2} ${jointY + 2} ${jointX - jointNx * 3} ${jointY - jointNy * 3}`);
  return fingers.reverse().join('') + palm + digit + crease;
}
