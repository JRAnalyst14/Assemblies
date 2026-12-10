import type { Assembly } from '../engine/snap';

export function signIssueUrl(title: string) {
  const url = new URL('https://github.com/JRAnalyst14/Assemblies/issues/new');
  url.search = new URLSearchParams({ template: 'sign-accuracy.yml', lesson: title }).toString();
  return url.href;
}

export function mountLearningAid(host: Element, assembly: Assembly) {
  const note = document.createElement('aside');
  note.className = 'learning-aid';
  note.setAttribute('aria-label', 'Learning aid');
  const heading = document.createElement('strong');
  heading.textContent = 'Learning aid';
  const text = document.createElement('p');
  text.textContent = 'Sign languages are full languages with their own grammar. These original drawings are a learning aid. For authoritative instruction, use Deaf-led resources.';
  const resources = document.createElement('ul');
  for (const source of assembly.learningAid ?? []) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = source.name;
    item.append(link);
    resources.append(item);
  }
  const report = document.createElement('a');
  report.href = signIssueUrl(assembly.title);
  report.target = '_blank';
  report.rel = 'noopener noreferrer';
  report.textContent = 'Report a sign error';
  note.append(heading, text, resources, report);
  if (assembly.layout === 'handshape') {
    const handedness = document.createElement('p');
    handedness.textContent = 'Either hand can be used. Use your dominant hand for ordinary fingerspelling. Drawn as the viewer sees the hand.';
    note.insertBefore(handedness, resources);
  }
  host.prepend(note);
}
