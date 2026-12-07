import type { LessonSeries } from './series';

export interface SearchEntry {
  id: string;
  title: string;
  kind: 'Assembly' | 'Series' | 'Section';
  summary?: string;
}

export const minimumSearchLength = 2;

export function searchCatalog(entries: readonly SearchEntry[], query: string) {
  const normalized = query.trim().toLowerCase();
  if (normalized.length < minimumSearchLength) return [];
  const words = normalized.split(/\s+/);
  const titleMatches: SearchEntry[] = [];
  const summaryMatches: SearchEntry[] = [];
  for (const entry of entries) {
    const title = entry.title.toLowerCase();
    const summary = entry.summary?.toLowerCase() ?? '';
    if (words.every((word) => title.includes(word))) titleMatches.push(entry);
    else if (words.every((word) => title.includes(word) || summary.includes(word))) summaryMatches.push(entry);
  }
  return [...titleMatches, ...summaryMatches];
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
