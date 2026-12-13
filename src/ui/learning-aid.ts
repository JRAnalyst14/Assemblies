import type { Handshape } from '../engine/handshapes';
import type { Assembly } from '../engine/snap';
import { createSourceLink } from './sources';

export function signIssueUrl(title: string) {
  const url = new URL('https://github.com/JRAnalyst14/Assemblies/issues/new');
  url.search = new URLSearchParams({ template: 'sign-accuracy.yml', lesson: title }).toString();
  return url.href;
}

function signErrorLink(title: string, label = 'Report a sign error') {
  const link = document.createElement('a');
  link.href = signIssueUrl(title);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = label;
  return link;
}

export function handshapeReviewText(hand: Handshape) {
  if (hand.status !== 'approved' || !hand.reviewedBy || !hand.method) return undefined;
  if (hand.reviewerKind === 'author-chart-check') return 'Checked against the ISLRTC chart. Not reviewed by a Deaf signer.';
  if (hand.reviewerKind === 'deaf-signer-review') return 'Reviewed by a Deaf ISL signer.';
  const method = hand.method.trim();
  const comparison = /^Compared with ([^;]+)(?:;\s*(.*))?$/i.exec(method);
  const reviewer = 'Reviewed by ' + hand.reviewedBy;
  if (!comparison) return reviewer + '. ' + method;
  const [, sources, caveat] = comparison;
  const against = reviewer + ' against ' + sources.replace(/\.$/, '') + '.';
  return caveat ? against + ' ' + caveat[0].toUpperCase() + caveat.slice(1) : against;
}

export function createHandshapeReviewNotes(title: string, hands: readonly Handshape[]) {
  const notes = new Map<string, string[]>();
  for (const hand of hands) {
    const text = handshapeReviewText(hand);
    if (text) notes.set(text, [...(notes.get(text) ?? []), hand.id]);
  }
  if (!notes.size) return undefined;
  const container = document.createElement('div');
  container.className = 'handshape-review-notes';
  for (const [text, letters] of notes) {
    const line = document.createElement('p');
    line.append((notes.size > 1 || letters.length < hands.length ? letters.join(', ') + ' · ' : '') + text + ' ',
      signErrorLink(title));
    container.append(line);
  }
  return container;
}

export function mountLearningAid(host: Element, assembly: Assembly) {
  const note = document.createElement('aside');
  note.className = 'learning-aid';
  note.setAttribute('aria-label', 'Learning aid');
  const heading = document.createElement('strong');
  heading.textContent = 'Learning aid';
  const text = document.createElement('p');
  text.textContent = assembly.learningAidNote ?? 'Sign languages are full languages with their own grammar. These original drawings are a learning aid. For authoritative instruction, use Deaf-led resources.';
  const resources = document.createElement('ul');
  for (const source of assembly.learningAid ?? []) {
    const item = document.createElement('li');
    item.append(createSourceLink(source));
    resources.append(item);
  }
  note.append(heading, text, resources, signErrorLink(assembly.title,
    assembly.learningAidNote && assembly.layout !== 'handshape' ? 'Report an error' : undefined));
  if (assembly.layout === 'handshape') {
    const handedness = document.createElement('p');
    handedness.textContent = 'Either hand can be used. Use your dominant hand for ordinary fingerspelling. Drawn as the viewer sees the hand.';
    note.insertBefore(handedness, resources);
  }
  host.prepend(note);
}
