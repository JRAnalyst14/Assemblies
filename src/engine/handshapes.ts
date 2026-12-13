import aslCatalog from '../../content/handshapes/asl.json' with { type: 'json' };
import islCatalog from '../../content/handshapes/isl.json' with { type: 'json' };
import type { Assembly } from './snap.ts';

const fingers = ['extended', 'curled', 'bent', 'closed', 'crossed', 'touching-thumb'] as const;
const thumbs = ['side', 'across', 'out', 'under', 'between-index-middle', 'between-middle-ring',
  'between-ring-little', 'contact', 'curve', 'middle', 'parallel', 'over-little'] as const;
const faces = ['front', 'side', 'edge', 'down', 'back'] as const;
export interface Handshape {
  id: string;
  description: string;
  fingers: (typeof fingers[number])[];
  thumb: typeof thumbs[number];
  facing: typeof faces[number];
  tilt: number;
  spread: number;
  status: 'draft' | 'approved';
  lessonUse?: boolean;
  sources: { name: string; url: string }[];
  review?: string;
  reviewedBy?: string;
  reviewedOn?: string;
  method?: string;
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
        !Array.isArray(hand.fingers) || hand.fingers.length !== 4 ||
        !hand.fingers.every((finger: typeof fingers[number]) => fingers.includes(finger)) ||
        !thumbs.includes(hand.thumb) || !faces.includes(hand.facing) ||
        !Number.isFinite(hand.tilt) || Math.abs(hand.tilt) > 180 ||
        !Number.isFinite(hand.spread) || hand.spread < 0 || hand.spread > 1 ||
        (hand.lessonUse !== undefined && typeof hand.lessonUse !== 'boolean') ||
        !['draft', 'approved'].includes(hand.status) || !Array.isArray(hand.sources) ||
        hand.sources.length < 2 || hand.sources.some((item: Handshape['sources'][number]) =>
          !item?.name || typeof item.url !== 'string' || !item.url.startsWith('https://') || !URL.canParse(item.url))) {
      throw new Error('Invalid or duplicated handshape: ' + hand?.id);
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
