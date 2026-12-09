import type { Assembly } from '../engine/snap';
import { findSection } from '../engine/sections';
import { createPreview } from './gallery';
import { createSeriesMark } from './marks/series-mark';
import { mountProgressBar } from './progress';
import { renderDataPicture } from '../renderer/data-picture';

export interface LessonSeries {
  id: string;
  title: string;
  description?: string;
  mark?: 'weave' | 'data-boxes';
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
    group.description = group.lessons.find(({ series }) => series?.description !== undefined)?.series?.description;
    group.mark = group.lessons.find(({ series }) => series?.mark)?.series?.mark;
  }
  return series;
}

export function roadmapEntries(lessons: readonly Assembly[]) {
  return lessons.map((lesson, index) => ({ lesson, ordinal: index + 1 }));
}

export function mountRoadmap(page: HTMLElement, series: LessonSeries, completed: ReadonlySet<string>) {
  const list = page.querySelector<HTMLOListElement>('#roadmap-lessons')!;
  const first = series.lessons[0];
  page.style.setProperty('--series-accent', first.accent);
  page.querySelector('#roadmap-section')!.textContent = findSection(first.section)!.title;
  const description = page.querySelector<HTMLElement>('#roadmap-description')!;
  description.textContent = series.description ?? '';
  description.hidden = !series.description;
  const markHost = page.querySelector<HTMLElement>('#roadmap-mark')!;
  const mark = createSeriesMark(series.mark, first.accent);
  markHost.hidden = !mark;
  if (mark) markHost.append(mark.svg);
  const count = series.lessons.filter(({ id }) => completed.has(id)).length;
  mountProgressBar(page.querySelector('#roadmap-progress')!, page.querySelector('#roadmap-progress-text')!,
    series.lessons.length, '')(count);

  const next = series.lessons.find(({ id }) => !completed.has(id));
  const layouts = new Map<Element, () => void>();
  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) layouts.get(target)?.();
  });
  for (const { ordinal, lesson } of roadmapEntries(series.lessons)) {
    const done = completed.has(lesson.id);
    const item = document.createElement('li');
    const node = document.createElement('span');
    node.className = 'roadmap-node';
    node.setAttribute('aria-hidden', 'true');
    node.textContent = done ? '✓' : String(ordinal);
    item.classList.toggle('roadmap-done', done);

    const link = document.createElement('a');
    link.href = `#${encodeURIComponent(lesson.id)}`;
    link.className = 'roadmap-lesson';
    link.style.setProperty('--tile-accent', lesson.accent);
    const picture = lesson.dataPicture;
    const preview = picture ? undefined : createPreview(lesson, `roadmap-${ordinal}`);
    let visual: Element;
    if (picture) {
      const miniature = document.createElement('div');
      miniature.className = 'roadmap-picture';
      miniature.setAttribute('aria-hidden', 'true');
      const drawing = document.createElement('div');
      drawing.className = 'data-picture data-picture-mini';
      drawing.style.setProperty('--accent', lesson.accent);
      renderDataPicture(drawing, picture, picture.frames.length);
      miniature.append(drawing);
      link.classList.add('roadmap-picture-card');
      visual = miniature;
    } else {
      preview!.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      visual = preview!.svg;
    }
    const details = document.createElement('div');
    details.className = 'roadmap-details';
    const title = document.createElement('h2');
    title.textContent = lesson.title;
    details.append(title);
    if (lesson.summary) {
      const summary = document.createElement('p');
      summary.textContent = lesson.summary;
      details.append(summary);
    }
    const chips = document.createElement('div');
    chips.className = 'tutorial-chips';
    for (const label of [lesson.level, lesson.minutes && `${lesson.minutes} min`]) {
      if (!label) continue;
      const chip = document.createElement('span');
      chip.textContent = label;
      chips.append(chip);
    }
    if (chips.childElementCount) details.append(chips);
    if (done || lesson === next) {
      const tick = document.createElement('span');
      tick.className = 'roadmap-status';
      if (done) {
        tick.setAttribute('aria-label', 'Completed');
        tick.textContent = '✓';
      } else {
        tick.textContent = count ? 'Continue' : 'Start';
      }
      details.append(tick);
    }
    link.append(visual, details);
    item.append(node, link);
    list.append(item);
    if (preview) {
      layouts.set(preview.svg, preview.fitLabels);
      observer.observe(preview.svg);
    }
  }
  void document.fonts.ready.then(() => {
    for (const fit of layouts.values()) fit();
  });
  return () => {
    mark?.dispose();
    markHost.replaceChildren();
    observer.disconnect();
    layouts.clear();
    list.replaceChildren();
  };
}
