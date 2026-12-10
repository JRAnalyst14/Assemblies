import { aslHandshapes } from '../engine/handshapes';
import { handSvg } from '../renderer/handshape';

export function mountHandshapeReview() {
  document.title = 'ASL handshape review';
  const main = document.createElement('main');
  main.className = 'handshape-review';
  const heading = document.createElement('h1');
  heading.textContent = 'ASL handshape review';
  const note = document.createElement('p');
  note.textContent = 'Original draft illustrations. Drawn as the viewer sees the hand.';
  const grid = document.createElement('div');
  grid.className = 'handshape-review-grid';
  const closeups = new URLSearchParams(location.search).get('letters') === 'FLOW';
  const hands = closeups ? [...'FLOW'].map((letter) => aslHandshapes.get(letter)!) : [...aslHandshapes.values()];
  main.classList.toggle('handshape-review-closeups', closeups);
  for (const hand of hands) {
    const card = document.createElement('article');
    const title = document.createElement('h2');
    title.textContent = hand.id;
    const art = document.createElement('div');
    art.innerHTML = handSvg(hand, { size: closeups ? 240 : 110 });
    const description = document.createElement('p');
    description.textContent = hand.description;
    const status = document.createElement('strong');
    status.textContent = hand.lessonUse === false ? 'Draft, lesson use disabled' : hand.status === 'draft' ? 'Draft, not reviewed' : 'Approved';
    const review = document.createElement('p');
    review.textContent = hand.review ?? '';
    const sources = document.createElement('ul');
    for (const source of hand.sources) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = source.url;
      link.textContent = source.name;
      item.append(link);
      sources.append(item);
    }
    card.append(title, art, description, status, review, sources);
    grid.append(card);
  }
  main.append(heading, note, grid);
  document.body.replaceChildren(main);
}
