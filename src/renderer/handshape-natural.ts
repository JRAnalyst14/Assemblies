import type { Handshape } from '../engine/handshapes';

const paper = 'var(--paper, #F7F3EA)';
const ink = 'var(--ink, #1F1E24)';

function path(d: string, fill = 'none', stroke = ink) {
  return `<path d="${d}" fill="${fill}" fill-rule="evenodd" stroke="${stroke}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export function naturalHand(hand: Handshape, bases: number[], lengths: number[], thumb: string,
  special: string | undefined, detailed: boolean, dView?: 'front' | 'three-quarter') {
  if (dView) {
    // The contact sits at the outer silhouette. The small break is the seam between the fingertips.
    if (dView === 'front') {
      return path('M40 121Q39 110 32 100C25 90 28 77 37 75Q40 69 48 70Q54 64 62 68L63 36C63 27 75 27 75 36L75 63C82 61 88 64 94 71Q97 75 94 78Q91 81 87 77C82 72 76 72 72 75C68 78 70 85 76 86Q82 88 87 82Q91 79 94 82Q97 86 92 91C86 97 80 101 76 107Q72 114 73 121', paper) +
        path('M37 75Q33 81 37 87M48 70Q43 76 48 82M62 68Q56 71 60 78') +
        (detailed ? path('M68 84Q62 85 57 91') : '');
    }
    return path('M45 121Q42 110 35 101C26 91 27 81 35 78Q38 71 47 73Q51 66 59 69L61 37C62 29 73 28 74 36L75 64Q85 62 97 73Q102 77 99 81Q96 85 92 81C86 75 75 74 73 80C70 87 80 93 88 88L93 85Q98 82 100 87Q103 92 97 96Q83 104 77 111L76 121', paper) +
      path('M35 78Q33 84 39 88M47 73Q44 80 50 84M59 69Q55 74 60 80') +
      (detailed ? path('M73 85Q66 89 60 96') : '');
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
