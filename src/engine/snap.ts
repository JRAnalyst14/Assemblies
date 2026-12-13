export interface Point {
  x: number;
  y: number;
}

export type PictureValue = string | number | boolean | PictureValue[];
export interface DataPicture {
  kind: 'strings' | 'lists' | 'dictionaries' | 'comprehensions' | 'file-handling';
  frames: { watch: string; value: PictureValue; scope?: number }[];
}

export interface Stroke {
  stroke: 'intake' | 'compression' | 'power' | 'exhaust';
  direction: 'up' | 'down';
  intake: 'open' | 'closed';
  exhaust: 'open' | 'closed';
  spark: boolean;
  rotation: number;
  gas: 'fresh' | 'compressed' | 'burning' | 'exhaust';
  caption: string;
}

export interface BrakeFrame {
  label: 'Rest' | 'Pull lever' | 'Pads grip' | 'Wheel slows';
  lever: number;
  pressure: number;
  piston: number;
  padGap: number;
  rotorSpeed: number;
  caption: string;
}

type PressureLevel = 'low' | 'medium' | 'high' | 'peak';
interface MachineFrame {
  label: string;
  caption: string;
  active: string;
  indicator: string;
}

export type MachineCycle =
  | { kind: 'turbojet'; frames: (MachineFrame & { pressure: PressureLevel; temperature: PressureLevel;
      shaftTurning: boolean; thrust: boolean })[] }
  | { kind: 'refrigerator'; inlet: { phase: 'vapour'; pressure: 'low' }; frames: (MachineFrame & {
      phase: 'vapour' | 'liquid' | 'cold mixture'; pressure: 'low' | 'high';
      heat: 'none' | 'out' | 'in'; location: string })[] }
  | { kind: 'motor'; frames: (MachineFrame & { current: 'forward' | 'reverse'; angle: number;
      force: 'opposed' | 'none'; rotation: 'clockwise' | 'counterclockwise' })[] };

export interface Exploded {
  outline: string;
  parts: Record<string, { exploded: Point; assembled: Point; ghost: { width: number; height: number }; shape: string }>;
  strokes?: Stroke[];
  brakeFrames?: BrakeFrame[];
  machineCycle?: MachineCycle;
}

export interface Part {
  sources?: { name: string; url: string }[];
  handshape?: string;
  id: string;
  label: string;
  kit: string;
  info: string;
  icon?: 'droplet' | 'spices' | 'leaf' | 'milk' | 'laptop' | 'notebook' | 'gear' | 'card-file-box'
    | 'weightlifter' | 'biceps' | 'leg' | 'sleeping' | 'shirt' | 'speech-balloon'
    | 'birthday-cake' | 'ruler' | 'check-mark' | 'printer'
    | 'mango' | 'bowl' | 'honey' | 'salt' | 'coffee' | 'kettle' | 'sugar' | 'lemon' | 'ice'
    | 'turmeric' | 'sugar-crystals' | 'black-pepper' | 'black-salt-cumin' | 'coffee-powder' | 'yogurt'
    | 'pose-cat-cow' | 'pose-child' | 'pose-down-dog' | 'pose-lunge'
    | 'pose-fold' | 'pose-rest' | 'pose-bound-angle' | 'pose-twist'
    | 'move-walk' | 'move-run' | 'move-recovery' | 'move-stretch' | 'move-march'
    | 'move-mini-squat' | 'move-wall-press' | 'move-side-lift' | 'move-calf-raise'
    | 'system-browser' | 'system-server' | 'system-lock' | 'system-certificate'
    | 'system-folder' | 'system-stage' | 'system-repo' | 'system-remote' | 'system-shield'
    | 'sign-hand' | 'sign-location' | 'sign-movement' | 'sign-orientation' | 'sign-face'
    | 'isl-community' | 'isl-grammar' | 'isl-dictionary' | 'isl-regions' | 'isl-spelling' | 'isl-teacher'
    | 'isl-pick-word' | 'isl-lookup' | 'isl-watch' | 'isl-compare' | 'isl-practise' | 'isl-ask-teacher';
  command?: string;
  color?: string;
  quantity?: string;
  copies?: number;
  tagline?: string;
  mono?: boolean;
}

export interface Slot extends Point {
  id: string;
  accepts: string;
  order: number;
  whyHere: string;
  label?: string;
  code?: string[];
  indent?: number;
  reveal?: string[];
  recipe?: { instruction: string; minutes?: number; safety?: string };
}

export interface Assembly {
  schemaVersion: 22 | 23 | 24 | 25 | 26 | 27;
  completionText?: string;
  id: string;
  title: string;
  section: string;
  summary?: string;
  level?: 'Beginner' | 'Intermediate' | 'Advanced';
  minutes?: number;
  keyIdea?: string;
  order?: number;
  featured?: boolean;
  language?: 'python';
  codeNote?: string;
  expectedOutput?: string;
  variants?: Variant[];
  series?: { id: string; title: string; position: number; description?: string; mark?: 'weave' | 'data-boxes' };
  category: string;
  accent: string;
  canvas: { width: 1000; height: 600 };
  layout?: 'timeline' | 'stack' | 'exploded' | 'handshape';
  handshapeLanguage?: 'asl' | 'isl';
  learningAidNote?: string;
  learningAid?: { name: string; url: string }[];
  exploded?: Exploded;
  diagram?: { lanes: string[]; messages?: boolean };
  timelineStyle?: 'session' | 'intervals';
  nextLesson?: string;
  relatedLesson?: string;
  artworkRef?: string;
  dataPicture?: DataPicture;
  methodTitle?: string;
  groups?: Partial<Record<number, { instruction: string }>>;
  silhouette?: string;
  silhouetteDetails?: string;
  sources?: { name: string; url: string }[];
  finaleImage?: { src: string; credit?: string; placeholder?: boolean };
  links?: { from: string; to: string }[];
  finale?: { type: 'packet'; path: string[]; locked?: boolean } | { type: 'draw'; layers: string[] }
    | { type: 'steam' | 'bubbles' } | { type: 'blend'; color: string };
  parts: Part[];
  slots: Slot[];
}

export interface Variant {
  pictureValues?: PictureValue[];
  id: string;
  label: string;
  description: string;
  changes: Record<string, string[]>;
  expectedOutput: string;
  expectError?: boolean;
  errorNote?: string;
  show: string[];
  hide: string[];
}

export interface SnapState {
  placed: Partial<Record<string, string>>;
}

export type SnapResult = { ok: true } | { ok: false; reason: string };

export function resetState(): SnapState {
  return { placed: {} };
}

export function createEngine(assembly: Assembly) {
  const slotsById = new Map(assembly.slots.map((slot) => [slot.id, slot]));
  const copiesByPart = new Map(assembly.parts.map((part) => [part.id, part.copies ?? 1]));
  const totalSteps = Math.max(...assembly.slots.map(({ order }) => order));

  function currentStep(state: SnapState): number | null {
    let firstOpen = totalSteps + 1;
    for (const slot of assembly.slots) {
      if (!Object.hasOwn(state.placed, slot.id)) firstOpen = Math.min(firstOpen, slot.order);
    }
    return firstOpen <= totalSteps ? firstOpen : null;
  }

  function isComplete(state: SnapState): boolean {
    return currentStep(state) === null;
  }

  function remainingCopies(state: SnapState, partId: string): number {
    let remaining = copiesByPart.get(partId) ?? 0;
    for (const placed of Object.values(state.placed)) {
      if (placed === partId) remaining--;
    }
    return Math.max(0, remaining);
  }

  function trySnap(state: SnapState, partId: string, slotId: string): SnapResult {
    const slot = slotsById.get(slotId);
    if (!slot) return { ok: false, reason: 'Choose an outlined slot.' };
    if (slot.accepts !== partId) return { ok: false, reason: 'Choose a different part for this slot.' };
    if (Object.hasOwn(state.placed, slotId)) return { ok: false, reason: 'This slot is already filled.' };
    if (remainingCopies(state, partId) === 0) return { ok: false, reason: 'All copies of this part are placed.' };
    if (slot.order !== currentStep(state)) return { ok: false, reason: slot.whyHere };

    state.placed = { ...state.placed, [slotId]: partId };
    return { ok: true };
  }

  return { trySnap, isComplete, currentStep, totalSteps, remainingCopies };
}
