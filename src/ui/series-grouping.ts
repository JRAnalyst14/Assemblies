import type { LessonListing } from './catalogue-data';

export interface LessonSeries<T extends LessonListing = LessonListing> {
  id: string;
  title: string;
  description?: string;
  mark?: 'weave' | 'data-boxes';
  lessons: T[];
}

export function groupSeries<T extends LessonListing>(assemblies: T[]) {
  const series = new Map<string, LessonSeries<T>>();
  for (const lesson of assemblies) {
    if (!lesson.series) continue;
    const { id, title } = lesson.series;
    const group = series.get(id) ?? { id, title, lessons: [] };
    group.lessons.push(lesson);
    series.set(id, group);
  }
  for (const group of series.values()) {
    group.lessons.sort((a, b) => a.series!.position - b.series!.position);
    group.description = group.lessons.find(({ series }) => series?.description !== undefined)?.series?.description;
    group.mark = group.lessons.find(({ series }) => series?.mark)?.series?.mark;
  }
  return series;
}
