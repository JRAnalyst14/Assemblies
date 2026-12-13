import aslCatalog from '../../content/handshapes/asl.json' with { type: 'json' };
import islCatalog from '../../content/handshapes/isl.json' with { type: 'json' };
import type { Assembly } from './snap.ts';

const fingers = ['extended', 'curled', 'bent', 'closed', 'crossed', 'touching-thumb'] as const;
const thumbs = ['side', 'across', 'out', 'under', 'between-index-middle', 'between-middle-ring',
  'between-ring-little', 'contact', 'curve', 'middle', 'parallel', 'over-little'] as const;
const faces = ['front', 'side', 'edge', 'down', 'back'] as const;
export interface HandPose {
  fingers: (typeof fingers[number])[];
  thumb: typeof thumbs[number];
  facing: typeof faces[number];
  tilt: number;
  spread: number;
}

type Role = 'producing' | 'supporting';
type Vector = [number, number, number];
type Landmark = 'palm' | 'wrist' | 'side-edge' | 'thumb-tip' | 'index-pad' | 'middle-pad' | 'ring-pad' | 'little-pad';
export interface TwoHandPose {
  hands: [HandPose & { role: Role; palmNormal: Vector; fingertipDirection: Vector },
    HandPose & { role: Role; palmNormal: Vector; fingertipDirection: Vector }];
  producingTransform: { x: number; y: number; rotation: number };
  contacts: { producing: Landmark; supporting: Landmark; kind: 'touch' | 'cross' | 'stack' | 'gap' }[];
  depthOrder: [Role, Role];
  camera: 'reader-front' | 'reader-oblique';
  viewBox?: [number, number, number, number];
  mirrorLeft: boolean;
}

export interface Handshape extends HandPose {
  id: string;
  description: string;
  twoHand?: TwoHandPose;
  profile?: 'round-opening';
  status: 'draft' | 'approved';
  lessonUse?: boolean;
  sources: { name: string; url: string }[];
  review?: string;
  reviewedBy?: string;
  reviewedOn?: string;
  method?: string;
}

function validPose(hand: HandPose) {
  return Array.isArray(hand.fingers) && hand.fingers.length === 4 &&
    hand.fingers.every((finger) => fingers.includes(finger)) &&
    thumbs.includes(hand.thumb) && faces.includes(hand.facing) &&
    Number.isFinite(hand.tilt) && Math.abs(hand.tilt) <= 180 &&
    Number.isFinite(hand.spread) && hand.spread >= 0 && hand.spread <= 1;
}

function validTwoHand(pose: TwoHandPose) {
  const roles = ['producing', 'supporting'];
  const validRoles = (values: unknown) => Array.isArray(values) && values.length === 2 &&
    roles.every((role) => values.includes(role));
  const vector = (value: unknown) => Array.isArray(value) && value.length === 3 &&
    value.every(Number.isFinite) && Math.hypot(...value) > 0;
  const landmarks = ['palm', 'wrist', 'side-edge', 'thumb-tip', 'index-pad', 'middle-pad', 'ring-pad', 'little-pad'];
  return !!pose && Array.isArray(pose.hands) && validRoles(pose.hands.map((hand) => hand?.role)) &&
    pose.hands.every((hand) => !!hand && validPose(hand) && vector(hand.palmNormal) && vector(hand.fingertipDirection)) &&
    !!pose.producingTransform && [pose.producingTransform.x, pose.producingTransform.y,
      pose.producingTransform.rotation].every(Number.isFinite) &&
    Array.isArray(pose.contacts) && pose.contacts.length > 0 && pose.contacts.every((contact) =>
      !!contact && landmarks.includes(contact.producing) && landmarks.includes(contact.supporting) &&
      ['touch', 'cross', 'stack', 'gap'].includes(contact.kind)) &&
    validRoles(pose.depthOrder) && ['reader-front', 'reader-oblique'].includes(pose.camera) &&
    (pose.viewBox === undefined || (Array.isArray(pose.viewBox) && pose.viewBox.length === 4 &&
      pose.viewBox.every(Number.isFinite) && pose.viewBox[2] > 0 && pose.viewBox[3] > 0)) &&
    typeof pose.mirrorLeft === 'boolean';
}

function validateApproval(hand: Handshape) {
  if (hand.status !== 'approved') return;
  const { reviewedBy, reviewedOn, method } = hand;
  if (typeof reviewedBy !== 'string' || !reviewedBy.trim() ||
      typeof method !== 'string' || !method.trim() ||
      typeof reviewedOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(reviewedOn) ||
      !Number.isFinite(Date.parse(reviewedOn)) ||
      new Date(reviewedOn).toISOString().slice(0, 10) !== reviewedOn) {
    throw new Error('Approved handshape ' + hand.id + ' requires reviewedBy, a valid reviewedOn date, and method.');
  }
}

export function validateHandshapeCatalog(value: unknown): Map<string, Handshape> {
  if (!Array.isArray(value)) throw new Error('Expected a handshape catalog.');
  const entries = new Map<string, Handshape>();
  for (const hand of value) {
    if (!hand || typeof hand.id !== 'string' || !/^[A-Z]$/.test(hand.id) || entries.has(hand.id) ||
        typeof hand.description !== 'string' || !hand.description.trim() ||
        !validPose(hand) ||
        (hand.lessonUse !== undefined && typeof hand.lessonUse !== 'boolean') ||
        !['draft', 'approved'].includes(hand.status) || !Array.isArray(hand.sources) ||
        hand.sources.length < 2 || hand.sources.some((item: Handshape['sources'][number]) =>
          !item?.name || typeof item.url !== 'string' || !item.url.startsWith('https://') || !URL.canParse(item.url))) {
      throw new Error('Invalid or duplicated handshape: ' + hand?.id);
    }
    if (hand.twoHand !== undefined && !validTwoHand(hand.twoHand)) {
      throw new Error('Invalid two-hand descriptor: ' + hand.id);
    }
    if (hand.profile !== undefined && (hand.profile !== 'round-opening' || hand.id !== 'O' || hand.twoHand)) {
      throw new Error('Invalid handshape profile: ' + hand.id);
    }
    validateApproval(hand);
    entries.set(hand.id, hand);
  }
  return entries;
}

export const aslHandshapes = validateHandshapeCatalog(aslCatalog);
export const islHandshapes = validateHandshapeCatalog(islCatalog);

export function handshapesFor(lesson: Pick<Assembly, 'handshapeLanguage'>): ReadonlyMap<string, Handshape> {
  return lesson.handshapeLanguage === 'isl' ? islHandshapes : aslHandshapes;
}

export function validateHandshapeLessons(assemblies: readonly Assembly[], allowDraft = false,
  aslEntries: ReadonlyMap<string, Handshape> = aslHandshapes) {
  for (const lesson of assemblies) {
    const entries = lesson.handshapeLanguage === 'isl' ? handshapesFor(lesson) : aslEntries;
    for (const part of lesson.parts) {
      if (!part.handshape) continue;
      const hand = entries.get(part.handshape);
      if (!hand) throw new Error(lesson.id + ': unknown handshape ' + part.handshape);
      if (hand.lessonUse === false) throw new Error(lesson.id + ': handshape ' + hand.id + ' is disabled for lesson use.');
      validateApproval(hand);
      if (hand.status !== 'approved' && !allowDraft) {
        throw new Error(lesson.id + ': handshape ' + hand.id + ' is draft. Production requires approval.');
      }
    }
  }
}
