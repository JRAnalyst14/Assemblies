import type { Assembly } from '../engine/snap';

export function createSourceLink(source: { name: string; url: string }) {
  const link = document.createElement('a');
  link.href = source.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = source.name;
  return link;
}

export function addSources(host: Element, sources: NonNullable<Assembly['sources']>, title = 'Recipe sources', linkOnly = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sources-button';
  button.textContent = 'Sources';
  button.setAttribute('aria-haspopup', 'dialog');
  const dialog = document.createElement('dialog');
  dialog.className = 'sources-dialog';
  const heading = document.createElement('h2');
  dialog.setAttribute('aria-label', title);
  if (linkOnly) button.setAttribute('aria-label', title);
  heading.textContent = title;
  const list = document.createElement('ul');
  for (const source of sources) {
    const entry = document.createElement('li');
    entry.append(createSourceLink(source));
    if (linkOnly) entry.append(' (link only)');
    list.append(entry);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.addEventListener('click', () => dialog.close());
  button.addEventListener('click', () => {
    dialog.showModal();
    list.querySelector('a')?.focus();
  });
  dialog.addEventListener('close', () => button.focus());
  dialog.append(heading, list, close);
  host.append(button, dialog);
}
