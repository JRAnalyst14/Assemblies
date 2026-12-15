import { minimumSearchLength, searchCatalog, type SearchEntry } from './discovery';

export function mountSearch(entries: readonly SearchEntry[]) {
  const button = document.querySelector<HTMLButtonElement>('#open-search')!;
  const dialog = document.querySelector<HTMLDialogElement>('#search-dialog')!;
  const input = dialog.querySelector('input')!;
  const closeButton = dialog.querySelector<HTMLButtonElement>('#close-search')!;
  const results = dialog.querySelector<HTMLElement>('#search-results')!;
  const status = dialog.querySelector<HTMLElement>('#search-count')!;
  let matches: SearchEntry[] = [];
  let selected = -1;

  function select(index: number) {
    results.children[selected]?.setAttribute('aria-selected', 'false');
    selected = index;
    const option = results.children[index];
    if (option) {
      option.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function choose(entry: SearchEntry) {
    dialog.close();
    if (document.documentElement.hasAttribute('data-not-found')) location.assign(new URL('#' + entry.id, document.baseURI));
    else location.hash = entry.id;
  }

  function render() {
    select(-1);
    matches = searchCatalog(entries, input.value);
    results.replaceChildren(...matches.map((entry, index) => {
      const option = document.createElement('li');
      option.id = `search-option-${index}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      const title = document.createElement('span');
      title.textContent = entry.title;
      const kind = document.createElement('small');
      kind.textContent = entry.kind;
      option.append(title, kind);
      option.addEventListener('click', () => choose(entry));
      return option;
    }));
    status.textContent = input.value.trim().length < minimumSearchLength
      ? `Type at least ${minimumSearchLength} characters to search.`
      : `${matches.length} ${matches.length === 1 ? 'result' : 'results'}`;
  }

  function open() {
    if (dialog.open) return;
    button.focus();
    input.value = '';
    render();
    dialog.showModal();
    input.focus();
  }
  button.addEventListener('click', open);
  document.querySelector('#missing-search')?.addEventListener('submit', (event) => {
    event.preventDefault();
    open();
    input.value = document.querySelector<HTMLInputElement>('#missing-query')!.value;
    render();
  });
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.contains(document.activeElement) || document.activeElement === document.body) button.focus();
  });
  document.addEventListener('keydown', (event) => {
    const focus = document.activeElement;
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !document.querySelector('dialog[open]') &&
        !focus?.matches('input, textarea, select') && !(focus instanceof HTMLElement && focus.isContentEditable)) {
      event.preventDefault();
      open();
    }
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const next = document.activeElement === input ? closeButton : input;
    event.preventDefault();
    next.focus();
  });
  input.addEventListener('input', render);
  input.addEventListener('keydown', (event) => {
    if (!matches.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      select(selected === -1 && direction < 0 ? matches.length - 1
        : (selected + direction + matches.length) % matches.length);
    } else if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      choose(matches[Math.max(0, selected)]);
    }
  });
  return () => { if (dialog.open) dialog.close(); };
}
