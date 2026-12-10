import type { Handshape } from '../engine/handshapes';
import { naturalHand } from './handshape-natural';
import { rigSvg } from './handshape-rig';
import { pendingRigLetters } from './handshape-rig-poses';

const thumbPaths: Record<Handshape['thumb'], string> = {
  side: 'M79 88Q92 82 90 60', across: 'M81 86Q73 76 58 72',
  out: 'M80 86Q87 81 104 79', under: 'M81 88Q76 84 66 82',
  'between-index-middle': 'M78 87Q74 76 73 63',
  'between-middle-ring': 'M78 87Q67 77 61 63',
  'between-ring-little': 'M78 87Q61 79 48 64',
  contact: 'M81 87Q99 77 87 61', curve: 'M81 87Q94 83 104 76',
  middle: 'M82 88Q82 71 65 50', parallel: 'M81 89Q98 70 97 43',
  'over-little': 'M81 88Q62 84 45 75',
};

const openCurve = 'M43 116C34 100 29 82 37 64C45 46 64 38 84 47C96 52 102 62 98 68C93 75 88 67 82 63C73 57 62 58 56 68C49 79 53 91 64 94C72 96 83 90 90 85C100 78 107 88 99 95C91 102 83 109 76 117Z';
const indexContact = 'M41 116C37 108 31 99 31 88L28 52C27 44 37 43 39 51L44 74L44 37C44 29 55 29 56 37L57 72L62 43C63 34 74 36 73 44L70 70C74 60 85 57 93 64C100 70 100 82 94 90L84 101L77 116Z M79 71A7 8 0 1 0 93 71A7 8 0 1 0 79 71Z';
const curledContact = 'M42 119Q42 108 35 99Q28 89 33 80Q36 75 42 76Q43 69 50 69Q54 63 62 65Q64 59 72 61L73 37Q73 30 79 30Q85 30 85 37L84 66C94 65 102 71 102 80C102 90 94 95 86 99Q77 105 77 119Z M77 73C71 72 68 76 69 81C70 87 76 89 82 86C89 84 92 79 88 75C85 72 81 72 77 73Z';
const dDetails = 'M61 65Q56 68 58 74M50 69Q46 73 49 79M42 76Q39 80 43 85M88 75Q93 73 97 76M69 81Q63 83 58 89';
export type HandshapeStyle = 'bold' | 'natural' | 'rig';

export function handSvg(hand: Handshape, { style = 'natural', size = 120, rigStudy = false, dView = 'three-quarter' }: {
  style?: HandshapeStyle; size?: number; rigStudy?: boolean; dView?: 'front' | 'three-quarter';
} = {}) {
  if (style === 'rig' && (rigStudy || !pendingRigLetters.has(hand.id))) {
    const rig = rigSvg(hand.id, size);
    if (rig) return rig;
  }
  const side = hand.facing === 'side';
  const palm = side ? 'M43 75Q38 83 42 101L47 118H75L82 98Q87 86 80 75Z' : 'M35 76Q29 84 34 101L42 118H76L84 97Q89 88 83 76Z';
  const xs = side ? [77, 66, 55, 45] : [77, 64, 51, 38];
  const lengths = [39, 45, 40, 31];
  const fingers = hand.fingers.map((state, index) => {
    const x = xs[index];
    const y = 79 - (index === 3 ? -2 : 0);
    const tip = y - lengths[index];
    const splay = hand.spread * (1.1 - index) * 7;
    switch (state) {
      case 'extended': return `M${x} ${y}Q${x + splay / 2} ${tip + 14} ${x + splay} ${tip}`;
      case 'curled': return `M${x} ${y}Q${x + 4} ${tip - 7} ${x + 23} ${tip + 15}`;
      case 'bent': return `M${x} ${y}v-15q5-6 8 2v8`;
      case 'closed': return `M${x} ${y + 1}v-9q5-7 8 0v5`;
      case 'crossed': return `M${x} ${y}Q${x} ${tip + 14} ${x + (index === 0 ? -12 : 13)} ${tip}`;
      case 'touching-thumb': return `M${x} ${y}Q${Math.max(x + 4, 75)} 48 87 61`;
    }
  });
  const tube = (path: string) => `<path d="${path}" fill="none" stroke="var(--ink, #1F1E24)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="var(--paper, #F7F3EA)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
  const mirror = hand.facing === 'back' ? -1 : 1;
  const narrow = hand.facing === 'edge' || hand.facing === 'down' ? 0.83 : 1;
  const outline = (path: string) => `<path d="${path}" fill="var(--paper, #F7F3EA)" fill-rule="evenodd" stroke="var(--ink, #1F1E24)" stroke-width="2" stroke-linejoin="round"/>`;
  const isD = hand.thumb === 'contact' && hand.fingers[0] === 'extended';
  const special = side && hand.thumb === 'curve' && hand.fingers.every((finger) => finger === 'curled')
    ? openCurve
    : hand.thumb === 'contact'
      ? hand.fingers[0] === 'touching-thumb' ? indexContact
        : hand.fingers[0] === 'extended' ? curledContact : undefined
      : undefined;
  const isO = hand.fingers.every((finger) => finger === 'touching-thumb');
  const drawing = style !== 'bold'
    ? naturalHand(hand, xs, lengths, thumbPaths[hand.thumb], isO || isD ? undefined : special, size >= 110, isD ? dView : undefined)
    : special ? outline(special) + (isD ? '<path d="' + dDetails + '" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/>' : '')
      : fingers.map(tube).join('') + outline(palm) + tube(thumbPaths[hand.thumb]);
  const viewBox = Math.abs(hand.tilt) <= 20 ? '17 21 98 107' : '0 12 120 125';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="handshape-svg" data-handshape-style="${style === 'bold' ? 'bold' : 'natural'}" viewBox="${viewBox}" aria-hidden="true"><g transform="translate(60 76) rotate(${hand.tilt}) scale(${mirror * narrow} 1) translate(-60 -76)">${drawing}</g></svg>`;
}
