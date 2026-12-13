import type { Assembly } from './snap';
import { deafReviewPhrase } from './handshapes.ts';

export const islOrientationId = 'indian-sign-language-what-to-know-first';

export const islPracticeId = 'indian-sign-language-try-a-lookup';

export const islNoteId = 'isl-fingerspelling-note';

export function isIslLesson(id: string) {
  return id === islOrientationId || id === islPracticeId || id === islNoteId;
}

export function validateIslOrientation(lesson: Assembly) {
  if (!isIslLesson(lesson.id)) return;
  const practice = lesson.id === islPracticeId;
  const noteLesson = lesson.id === islNoteId;
  const notice = 'This lesson has not yet been reviewed by a Deaf ISL signer.';
  const claims = [
    lesson.title, lesson.summary, lesson.keyIdea, lesson.completionText, lesson.methodTitle,
    lesson.learningAidNote === notice || (noteLesson && lesson.learningAidNote ===
      'Drawn from written descriptions; not yet reviewed by a Deaf ISL signer.') ? undefined : lesson.learningAidNote,
    ...lesson.parts.flatMap(({ label, info, tagline, quantity }) => [label, info, tagline, quantity]),
    ...lesson.slots.flatMap(({ label, whyHere, recipe }) => [label, whyHere, recipe?.instruction, recipe?.safety]),
  ];
  const banned = /\b(?:universal|official language|eighth schedule|all isl|always two[- ]handed|approved by|reviewed by)\b/i;
  const practiceBanned = /\b(?:approved|the correct sign|official sign|one sign for)\b/i;
  const noteBanned = /\b(?:official|used everywhere|spell note naturally|how signers spell note)\b/i;
  const nationalForm = /\b(?:one|single|same|only|uniform|standard)\b[^.!?]*\b(?:national|nationwide|pan[- ]indian|across india|throughout india|every sign|all regions)\b|\b(?:national|nationwide|pan[- ]indian)\s+(?:form|version|standard|sign)\b/i;
  if (claims.some((claim) => claim && (banned.test(noteLesson ? claim.replace(deafReviewPhrase, '') : claim) || nationalForm.test(claim) ||
      ((practice || noteLesson) && practiceBanned.test(claim)) || (noteLesson && noteBanned.test(claim))))) {
    throw new Error('ISL lesson contains a prohibited claim.');
  }
  if (noteLesson) return;
  if (practice) {
    const advice = new Set(lesson.slots.filter(({ order }) => order === 1 || order === 5).map(({ accepts }) => accepts));
    for (const { id, sources } of lesson.parts) {
      if (advice.has(id) ? sources !== undefined : new Set(sources?.map(({ url }) => url)).size < 2) {
        throw new Error('ISL practice requires two distinct sources per claim and none on advice steps.');
      }
    }
    return;
  }
  if (lesson.parts.some(({ sources }) => new Set(sources?.map(({ url }) => url)).size < 2)) {
    throw new Error('Each ISL orientation part needs at least two distinct sources.');
  }
}
