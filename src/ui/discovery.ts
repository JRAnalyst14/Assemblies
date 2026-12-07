import type { LessonSeries } from './series';

export interface SearchEntry {
  id: string;
  title: string;
  kind: 'Assembly' | 'Series' | 'Section';
  summary?: string;
}

export function searchCatalog(entries: readonly SearchEntry[], query: string) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return entries.filter(({ title, summary }) => {
    const text = `${title} ${summary ?? ''}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export function selectContinuations(series: Iterable<LessonSeries>, completed: ReadonlySet<string>) {
  const result = [];
  for (const group of series) {
    if (!group.lessons.some(({ id }) => completed.has(id))) continue;
    const next = group.lessons.find(({ id }) => !completed.has(id));
    if (next) result.push({ next, seriesTitle: group.title });
    if (result.length === 2) break;
  }
  return result;
}
