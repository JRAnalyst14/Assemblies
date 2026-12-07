import type { Assembly, SnapState } from '../engine/snap';
import { canonicalSlots } from '../engine/code';
import { tokenizePython } from './python';

export function mountCodePanel(panel: HTMLElement, assembly: Assembly) {
  panel.hidden = !assembly.language;
  if (!assembly.language) return;

  const title = document.createElement('h2');
  title.id = 'code-title';
  title.textContent = 'Python';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'code-copy';
  copy.textContent = 'Copy code';
  const header = document.createElement('div');
  header.className = 'code-heading';
  header.append(title, copy);
  const code = document.createElement('div');
  code.className = 'code-lines';
  code.setAttribute('role', 'region');
  code.setAttribute('aria-label', 'Python code');
  const placeholder = document.createElement('p');
  placeholder.className = 'code-placeholder';
  placeholder.textContent = 'Your code appears here as you build.';
  const status = document.createElement('div');
  status.className = 'sr-only';
  status.setAttribute('aria-live', 'polite');
  const output = document.createElement('section');
  output.className = 'code-output';
  output.setAttribute('aria-labelledby', 'output-title');
  const outputTitle = document.createElement('h3');
  outputTitle.id = 'output-title';
  outputTitle.textContent = 'Output';
  const stdout = document.createElement('pre');
  stdout.textContent = assembly.expectedOutput ?? '';
  output.append(outputTitle, stdout);
  output.hidden = true;
  panel.append(header, code);
  if (assembly.codeNote) {
    const note = document.createElement('p');
    note.className = 'code-note';
    note.textContent = assembly.codeNote;
    panel.append(note);
  }
  panel.append(output, status);

  const slots = canonicalSlots(assembly.slots);
  let source = '';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(source);
      status.textContent = 'Code copied.';
    } catch {
      status.textContent = 'Copy unavailable. Select the code to copy it.';
    }
  });

  return {
    update(state: SnapState, complete: boolean, newest?: string) {
      const lines = slots.flatMap((slot) => Object.hasOwn(state.placed, slot.id)
        ? (slot.code ?? []).map((text) => ({ text, slotId: slot.id })) : []);
      source = lines.map(({ text }) => text).join('\n');
      copy.disabled = !lines.length;
      output.hidden = !complete;
      code.replaceChildren(...(lines.length ? lines.map(({ text, slotId }, index) => {
        const row = document.createElement('div');
        row.className = 'code-line';
        if (newest === slotId) row.classList.add('code-new');
        const number = document.createElement('span');
        number.className = 'code-number';
        number.setAttribute('aria-hidden', 'true');
        number.textContent = String(index + 1);
        const content = document.createElement('code');
        content.append(...tokenizePython(text).map(({ text, kind }) => {
          const token = document.createElement('span');
          token.className = `python-${kind}`;
          token.textContent = text;
          return token;
        }));
        row.append(number, content);
        return row;
      }) : [placeholder]));
      const revealed = lines.filter(({ slotId }) => slotId === newest);
      status.textContent = revealed.length
        ? `Added ${revealed.length === 1 ? 'line' : 'lines'}: ${revealed.map(({ text }) => text).join('. ')}`
        : '';
    },
  };
}
