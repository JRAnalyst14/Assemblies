import { aslHandshapes } from '../engine/handshapes';
import { handSvg } from '../renderer/handshape';
import { pendingRigLetters } from '../renderer/handshape-rig-poses';
import './handshape-styles.css';

function sketch(letter: string, size: number, caption: string, options: Parameters<typeof handSvg>[1] = {}) {
  const figure = document.createElement('figure');
  figure.innerHTML = handSvg(aslHandshapes.get(letter)!, { ...options, size });
  const drawing = figure.querySelector('svg')!;
  drawing.style.width = drawing.style.height = size + 'px';
  const label = document.createElement('figcaption');
  label.textContent = caption;
  figure.append(label);
  return figure;
}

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

  for (const letter of 'WILDFOMNAESTCY') {
    const card = document.createElement('article');
    const label = document.createElement('h2');
    label.textContent = letter;
    card.append(label);
    for (const style of ['natural', 'rig'] as const) {
      const row = document.createElement('div');
      row.className = 'handshape-style-row';
      const name = document.createElement('strong');
      name.textContent = style === 'natural' ? 'Natural' : pendingRigLetters.has(letter) ? 'Rig: pending' : 'Rig';
      row.append(name);
      for (const size of [120, 110]) {
        row.append(sketch(letter, size, size + ' px', { style, rigStudy: true }));
      }
      card.append(row);
    }
    grid.append(card);
  }
  const candidates = document.createElement('section');
  candidates.innerHTML = '<h2>D candidates</h2><p>Lesson use disabled pending review.</p>';
  const dRow = document.createElement('div');
  dRow.className = 'handshape-review-row';
  dRow.append(sketch('D', 120, 'Three-quarter (primary)'), sketch('D', 120, 'Front', { dView: 'front' }));
  candidates.append(dRow);
  const confusables = document.createElement('section');
  confusables.innerHTML = '<h2>Confusable pairs</h2>';
  const pairRow = document.createElement('div');
  pairRow.className = 'handshape-review-row';
  for (const letter of 'AESTMN') pairRow.append(sketch(letter, 120, letter));
  confusables.append(pairRow);
  main.append(heading, note, candidates, confusables, grid);
  document.body.replaceChildren(main);
}
