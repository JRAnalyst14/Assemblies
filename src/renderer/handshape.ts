import type { Handshape } from '../engine/handshapes';
import { naturalHand } from './handshape-natural';

export function handSvg(hand: Handshape, { size = 120 }: { size?: number } = {}) {
  const mirror = hand.facing === 'back' ? -1 : 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="handshape-svg" data-handshape-style="natural"
    data-handshape-version="3" viewBox="-5.5 -5.3 11 11.2" aria-hidden="true"><g transform="translate(0 .6) rotate(${hand.tilt}) scale(${mirror} 1) translate(0 -.6)">${naturalHand(hand, size >= 110)}</g></svg>`;
}
