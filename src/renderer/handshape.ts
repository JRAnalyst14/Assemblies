import type { Handshape } from '../engine/handshapes';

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

export function handSvg(hand: Handshape) {
  const palm = 'M35 76Q29 84 34 101L42 118H76L84 97Q89 88 83 76Z';
  const xs = [77, 64, 51, 38];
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
  return `<svg xmlns="http://www.w3.org/2000/svg" class="handshape-svg" viewBox="-5 0 130 150" aria-hidden="true"><g transform="translate(60 76) rotate(${hand.tilt}) scale(${mirror * narrow} 1) translate(-60 -76)">${fingers.map(tube).join('')}<path d="${palm}" fill="var(--paper, #F7F3EA)" stroke="var(--ink, #1F1E24)" stroke-width="2"/>${tube(thumbPaths[hand.thumb])}</g></svg>`;
}
