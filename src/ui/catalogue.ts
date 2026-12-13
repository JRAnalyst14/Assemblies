import { sections } from '../engine/sections';
import { posterImage } from './poster';
import { lessonMeta } from './lesson-meta';
import { lessonCount } from './home';
import type { PosterLesson } from './catalogue-data';
import type { LessonSeries } from './series-grouping';
import { seriesPosters } from 'virtual:lesson-listing';

export function mountCatalogue(page: HTMLElement, lessons: PosterLesson[],
  groups: ReadonlyMap<string, LessonSeries<PosterLesson>>, completed: ReadonlySet<string>) {
  const navigation = page.querySelector('.catalogue-jumps')!;
  const container = page.querySelector('#catalogue-groups')!;
  for (const section of sections) {
    const entries = lessons.filter((lesson) => lesson.section === section.id);
    if (!entries.length) continue;
    const jump = document.createElement('a');
    jump.href = '#all/' + section.id;
    jump.textContent = section.title;
    navigation.append(jump);

    const panel = document.createElement('section');
    const heading = document.createElement('h2');
    heading.id = 'catalogue-' + section.id;
    heading.tabIndex = -1;
    heading.textContent = section.title;
    panel.setAttribute('aria-labelledby', heading.id);
    const count = document.createElement('p');
    count.textContent = lessonCount(entries.length);
    const cards = document.createElement('div');
    cards.className = 'catalogue-grid';
    const shown = new Set<string>();
    for (const lesson of entries) {
      const membership = lesson.series && groups.get(lesson.series.id);
      const series = membership && membership.lessons.length > 1 ? membership : undefined;
      const id = series?.id ?? lesson.id;
      if (shown.has(id)) continue;
      shown.add(id);
      const ids = series?.lessons.map((item) => item.id) ?? [lesson.id];
      const link = document.createElement('a');
      link.href = '#' + id;
      link.className = 'section-card';
      link.dataset.lessons = ids.join(' ');
      link.style.setProperty('--tile-accent', section.accent);
      link.style.setProperty('--tile-accent-text', 'var(--accent-' + section.id + '-text)');
      const poster = series ? seriesPosters[id] ?? series.lessons[0].poster : lesson.poster;
      if (poster) link.append(posterImage(poster));
      const details = document.createElement('div');
      details.className = 'section-card-details gallery-tile-details';
      const title = document.createElement('h3');
      title.textContent = series?.title ?? lesson.title;
      details.append(title);
      const meta = series ? lessonCount(ids.length) : lessonMeta(lesson).join(' · ');
      if (meta) {
        const label = document.createElement('span');
        label.className = 'gallery-category';
        label.textContent = meta;
        details.append(label);
      }
      if (ids.every((lessonId) => completed.has(lessonId))) {
        const check = document.createElement('span');
        check.className = 'gallery-completed';
        check.innerHTML = '<span aria-hidden="true">✓</span><span class="sr-only">Completed</span>';
        details.append(check);
      }
      link.append(details);
      cards.append(link);
    }
    panel.append(heading, count, cards);
    container.append(panel);
  }
  return () => {
    navigation.replaceChildren();
    container.replaceChildren();
  };
}
