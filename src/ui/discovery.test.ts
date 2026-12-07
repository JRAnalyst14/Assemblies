import { expect, it } from 'vitest';
import first from '../../content/assemblies/python-variables-and-types.json';
import second from '../../tests/fixtures/python-series-second-lesson.json';
import { validateAssembly } from '../engine/validate';
import { searchCatalog, selectContinuations, type SearchEntry } from './discovery';
import type { LessonSeries } from './series';

const entries: SearchEntry[] = [
  { id: 'chai', title: 'Masala Chai', summary: 'Build a warm drink.', kind: 'Assembly' },
  { id: 'variables', title: 'Variables and Types', summary: 'Learn how Python stores values.', kind: 'Assembly' },
  { id: 'python', title: 'Python Fundamentals', kind: 'Series' },
  { id: 'cook', title: 'Cook', kind: 'Section' },
];

it.each([
  ['mAsAlA', ['chai']],
  ['chai warm', ['chai']],
  [' PYTHON ', ['python', 'variables']],
  ['cook', ['cook']],
  ['absent', []],
  ['   ', []],
  [' c ', []],
  ['co', ['cook']],
])('searches titles and summaries for %j', (query, ids) => {
  expect(searchCatalog(entries, query).map(({ id }) => id)).toEqual(ids);
});

const lesson = validateAssembly(first);
const next = validateAssembly(second);
const group = { id: 'python', title: 'Python Fundamentals', lessons: [lesson, next] };

it('continues the first unfinished built lesson only for an in-progress series', () => {
  expect(selectContinuations([group], new Set())).toEqual([]);
  expect(selectContinuations([group], new Set([lesson.id, next.id]))).toEqual([]);
  expect(selectContinuations([group], new Set([lesson.id]))).toEqual([{ next, seriesTitle: group.title }]);
});

it('limits the strip to the first two in-progress series', () => {
  const groups: LessonSeries[] = ['a', 'b', 'c'].map((id) => ({
    id, title: id, lessons: [lesson, { ...next, id }],
  }));
  expect(selectContinuations(groups, new Set([lesson.id])).map(({ next }) => next.id)).toEqual(['a', 'b']);
});
