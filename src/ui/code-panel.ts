import type { Assembly, SnapState, Variant } from '../engine/snap';
import { applyVariant } from '../engine/code';
import { tokenizePython } from './python';

export function mountCodePanel(panel: HTMLElement, assembly: Assembly, related?: Pick<Assembly, 'id' | 'title'>) {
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
  const error = document.createElement('p');
  error.className = 'code-error-note';
  error.hidden = true;
  output.append(outputTitle, stdout, error);
  output.hidden = true;
  panel.append(header, code);
  if (assembly.codeNote) {
    const note = document.createElement('p');
    note.className = 'code-note';
    note.textContent = assembly.codeNote;
    if (related) {
      const link = document.createElement('a');
      link.href = `#${encodeURIComponent(related.id)}`;
      link.textContent = related.title;
      note.append(' ', link, '.');
    }
    panel.append(note);
  }
  panel.append(output, status);

  const original = applyVariant(assembly);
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
    update(state: SnapState, complete: boolean, newest?: string, variant?: Variant) {
      const program = variant ? applyVariant(assembly, variant) : original;
      const lines = program.lines.filter(({ slotId }) => Object.hasOwn(state.placed, slotId));
      stdout.textContent = program.expectedOutput;
      error.textContent = program.errorNote ?? '';
      error.hidden = !complete || !program.errorNote;
      source = lines.map(({ text }) => text).join('\n');
      copy.disabled = !lines.length;
      output.hidden = !complete;
      code.replaceChildren(...(lines.length ? lines.map(({ text, slotId, edited }, index) => {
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
        if (edited) {
          row.classList.add('code-edited');
          const badge = document.createElement('span');
          badge.className = 'code-edited-label';
          badge.textContent = 'edited';
          row.append(badge);
        }
        return row;
      }) : [placeholder]));
      const revealed = lines.filter(({ slotId }) => slotId === newest);
      status.textContent = revealed.length
        ? `Added ${revealed.length === 1 ? 'line' : 'lines'}: ${revealed.map(({ text }) => text).join('. ')}`
        : '';
    },
  };
}
