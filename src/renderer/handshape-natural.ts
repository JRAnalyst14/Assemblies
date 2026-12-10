import type { Handshape } from '../engine/handshapes';

const paper = 'var(--paper, #F7F3EA)';
const ink = 'var(--ink, #1F1E24)';

function path(d: string, fill = 'none', stroke = ink) {
  return `<path d="${d}" fill="${fill}" fill-rule="evenodd" stroke="${stroke}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export function naturalHand(hand: Handshape, bases: number[], lengths: number[], thumb: string,
  special?: string, contactCreases?: string) {
  if (special) {
    const openWrist = special.replace(/Z(?= M|$)/, '');
    const creases = contactCreases ?? (hand.thumb === 'curve'
      ? 'M83 53Q80 57 80 61M83 90Q86 92 88 96'
      : 'M31 60q3-2 6-1M47 50q3-2 6-1M62 57q3-1 7 0M91 81q3 2 5 0');
    return path(openWrist, paper) + path(creases);
  }
  if (hand.thumb === 'contact' && hand.fingers.every((finger) => finger === 'touching-thumb')) {
    const ring = 'M43 119C40 109 32 97 34 84C32 70 39 56 54 50C70 43 87 50 94 64C101 76 96 88 86 95Q75 105 76 119';
    return path(ring + ' M62 63C51 67 48 79 56 85C66 92 81 83 81 74C81 65 71 59 62 63Z', paper) +
      path('M85 58Q89 63 85 68M94 72Q89 72 83 77M46 62Q48 65 49 69');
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
      return finger + detail;
    }
    const knuckle = state === 'curled' ? 58 : state === 'bent' ? 62 : 68;
    return path(`M${x - 7} 84C${x - 8} 75 ${x - 7} ${knuckle} ${x} ${knuckle}
      C${x + 7} ${knuckle} ${x + 10} ${knuckle + 7} ${x + 8} ${knuckle + 13}
      Q${x + 5} ${knuckle + 18} ${x + 1} ${knuckle + 13}L${x - 1} ${knuckle + 9}`, paper) +
      path(`M${x - 5} ${knuckle + 6}q3-2 6 0`);
  });
  const palm = path('M44 121Q45 114 40 108Q31 97 32 85Q33 78 38 76Q43 79 48 76Q54 78 60 75Q66 77 72 74Q84 72 87 85Q89 96 81 106Q76 112 76 121', paper);
  const thumbEnds = thumb.match(/-?\d+/g)!.map(Number);
  const [tipX, tipY] = thumbEnds.slice(-2);
  const jointX = (80 + tipX) / 2 + 7;
  const jointY = (91 + tipY) / 2 + 2;
  const digit = path(`M73 99Q76 92 ${jointX - 4} ${jointY + 2}L${tipX - 4} ${tipY + 3}
    Q${tipX - 7} ${tipY - 2} ${tipX - 1} ${tipY - 4}Q${tipX + 3} ${tipY - 5} ${tipX + 5} ${tipY}
    L${jointX + 4} ${jointY}Q${jointX + 7} ${jointY + 10} 83 99`, paper);
  return fingers.reverse().join('') + palm + digit +
    path(`M${jointX - 2} ${jointY + 2}q3 2 5 0M73 101q-5 3-9 2`);
}
