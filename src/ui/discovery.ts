import type { LessonSeries } from './series';
import type { LessonListing } from './catalogue-data';
import { findSection } from '../engine/sections';

export interface SearchEntry {
  id: string;
  title: string;
  kind: 'Assembly' | 'Series' | 'Section';
  summary?: string;
  aliases?: readonly string[];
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
    else if (words.every((word) => (title + ' ' + summary + ' ' + (entry.aliases?.join(' ') ?? '')).includes(word))) {
      summaryMatches.push(entry);
    }
  }
  return [...titleMatches, ...summaryMatches];
}

export function selectContinuations(series: Iterable<LessonSeries>, completed: ReadonlySet<string>,
  assemblies: readonly LessonListing[] = []) {
  const result = [];
  for (const group of series) {
    if (!group.lessons.some(({ id }) => completed.has(id))) continue;
    const next = group.lessons.find(({ id }) => !completed.has(id));
    if (next) result.push({ next, seriesTitle: group.title });
    if (result.length === 2) break;
  }
  for (const lesson of assemblies) {
    if (result.length === 2) break;
    if (lesson.series || !lesson.nextLesson || !completed.has(lesson.id)) continue;
    const next = assemblies.find(({ id }) => id === lesson.nextLesson);
    if (next && next.section === lesson.section && !completed.has(next.id) &&
        !result.some((entry) => entry.next.id === next.id)) {
      result.push({ next, seriesTitle: findSection(lesson.section)!.title });
    }
  }
  return result;
}
