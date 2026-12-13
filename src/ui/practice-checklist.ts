import type { Assembly } from '../engine/snap';
import { createSourceLink } from './sources';

export function createPracticeChecklist(assembly: Assembly) {
  const panel = document.createElement('section');
  panel.className = 'tutorial-card practice-checklist';
  panel.setAttribute('aria-labelledby', 'practice-checklist-title');
  panel.hidden = true;
  const heading = document.createElement('h2');
  heading.id = 'practice-checklist-title';
  heading.textContent = 'Try it';
  const list = document.createElement('ol');
  for (const slot of assembly.slots.toSorted((a, b) => a.order - b.order)) {
    const part = assembly.parts.find(({ id }) => id === slot.accepts)!;
    const item = document.createElement('li');
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    label.append(checkbox, part.label);
    item.append(label);
    list.append(item);
  }
  const resources = document.createElement('ul');
  for (const source of assembly.learningAid ?? []) {
    const item = document.createElement('li');
    item.append(createSourceLink(source));
    resources.append(item);
  }
  panel.append(heading, list, resources);
  return panel;
}
