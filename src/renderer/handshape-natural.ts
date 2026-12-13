import type { HandPose, Handshape } from '../engine/handshapes';
import { naturalDigits, naturalHandProportions as model, type NaturalDigit } from './handshape-natural-proportions';

const paper = 'var(--paper, #F7F3EA)';
const ink = 'var(--ink, #1F1E24)';
const path = (d: string, fill = 'none') =>
  `<path d="${d}" fill="${fill}" fill-rule="evenodd" stroke="${ink}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`;

const thumbTurns: Record<Handshape['thumb'], readonly [number, number]> = {
  side: [-65, -99], across: [-135, -163], out: [-29, -18],
  under: [-148, -179], 'between-index-middle': [-112, -118],
  'between-middle-ring': [-132, -137], 'between-ring-little': [-153, -151],
  middle: [-101, -125], parallel: [-67, -91], 'over-little': [-161, -149],
  contact: [-44, -102], curve: [-37, -10],
};

const center = (index: number) => model.palm.width * (1.5 - index) / 4;
const halfPalm = model.palm.width / 2;
const wrist = model.palm.length;
type Point = readonly [number, number];

function extendedFinger(digit: NaturalDigit, x: number, knuckle: number, lean: number, detail: boolean, back: boolean) {
  const { width, length } = model.fingers[digit];
  const half = width / 2;
  const tipHalf = half * (1 - model.tipTaper);
  const ux = Math.sin(lean);
  const uy = -Math.cos(lean);
  const tipY = -length + tipHalf;
  const transform = `matrix(${-uy} ${ux} ${-ux} ${-uy} ${x} ${knuckle})`;
  const outline = path(`M${-half} 0 L${-tipHalf} ${tipY}
    A${tipHalf} ${tipHalf} 0 0 1 ${tipHalf} ${tipY} L${half} 0`, paper);
  const crease = back ? `M${-half * .56} ${tipY + .18}q${half * .56} -.19 ${half * 1.12} 0`
    : `M${-half * .53} ${-length * .53}q${half * .53} -.10 ${half * 1.06} 0`;
  return `<g data-extended-finger="${digit}" transform="${transform}">${outline}${detail ? path(crease) : ''}</g>`;
}

function foldedFinger(digit: NaturalDigit, x: number, deep: boolean, detail: boolean) {
  const { width, length } = model.fingers[digit];
  const half = width / 2;
  const top = -length * (deep ? .30 : .24);
  const pad = deep ? length * .31 : -.14;
  return path(`M${x - half} ${pad}V${top + half}
    A${half} ${half} 0 0 1 ${x + half} ${top + half}V${pad}
    A${half} ${half} 0 0 1 ${x - half} ${pad}Z`, paper) +
    (detail ? path(`M${x - width * .26} ${pad + .07}q${width * .26} -.19 ${width * .52} 0`) : '');
}

function palm(top: string) {
  return path(`M${-halfPalm * .63} ${wrist}Q${-halfPalm * .67} ${wrist * .83} ${-halfPalm * .82} ${wrist * .75}
    Q${-halfPalm * 1.06} ${wrist * .52} ${-halfPalm} .65
    ${top}
    Q${halfPalm * 1.12} ${wrist * .49} ${halfPalm * .80} ${wrist * .75}
    Q${halfPalm * .62} ${wrist * .89} ${halfPalm * .62} ${wrist}`, paper);
}

function thumb(pose: Handshape['thumb'], detail: boolean) {
  const { width, length, padWidth } = model.thumb;
  const root: Point = [halfPalm * .57, wrist * .57];
  const [first, second] = thumbTurns[pose].map((degrees) => degrees * Math.PI / 180);
  const edge = ([x, y]: Point, angle: number, offset: number): Point =>
    [x - Math.sin(angle) * offset, y + Math.cos(angle) * offset];
  const joint: Point = [root[0] + Math.cos(first) * length * .54, root[1] + Math.sin(first) * length * .54];
  const padRadius = padWidth / 2;
  const remaining = length * .46 - padRadius;
  const tip: Point = [joint[0] + Math.cos(second) * remaining, joint[1] + Math.sin(second) * remaining];
  const near = ([x, y]: Point, [otherX, otherY]: Point) => [x + (otherX - x) * .28, y + (otherY - y) * .28].join(' ');
  const side = (sign: number) => ({
    root: edge(root, first, width * .56 * sign),
    joint: edge(joint, (first + second) / 2, width * .5 * sign),
    tip: edge(tip, second, padRadius * sign),
  });
  const a = side(1);
  const b = side(-1);
  const edgePath = path(`M${a.root.join(' ')} L${near(a.joint, a.root)}
    Q${a.joint.join(' ')} ${near(a.joint, a.tip)} L${a.tip.join(' ')}
    A${padRadius} ${padRadius} 0 0 0 ${b.tip.join(' ')}
    L${near(b.joint, b.tip)} Q${b.joint.join(' ')} ${near(b.joint, b.root)} L${b.root.join(' ')}`, paper);
  const crease = (sign: number) => edge(joint, (first + second) / 2, width * .24 * sign).join(' ');
  return edgePath + (detail ? path(`M${crease(1)}Q${joint[0] + .10} ${joint[1] + .07} ${crease(-1)}`) : '');
}

function contactHand(hand: { id: string }) {
  const type = hand.id;
  const inner = { F: .6, O: 1, D: .8 }[type as 'F' | 'O' | 'D']! / 2;
  const outer = model.thumb.width * .8;
  const ringX = type === 'O' ? .78 : 2.35;
  const ringY = type === 'D' ? 1.02 : type === 'O' ? -.38 : -.03;
  const hole = `M${ringX - inner} ${ringY}a${inner} ${inner} 0 1 0 ${inner * 2} 0
    a${inner} ${inner} 0 1 0 ${-inner * 2} 0Z`;
  const ring = `C${ringX + outer * .56} ${ringY - outer} ${ringX + outer} ${ringY - outer * .49} ${ringX + outer} ${ringY}
    C${ringX + outer} ${ringY + outer * .74} ${ringX + outer * .51} ${ringY + outer} ${ringX} ${ringY + outer}`;
  if (type === 'O') {
    const { index, middle, ring: ringFinger, little } = model.fingers;
    const crest = -middle.length * .65;
    const thumbPad = model.thumb.padWidth;
    const littleJoin = -halfPalm + little.width * .86;
    const ringJoin = littleJoin + ringFinger.width * .83;
    const middleJoin = ringJoin + middle.width * .84;
    const contactX = ringX + inner + index.width * .72;
    const contactY = ringY + .10;
    const contour = `M-1.26 ${wrist}Q-1.25 4.57 -1.67 3.75Q-2.22 2.50 -1.87 .65
      C-1.84 -.08 -2.25 -1.20 ${littleJoin} ${crest + .48}
      Q${littleJoin + .24} ${crest + .03} ${ringJoin} ${crest + .16}
      Q${ringJoin + .31} ${crest - .12} ${middleJoin} ${crest}
      C1.59 ${crest} 2.18 -1.20 ${contactX} ${contactY}
      C${contactX + thumbPad * .25} .42 1.98 .90 1.60 1.17
      C1.27 1.48 1.80 2.79 1.25 4.33L1.20 ${wrist}`;
    const folds = `M${littleJoin} ${crest + .48}q-.13 .52 .12 .93
      M${ringJoin} ${crest + .16}q.08 .44 .41 .80
      M${middleJoin} ${crest}q.36 .28 .57 .74`;
    const contact = `M${ringX + inner} ${ringY}Q${contactX - .28} ${contactY + .16} ${contactX} ${contactY}`;
    const thumbFold = 'M.12 .57Q.33 .83 .32 1.16';
    return path(contour + ' ' + hole, paper) + path(folds + contact + thumbFold);
  }
  const knuckles = type === 'D'
    ? 'C-1.65 .57 -1.57 .14 -1.20 .13Q-.98 .11 -.86 .31Q-.67 -.12 -.32 -.03Q-.12 -.01 .02 .19Q.56 -.25 .98 -.14'
    : 'Q-1.92 .20 -1.40 0';
  const indexCurve = type === 'F'
    ? `C-.46 .05 .23 -.04 .86 -.26C1.19 -.38 1.34 -.87 1.72 -1.06Q1.98 -1.21 ${ringX} ${ringY - outer}`
    : `Q1.27 -.25 ${ringX} ${ringY - outer}`;
  const outline = `M${-halfPalm * .63} ${wrist}Q-1.28 4.55 -1.64 4.0Q-2.21 2.84 -2.0 .78
    ${knuckles} ${indexCurve}
    ${ring} Q${halfPalm * .81} 3.04 1.58 4.31Q1.24 4.91 1.21 ${wrist}`;
  const folds = type === 'D' ? 'M-.86 .31q-.20 .18 -.13 .43M.02 .19q-.20 .19 -.15 .43'
    : 'M1.55 -.66q.03 .15 .15 .22';
  const contact = `M${ringX + inner} ${ringY}Q${ringX + outer * .65} ${ringY + .13} ${ringX + outer} ${ringY + .05}`;
  return path(outline + ' ' + hole, paper) + path(contact + folds);
}

function hookInThreeQuarterView(detailed: boolean) {
  const { width, length } = model.fingers.index;
  const half = width / 2;
  const height = length * .60;
  const reach = width * 1.43;
  const hook = path(`M${-half} .12V${-height + half}
    Q${-half} ${-height} .12 ${-height}Q${reach * .61} ${-height} ${reach} ${-height + width}
    Q${reach + half * .63} ${-height + width * 1.58} ${reach - half * .28} ${-height + width * 1.72}
    Q${reach - half * .96} ${-height + width * 1.87} ${reach - half * 1.64} ${-height + width * 1.31}
    L.38 ${-height + width}Q${half} ${-height + width * 1.16} ${half} .12`, paper);
  const fist = palm('Q-1.91 .18 -1.51 .12Q-1.28 -.49 -.81 -.28Q-.53 -.58 -.13 -.30Q.16 -.46 .52 -.13Q1.55 -.03 2 .74');
  const folds = path('M-1.51 .12q.20 .29 .16 .72M-.81 -.28q.31 .27 .25 .68M.85 .3Q1.24 .64 1.17 1.17');
  const knuckle = detailed ? path(`M.76 ${-height + .48}q.28 .04 .36 .30`) : '';
  return `<g transform="translate(0 .5) rotate(-19) scale(-1 1) translate(0 -.5)">${fist}${thumb('under', detailed)}${folds}${hook}${knuckle}</g>`;
}

function roundOpening(detailed: boolean) {
  const reach = model.fingers.index.length * .72;
  const tip = model.fingers.index.width * .42;
  const pad = model.thumb.padWidth;
  // The fingertips meet outside the palm, on the side of the opening.
  const contour = `M-1.35 ${wrist}Q-1.5 4.35 -2.07 3.50
    C-2.80 2.36 -2.60 .10 -1.76 -1.22C-1.51 -1.73 -1.20 -1.68 -.99 -1.60
    C-.74 -2.18 -.24 -2.26 .06 -2.06C.50 -2.54 1.04 -2.38 1.25 -2.10
    C1.88 -2.28 2.33 -1.79 2.46 -1.37Q${reach + tip} -.64 ${reach} .34
    Q${reach + pad * .28} .86 2.39 1.43C1.81 2.21 1.06 2.73 1.11 3.81L1.28 ${wrist}
    M1.14 -1.09C.33 -1.16 -.10 -.49 .10 .29C.23 .85 .96 1.02 1.53 .64
    C2.23 .15 2.01 -.99 1.14 -1.09Z`;
  const seams = `M1.53 .64Q2.11 .51 ${reach} .34M-.99 -1.60q.25 .45 .24 .94
    M.06 -2.06q.29 .35 .30 .81M1.25 -2.10q.38 .28 .45 .70`;
  return path(contour, paper) + path(seams) +
    (detailed ? path('M.13 1.24Q.57 1.45 .96 1.33') : '');
}

export function naturalHand(hand: HandPose & Pick<Handshape, 'id' | 'profile'>, detailed: boolean, thumbBehind = false) {
  if (hand.profile === 'round-opening') return roundOpening(detailed);
  if (hand.id === 'X') return hookInThreeQuarterView(detailed);
  const contact = hand.id === 'F' || hand.id === 'D' || hand.id === 'O';
  const foldedOver = hand.thumb === 'between-ring-little' ? 3 : hand.thumb === 'between-middle-ring' ? 2 : 0;
  const spread = hand.spread;
  const extended = naturalDigits.map((digit, index) => {
    const state = hand.fingers[index];
    if (state !== 'extended' && state !== 'crossed') return '';
    const lean = state === 'crossed' ? (index === 0 ? -.37 : .30) :
      hand.id === 'D' || hand.id === 'L' ? 0 : spread * (1.05 - index) * .20;
    return extendedFinger(digit, center(index), 0, lean, detailed, hand.facing === 'back');
  }).reverse().join('');
  if (contact) return extended + contactHand(hand);
  if (hand.id === 'C') {
    const radius = model.thumb.width * 1.21;
    const shell = `M-1.22 ${wrist}Q-1.3 4.52 -1.72 3.7C-2.48 2.06 -2.0 .28 -.82 -.49
      Q.48 -1.33 ${radius} -.49Q2.21 .04 1.93 .48Q1.67 .86 1.16 .48
      Q.25 -.19 -.42 .58Q-1.03 1.38 -.57 2.17Q-.03 2.85 1.23 1.89
      Q1.77 1.47 2.03 1.95Q2.28 2.45 1.59 2.96Q1.04 3.59 1.23 ${wrist}`;
    return path(shell, paper) + (detailed ? path('M1.19 -.66q-.23 .21 -.18 .41M1.34 1.83q.12 .23 .31 .32') : '');
  }
  const closed = naturalDigits.map((digit, index) =>
    hand.fingers[index] === 'extended' || hand.fingers[index] === 'crossed' || index < foldedOver
      ? '' : foldedFinger(digit, center(index), false, false)).reverse().join('');
  const handTop = `Q${-halfPalm} .06 ${-halfPalm * .68} .05Q-.93 .16 -.61 .02Q-.23 .13 .07 .0Q.49 .08 .77 -.03Q${halfPalm} -.25 ${halfPalm} .74`;
  const folds = naturalDigits.slice(0, foldedOver).map((digit, index) =>
    `<g data-folded-pad>${foldedFinger(digit, center(index), true, detailed)}</g>`).reverse().join('');
  const bentTips = foldedOver ? '' : naturalDigits.map((digit, index) =>
    hand.fingers[index] === 'bent' ? foldedFinger(digit, center(index), true, detailed) : '').reverse().join('');
  if (thumbBehind && hand.thumb === 'under') {
    return thumb(hand.thumb, false) + extended + closed + palm(handTop) + bentTips + folds;
  }
  return extended + closed + palm(handTop) + (hand.thumb === 'under'
    ? thumb(hand.thumb, detailed) + bentTips
    : bentTips + thumb(hand.thumb, detailed)) + folds;
}
