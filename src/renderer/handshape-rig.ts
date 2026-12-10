import { digits, handModel, type Digit } from './handshape-rig-model';
import { rigPoses, type RigPose } from './handshape-rig-poses';

const ink = 'var(--ink, #1F1E24)';
const paper = 'var(--paper, #F7F3EA)';
const radians = (degrees: number) => degrees * Math.PI / 180;
type Point = readonly [number, number];

export function rigJoints(digit: Digit, pose: RigPose): Point[] {
  const model = handModel.digits[digit];
  const angles = digit === 'thumb' ? pose.thumb : pose.fingers[digits.indexOf(digit)];
  const projection = { front: 1, 'three-quarter': 0.86, side: 0.67 }[pose.view];
  const joints: Point[] = [[model.root[0] * projection, model.root[1]]];
  let angle = 0;
  for (const [index, length] of model.lengths.entries()) {
    const [x, y] = joints[index];
    angle += radians(angles[index]);
    joints.push([x + length * Math.sin(angle), y - length * Math.cos(angle)]);
  }
  return joints;
}

const points = (point: Point) => point.map((value) => value.toFixed(3)).join(' ');

function tubePath(joints: Point[]) {
  const toward = (joint: Point, neighbor: Point): Point =>
    [joint[0] + (neighbor[0] - joint[0]) * 0.24, joint[1] + (neighbor[1] - joint[1]) * 0.24];
  const curves = joints.slice(1, -1).map((joint, index) =>
    'L' + points(toward(joint, joints[index])) + 'Q' + points(joint) + ' ' +
      points(toward(joint, joints[index + 2])));
  return 'M' + points(joints[0]) + curves.join('') + 'L' + points(joints.at(-1)!);
}

function digitDetail(joints: Point[], width: number, nail: boolean, folded: boolean) {
  const marks = joints.slice(1, -1).slice(0, folded ? 2 : 1).map((joint, index) => {
    const next = joints[index + 2];
    const angle = Math.atan2(next[1] - joint[1], next[0] - joint[0]);
    return `M-.24 0Q0 .10 .24 0` + '|' + points(joint) + '|' + (angle * 180 / Math.PI + 90);
  });
  if (nail) {
    const tip = joints.at(-1)!;
    const previous = joints.at(-2)!;
    const angle = Math.atan2(tip[1] - previous[1], tip[0] - previous[0]);
    marks.push('M-.25 .16Q0 -.02 .25 .16|' + points(tip) + '|' + (angle * 180 / Math.PI + 90));
  }
  return marks.map((entry) => {
    const [d, position, rotation] = entry.split('|');
    return `<path d="${d}" transform="translate(${position}) rotate(${rotation}) scale(${width})"
      fill="none" stroke="${ink}" stroke-width=".08" stroke-linecap="round"/>`;
  }).join('');
}

export function rigSvg(letter: string, size: number) {
  const pose = rigPoses[letter];
  if (!pose) return undefined;
  const { width, length } = handModel.palm;
  const halfWidth = width * { front: 1, 'three-quarter': 0.86, side: 0.67 }[pose.view] / 2;
  const palm = `M${-halfWidth * .62} ${length}Q${-halfWidth * .65} 3.7 ${-halfWidth * .85} 3.2
    Q${-halfWidth * 1.12} 2 ${-halfWidth} .5Q${-halfWidth} -.3 0 -.3Q${halfWidth} -.3 ${halfWidth} .5
    Q${halfWidth * 1.12} 2 ${halfWidth * .85} 3.2Q${halfWidth * .65} 3.7 ${halfWidth * .62} ${length}`;
  const tubes = pose.zOrder.map((digit) => {
    const joints = rigJoints(digit, pose);
    const d = tubePath(joints);
    const { width } = handModel.digits[digit];
    const folded = digit !== 'thumb' && Math.abs(pose.fingers[digits.indexOf(digit)][1]) > 45;
    // One joined stroke per pass keeps paper continuous across the joints.
    return `<g data-digit="${digit}" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${d}" stroke="${ink}" stroke-width="${width}"/>
      <path d="${d}" stroke="${paper}" stroke-width="${width - handModel.outline * 2}"/>
      ${size >= 110 ? digitDetail(joints, width, pose.nails.includes(digit), folded) : ''}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="handshape-svg" data-handshape-style="rig"
    viewBox="-5 -5.5 10 11" aria-hidden="true">
    <g transform="rotate(${pose.rotation})"><path d="${palm}" fill="${paper}" stroke="${ink}"
      stroke-width="${handModel.outline}" stroke-linejoin="round" stroke-linecap="round"/>${tubes}</g></svg>`;
}
