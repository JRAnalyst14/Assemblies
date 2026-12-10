import type { Digit } from './handshape-rig-model';

export type FingerAngles = readonly [number, number, number];
type ThumbAngles = readonly [number, number];
type View = 'front' | 'side' | 'three-quarter';
export interface RigPose {
  fingers: readonly [FingerAngles, FingerAngles, FingerAngles, FingerAngles];
  thumb: ThumbAngles;
  view: View;
  rotation: number;
  zOrder: readonly Digit[];
  nails: readonly Digit[];
}

const straight: FingerAngles = [0, 0, 0];
const folded: FingerAngles = [-10, 160, 30];
const curled: FingerAngles = [3, 115, 53];
const tucked: FingerAngles = [-4, 140, 35];
const foldedPad: FingerAngles = [153, 51, 86];
const thumbAcross: ThumbAngles = [-65, -34];
const thumbOut: ThumbAngles = [58, 23];
const nearThumb = ['little', 'ring', 'middle', 'index', 'thumb'] as const;
const underFingers = ['thumb', 'little', 'ring', 'middle', 'index'] as const;

function pose(fingers: RigPose['fingers'], thumb: ThumbAngles, options: Partial<Omit<RigPose, 'fingers' | 'thumb'>> = {}): RigPose {
  return { fingers, thumb, view: 'front', rotation: 0, zOrder: nearThumb, nails: [], ...options };
}

// Studies remain visible on the comparison sheet while lessons use natural art.
export const pendingRigLetters: ReadonlySet<string> = new Set(['M', 'N', 'O']);

// Each tuple starts with the knuckle angle from straight up, followed by
// turns at the next joints. These numbers are pose data in degrees.
export const rigPoses: Readonly<Record<string, RigPose>> = {
  A: pose([folded, folded, folded, tucked], [14, -9], { zOrder: underFingers }),
  B: pose([straight, straight, straight, straight], thumbAcross),
  C: pose([[28, 64, 19], [26, 68, 15], [23, 67, 14], [20, 67, 17]], [65, 13], { view: 'side', rotation: -16 }),
  D: pose([[-10, 0, 0], [25, 85, 55], curled, folded], [60, -45], { view: 'three-quarter', zOrder: ['little', 'ring', 'index', 'middle', 'thumb'] }),
  E: pose([curled, curled, curled, tucked], [-85, -8], { zOrder: underFingers, nails: ['index', 'middle', 'ring', 'little'] }),
  F: pose([[25, 85, 55], [-3, 0, 0], [-8, 0, 0], [-18, 2, 0]], [70, -50]),
  G: pose([[7, 0, 0], folded, tucked, tucked], [22, -17], { view: 'side', rotation: -76 }),
  H: pose([[10, 0, 0], [9, 0, 0], folded, tucked], [-63, -24], { view: 'side', rotation: -75 }),
  I: pose([folded, folded, folded, [-8, 0, 0]], thumbAcross),
  K: pose([[3, 0, 0], [-23, 0, 0], folded, tucked], [-18, -25]),
  L: pose([straight, folded, folded, tucked], thumbOut),
  M: pose([foldedPad, [151, 49, 92], foldedPad, tucked], [-68, -31], { zOrder: underFingers, nails: ['index', 'middle', 'ring'] }),
  N: pose([foldedPad, [151, 49, 92], tucked, tucked], [-36, -55], { zOrder: underFingers, nails: ['index', 'middle'] }),
  O: pose([[10, 100, 55], [27, 75, 52], [43, 60, 42], [62, 50, 30]], [65, -55], { view: 'three-quarter' }),
  P: pose([[3, 0, 0], [-23, 0, 0], folded, tucked], [-18, -25], { view: 'side', rotation: 108 }),
  Q: pose([[7, 0, 0], folded, tucked, tucked], [22, -17], { view: 'side', rotation: 151 }),
  R: pose([[-15, -2, 1], [17, 1, -2], folded, tucked], thumbAcross,
    { zOrder: ['little', 'ring', 'index', 'middle', 'thumb'], nails: ['index', 'middle'] }),
  S: pose([folded, folded, folded, folded], [-60, -25]),
  T: pose([curled, folded, folded, folded], [-18, -5], { zOrder: ['little', 'ring', 'middle', 'thumb', 'index'] }),
  U: pose([[-4, 0, 0], [2, 0, 0], folded, tucked], thumbAcross),
  V: pose([[12, 1, 0], [-13, -1, 0], folded, tucked], thumbAcross),
  W: pose([[14, 1, 0], [-2, 0, 0], [-16, -1, 0], tucked], [-76, -12]),
  X: pose([[0, 74, 35], folded, folded, tucked], [-69, -27]),
  Y: pose([folded, folded, folded, [-30, -4, 0]], thumbOut),
};
