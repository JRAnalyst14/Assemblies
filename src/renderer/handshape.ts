import type { Handshape } from '../engine/handshapes';
import { naturalHand } from './handshape-natural';

export function handSvg(hand: Handshape, { size = 120, leftHanded = false }: { size?: number; leftHanded?: boolean } = {}) {
  if (hand.twoHand) {
    const pose = hand.twoHand;
    const layers = pose.depthOrder.map((role) => {
      const component = pose.hands.find((item) => item.role === role)!;
      const [dx, dy] = component.fingertipDirection;
      const heading = Math.atan2(dx, -dy) * 180 / Math.PI;
      const { x, y, rotation } = pose.producingTransform;
      const placement = role === 'producing' ? `translate(${x} ${y}) rotate(${rotation})` : '';
      const facing = component.palmNormal[2] < 0 ? 'back' : component.facing;
      return `<g data-hand-role="${role}" transform="${placement} rotate(${heading + component.tilt})">${naturalHand({
        ...component, facing, id: '',
      }, size >= 110, role === 'producing')}</g>`;
    }).join('');
    const camera = pose.camera === 'reader-oblique' ? 'skewY(-8)' : '';
    const viewBox = pose.viewBox ?? [-5.8, -5.1, 14, 12.2];
    const [left, , width] = viewBox;
    const mirrorOffset = pose.viewBox ? 2 * left + width : 2.4;
    const mirror = leftHanded && pose.mirrorLeft ? `translate(${mirrorOffset} 0) scale(-1 1)` : 'scale(1 1)';
    return `<svg xmlns="http://www.w3.org/2000/svg" class="handshape-svg" data-handshape-style="natural"
      data-handshape-version="3" data-handshape-hands="2" viewBox="${viewBox.join(' ')}" aria-hidden="true"><g transform="${mirror} ${camera}">${layers}</g></svg>`;
  }
  const mirror = hand.facing === 'back' ? -1 : 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="handshape-svg" data-handshape-style="natural"
    data-handshape-version="3" viewBox="-5.5 -5.3 11 11.2" aria-hidden="true"><g transform="translate(0 .6) rotate(${hand.tilt}) scale(${mirror} 1) translate(0 -.6)">${naturalHand(hand, size >= 110)}</g></svg>`;
}
