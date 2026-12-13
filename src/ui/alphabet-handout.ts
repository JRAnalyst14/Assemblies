import { aslHandshapes, islHandshapes, type Handshape } from '../engine/handshapes';
import type { Assembly } from '../engine/snap';
import { handSvg } from '../renderer/handshape';
import { createSourceLink } from './sources';
import './alphabet-handout.css';

const alphabet = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const catalogs = { asl: aslHandshapes, isl: islHandshapes };
type Language = keyof typeof catalogs;
const lessons = Object.values(import.meta.glob<Assembly>('../../content/assemblies/*.json', {
  eager: true, import: 'default',
})).filter(({ layout }) => layout === 'handshape');

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function summary(language: Language) {
  const catalog = catalogs[language];
  const used = lessons.filter((lesson) => (lesson.handshapeLanguage ?? 'asl') === language);
  const entries = [...catalog.values()];
  const lines: [string, string][] = [
    ['Built', entries.map(({ id }) => id).join(' ')],
    ['Approved', entries.filter(({ status }) => status === 'approved').map(({ id }) => id).join(' ')],
    ['Draft', entries.filter(({ status }) => status === 'draft').map(({ id }) => id).join(' ')],
    ['Not built', alphabet.filter((letter) => !catalog.has(letter)).join(' ')],
    ...used.map((lesson): [string, string] => [
      lesson.title,
      lesson.slots.toSorted((a, b) => a.order - b.order)
        .map(({ accepts }) => lesson.parts.find(({ id }) => id === accepts)?.handshape).join(' '),
    ]),
  ];
  const table = element('table');
  table.append(element('caption', language.toUpperCase() + ' registry and lesson use'));
  const body = element('tbody');
  for (const [name, value] of lines) {
    const row = element('tr');
    const label = element('th', name);
    label.scope = 'row';
    row.append(label, element('td', value || 'None'));
    body.append(row);
  }
  table.append(body);
  return table;
}

function missingReason(language: Language, letter: string) {
  if (letter === 'J' || letter === 'Z') return 'Movement (' + letter + ')';
  return language === 'isl' && letter !== 'V' ? 'Unverified, see isl-alphabet.md' : 'Not built';
}

function tile(language: Language, letter: string, heading: 'h2' | 'h3') {
  const hand: Handshape | undefined = catalogs[language].get(letter);
  const card = element('article');
  card.dataset.letter = letter;
  card.dataset.language = language;
  card.className = hand ? 'alphabet-tile' : 'alphabet-tile alphabet-missing';
  card.append(element(heading, heading === 'h3' ? language.toUpperCase() : letter));
  if (!hand) {
    card.append(element('p', missingReason(language, letter)));
    return card;
  }
  const drawing = element('div');
  drawing.className = 'alphabet-drawing';
  drawing.innerHTML = handSvg(hand, { size: 140 });
  const status = hand.status === 'approved' ? 'Approved' : 'Draft';
  const use = hand.lessonUse === undefined ? 'default (enabled)' : String(hand.lessonUse);
  const sources = element('ul');
  for (const source of hand.sources) {
    const item = element('li');
    item.append(createSourceLink(source));
    sources.append(item);
  }
  card.append(drawing, element('p', status + ' · lessonUse: ' + use), element('p', hand.description),
    element('strong', 'Sources'), sources,
    element('p', 'Unresolved details: ' + (hand.review?.trim() || 'None recorded.')));
  return card;
}

export function mountAlphabetHandout() {
  document.title = 'ASL and ISL alphabet review';
  const main = element('main');
  main.className = 'alphabet-handout';
  const selected = new URLSearchParams(location.search).get('sheet');
  for (const language of ['asl', 'isl'] as const) {
    if (selected && selected !== language) continue;
    const sheet = element('section');
    sheet.id = 'alphabet-' + language;
    sheet.className = 'alphabet-sheet';
    const grid = element('div');
    grid.className = 'alphabet-grid';
    grid.append(...alphabet.map((letter) => tile(language, letter, 'h2')));
    sheet.append(element('h1', language.toUpperCase() + ' alphabet review'), summary(language),
      element('p', 'Source names and any recorded reference IDs are shown as stored. Drawings are shown as the viewer sees them.'), grid);
    main.append(sheet);
  }
  if (!selected || selected === 'comparison') {
    const sheet = element('section');
    sheet.id = 'alphabet-comparison';
    sheet.className = 'alphabet-sheet';
    const tables = element('div');
    tables.className = 'alphabet-tables';
    tables.append(summary('isl'), summary('asl'));
    const grid = element('div');
    grid.className = 'alphabet-comparison-grid';
    for (const letter of alphabet.filter((id) => islHandshapes.has(id) && aslHandshapes.has(id))) {
      const pair = element('section');
      pair.className = 'alphabet-pair';
      pair.append(element('h2', letter), tile('isl', letter, 'h3'), tile('asl', letter, 'h3'));
      grid.append(pair);
    }
    sheet.append(element('h1', 'ISL and ASL alphabet comparison'), tables, grid);
    main.append(sheet);
  }
  document.body.replaceChildren(main);
}
