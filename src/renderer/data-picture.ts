import type { DataPicture, PictureValue } from '../engine/snap';

function node(tag: string, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function values(value: PictureValue): PictureValue[] {
  return Array.isArray(value) ? value : [value];
}

export function renderDataPicture(host: HTMLElement, picture: DataPicture, step: number,
  frames = picture.frames.map(({ value }) => value)) {
  host.replaceChildren();
  host.dataset.pictureStep = String(step);
  if (!step) {
    host.append(node('p', 'Place the first code block to see the data.'));
    delete host.dataset.pictureValue;
    return;
  }
  const state = frames[step - 1];
  host.dataset.pictureValue = JSON.stringify(state);
  const title = (text: string) => host.append(node('p', text, 'picture-heading'));
  const row = (items: PictureValue[], options: { active?: number; slice?: number; walk?: boolean; slide?: boolean;
    sort?: PictureValue[]; characters?: boolean; tag?: boolean } = {}) => {
    const container = node('div', '', 'picture-row');
    container.classList.toggle('picture-characters', !!options.characters);
    container.classList.toggle('picture-tag', !!options.tag);
    items.forEach((item, index) => {
      const itemBox = node('span', '', 'picture-indexed');
      const caption = node('span', String(index), 'picture-index');
      const cell = node('span', item === ' ' ? '·' : String(item), 'picture-cell');
      cell.classList.toggle('picture-space', item === ' ');
      cell.classList.toggle('picture-active', index === options.active);
      cell.classList.toggle('picture-slice', index < (options.slice ?? 0));
      if (options.slice && picture.kind === 'lists') {
        if (index === 0) cell.prepend('[');
        if (index === options.slice - 1) cell.append(']');
      }
      if (options.walk) {
        itemBox.append(node('span', '↓', 'picture-pointer'));
        itemBox.style.setProperty('--pointer-delay', index * 240 + 'ms');
        itemBox.classList.toggle('picture-last', index === items.length - 1);
      }
      if (options.slide && index === items.length - 1) cell.classList.add('picture-enter');
      if (options.sort) {
        cell.classList.add('picture-sort');
        cell.style.setProperty('--sort-shift', (options.sort.indexOf(item) - index) * 22 + 'px');
      }
      if (item === ' ') cell.setAttribute('aria-label', 'space');
      itemBox.append(caption, cell);
      container.append(itemBox);
    });
    host.append(container);
  };
  const cards = (entries: PictureValue[], walk = false, previous: PictureValue[] = [], highlight = false) => {
    const list = node('div', '', 'picture-row picture-cards');
    const old = new Map(previous.map((entry) => [String(values(entry)[0]), String(values(entry)[1])]));
    entries.forEach((entry, index) => {
      const [key, value] = values(entry);
      const text = String(value);
      const card = node('span', '', 'picture-cell');
      card.classList.toggle('picture-active', highlight && index === 0);
      card.append(node('strong', String(key)), node('span', ' → '));
      const before = old.get(String(key));
      if (before && before !== text) card.append(node('del', before), ' ');
      card.append(text);
      if (previous.length && before === undefined) card.classList.add('picture-enter');
      if (walk) {
        card.prepend(node('span', '↓ ', 'picture-pointer'));
        card.style.setProperty('--pointer-delay', index * 240 + 'ms');
        card.classList.toggle('picture-last', index === entries.length - 1);
      }
      list.append(card);
    });
    host.append(list);
  };
  switch (picture.kind) {
    case 'strings':
      if (step < 3) {
        title(step === 1 ? 'Raw text' : 'Cleaned text');
        row(Array.from(String(state)), { characters: true });
      }
      else if (step === 3) {
        const [text, initial, slice] = values(state).map(String);
        title('Index 0: ' + initial + ' · Slice: ' + slice);
        row(Array.from(text), { active: 0, slice: slice.length, characters: true });
      } else if (step === 4) {
        const [words, joined] = values(state);
        title('Word groups');
        row(values(words));
        host.append(node('p', 'Joined: ' + joined, 'picture-result'));
      } else {
        host.append(node('p', 'Raw text: “' + String(frames[0]) + '”', 'picture-raw'));
        title('Name tag');
        row(Array.from(String(state)), { characters: true, tag: true });
      }
      break;
    case 'lists':
      title(['Playlist', 'Track appended', 'First two tracks', 'Sorted playlist', 'Loop order'][step - 1]);
      row(step === 3 ? values(values(state)[0]) : values(state), {
        slice: step === 3 ? values(values(state)[1]).length : undefined,
        slide: step === 2, walk: step === 5, sort: step === 4 ? values(frames[1]) : undefined,
      });
      break;
    case 'dictionaries':
      title(['Café menu', 'Look up matcha', 'Update and add', 'Look up cocoa', 'Loop over the pairs'][step - 1]);
      cards(step === 2 || step === 4 ? values(values(state)[0]) : values(state), step === 5,
        step === 3 ? values(frames[0]) : [], step === 2);
      if (step === 4) host.append(node('p', 'cocoa · missing → default ' + values(state)[1], 'picture-ghost'));
      break;
    case 'comprehensions':
      if (step === 1) { title('Input minutes'); row(values(state)); }
      else if (step < 5) {
        const [input, output] = values(state).map(values);
        title('Input → transform → output');
        const belt = node('div', '', 'picture-belt');
        belt.append(node('span', input.join(', '), 'picture-cell'),
          node('span', ['Loop + 5', 'Comprehension + 5', 'Filter'][step - 2], 'picture-cell picture-transform'),
          node('span', output.join(', '), 'picture-cell'));
        host.append(belt);
        if (step === 4) host.append(node('p', 'Dropped: ' + input.filter((item) => !output.includes(item)).join(', '), 'picture-drop'));
      } else {
        title('Title → length');
        cards(values(state));
        host.append(node('p', 'Filtered blocks: ' + values(values(frames[3])[1]).join(', '), 'picture-result'));
      }
      break;
    case 'file-handling': {
      const lines = step === 6 ? values(values(state)[0]) : values(state);
      const folder = node('div', '', 'picture-folder');
      folder.append(node('strong', 'Temporary folder'));
      const file = node('div', '', step === 1 ? 'picture-ghost' : 'picture-file');
      file.append(node('strong', step === 1 ? 'todo.txt · not created' : 'todo.txt'));
      lines.forEach((line, index) => file.append(node('div', String(line), step === 4 && index === lines.length - 1 ? 'picture-enter' : '')));
      folder.append(file);
      host.append(folder);
      if (step === 3 || step === 5) host.append(node('p', '→ Output screen: ' + lines.join(' · '), 'picture-file'));
      if (step === 6) {
        const missing = node('p', 'missing.txt → ', 'picture-ghost');
        missing.append(node('strong', 'except', 'picture-shield'));
        host.append(missing);
      }
      break;
    }
  }
}
