import type { Assembly } from '../engine/snap';

export interface LessonSeries {
  id: string;
  title: string;
  lessons: Assembly[];
}

export function groupSeries(assemblies: Assembly[]) {
  const series = new Map<string, LessonSeries>();
  for (const lesson of assemblies) {
    if (!lesson.series) continue;
    const { id, title } = lesson.series;
    const group = series.get(id) ?? { id, title, lessons: [] };
    group.lessons.push(lesson);
    series.set(id, group);
  }
  for (const group of series.values()) {
    group.lessons.sort((a, b) => a.series!.position - b.series!.position);
  }
  return series;
}

export function mountRoadmap(list: HTMLOListElement, series: LessonSeries, completed: ReadonlySet<string>) {
  for (const lesson of series.lessons) {
    const item = document.createElement('li');
    item.value = lesson.series!.position;
    const link = document.createElement('a');
    link.href = `#${encodeURIComponent(lesson.id)}`;
    link.textContent = lesson.title;
    item.append(link);
    if (completed.has(lesson.id)) {
      const tick = document.createElement('span');
      tick.setAttribute('aria-label', 'Completed');
      tick.textContent = ' ✓';
      item.append(tick);
    }
    list.append(item);
  }
  return () => list.replaceChildren();
}
