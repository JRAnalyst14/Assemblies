import { expect, it } from 'vitest';
import type { Assembly } from '../engine/snap';
import { groupSeries, roadmapEntries } from './series';

it('sorts by stored position and numbers roadmap entries consecutively', () => {
  const lessons = [110, 10, 100, 20, 40, 30].map((position) => ({
    id: `lesson-${position}`,
    series: { id: 'python', title: 'Python', position },
  } as Assembly));
  const series = groupSeries(lessons).get('python')!;
  const entries = roadmapEntries(series.lessons);
  expect(entries.map(({ lesson }) => lesson.series!.position)).toEqual([10, 20, 30, 40, 100, 110]);
  expect(entries.map(({ ordinal }) => ordinal)).toEqual([1, 2, 3, 4, 5, 6]);
});
