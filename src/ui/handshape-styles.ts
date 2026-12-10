import { aslHandshapes } from '../engine/handshapes';
import { handSvg, type HandshapeStyle } from '../renderer/handshape';
import './handshape-styles.css';

export function mountHandshapeStyles() {
  const title = 'ASL handshape style comparison';
  document.title = title;
  const main = document.createElement('main');
  main.className = 'handshape-styles';
  const heading = document.createElement('h1');
  heading.textContent = title;
  const note = document.createElement('p');
  note.textContent = 'Draft, not reviewed';
  const grid = document.createElement('div');
  grid.className = 'handshape-style-grid';

  for (const letter of 'WILDAEMNSTCFOY') {
    const hand = aslHandshapes.get(letter)!;
    const card = document.createElement('article');
    const label = document.createElement('h2');
    label.textContent = hand.id;
    card.append(label);
    for (const style of ['bold', 'natural'] as const satisfies readonly HandshapeStyle[]) {
      const row = document.createElement('div');
      row.className = 'handshape-style-row';
      const name = document.createElement('strong');
      name.textContent = style === 'bold' ? 'Bold' : 'Natural';
      row.append(name);
      for (const size of [120, 80]) {
        const figure = document.createElement('figure');
        figure.innerHTML = handSvg(hand, { style });
        const drawing = figure.querySelector('svg')!;
        drawing.style.width = drawing.style.height = size + 'px';
        const caption = document.createElement('figcaption');
        caption.textContent = size + ' px';
        figure.append(caption);
        row.append(figure);
      }
      card.append(row);
    }
    grid.append(card);
  }
  main.append(heading, note, grid);
  document.body.replaceChildren(main);
}
