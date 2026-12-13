import type { LessonListing, PreviewAssembly } from './catalogue-data';
import { sections } from '../engine/sections';
import { selectContinuations } from './discovery';
import { addSilhouette, svgElement } from './preview-svg';
import { lessonMeta } from './lesson-meta';
import type { LessonSeries } from './series-grouping';
import moveIcon from '../assets/icons/move-run.svg?raw';
import codeIcon from '../assets/icons/system-browser.svg?raw';
import systemsIcon from '../assets/icons/system-server.svg?raw';
import communicationIcon from '../assets/icons/sign-face.svg?raw';

const sectionIcons: Partial<Record<string, string>> = {
  cook: '<svg viewBox="0 0 32 32"><path d="M8 12h16l-2 13H10zm-3 3h3m16 0h3M7 9h18m-12 0a3 3 0 0 1 6 0"/></svg>',
  move: moveIcon, code: codeIcon, systems: systemsIcon,
  machines: '<svg viewBox="0 0 32 32"><path d="M13 4h6l1 4 4-1 3 5-3 3v2l3 3-3 5-4-1-1 4h-6l-1-4-4 1-3-5 3-3v-2l-3-3 3-5 4 1z"/><circle cx="16" cy="16" r="4"/></svg>',
  communication: communicationIcon,
};

export function lessonCount(count: number) {
  return `${count} ${count === 1 ? 'lesson' : 'lessons'}`;
}

function starterArt(assembly: PreviewAssembly, key: string) {
  const { width, height } = assembly.canvas;
  const svg = svgElement('svg', { viewBox: `0 0 ${width} ${height * 0.7}`, 'aria-hidden': 'true' });
  const shapes: { shape: SVGElement; order: number }[] = [];
  const add = (parent: SVGElement, shape: SVGElement, order: number) => {
    parent.append(shape);
    shapes.push({ shape, order });
  };
  if (assembly.silhouette) addSilhouette(svg, assembly, key, add);
  else for (const { x, y, order } of assembly.slots) {
    add(svg, svgElement('rect', { x: x - 35, y: y - 35, width: 70, height: 70, rx: 12,
      fill: 'var(--paper)', stroke: assembly.accent, 'stroke-width': 6 }), order);
  }
  let animations: Animation[] = [];
  function stop() {
    for (const animation of animations) animation.cancel();
    animations = [];
  }
  return {
    svg, stop,
    replay(duration: number) {
      stop();
      const step = duration / Math.max(1, ...shapes.map(({ order }) => order));
      animations = shapes.map(({ shape, order }) => shape.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: step, delay: (order - 1) * step, easing: 'ease-out', fill: 'backwards' }));
    },
  };
}

function mountHero(host: HTMLElement, assembly: PreviewAssembly) {
  const preview = starterArt(assembly, 'hero');
  preview.svg.classList.add('gallery-preview');
  host.style.setProperty('--tile-accent', assembly.accent);
  host.append(preview.svg);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let timer: number | undefined;
  const build = 2000;
  const hold = 3000;
  function stop() {
    clearTimeout(timer);
    timer = undefined;
    preview.stop();
  }
  function loop() {
    preview.replay(build);
    timer = window.setTimeout(loop, build + hold);
  }
  function sync() {
    if (!visible || document.hidden || motion.matches) stop();
    else if (timer === undefined) loop();
  }
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  intersection.observe(preview.svg);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  return () => {
    stop();
    intersection.disconnect();
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
    host.replaceChildren();
  };
}

export function mountHome(
  home: HTMLElement, assemblies: LessonListing[], groups: ReadonlyMap<string, LessonSeries>, completed: ReadonlySet<string>,
  drafts: ReadonlySet<string>, featured: PreviewAssembly | null,
) {
  const continuations = home.querySelector<HTMLElement>('#continue-strip')!;
  const continueCards = continuations.querySelector('.continue-cards')!;
  const sectionCards = home.querySelector('#section-cards')!;
  const hero = home.querySelector<HTMLElement>('#hero-preview')!;
  const featuredSection = home.querySelector<HTMLElement>('#home-featured')!;
  const starter = home.querySelector<HTMLAnchorElement>('#hero-starter')!;
  starter.hidden = !featured;
  if (featured) {
    starter.href = '#' + featured.id;
    starter.textContent = 'Start with ' + featured.title;
  }
  const catalogue = home.querySelector('#home-assembly-links')!;
  for (const lesson of assemblies) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = '#' + lesson.id;
    link.textContent = lesson.title;
    item.append(link);
    catalogue.append(item);
  }
  const nextLessons = selectContinuations(groups.values(), completed,
    assemblies.filter(({ section }) => ['systems', 'machines', 'communication'].includes(section)));
  for (const next of assemblies) {
    if (nextLessons.length === 2) break;
    if (drafts.has(next.id)) nextLessons.push({ next, seriesTitle: sections.find(({ id }) => id === next.section)!.title });
  }
  continuations.hidden = !nextLessons.length;
  for (const { next, seriesTitle } of nextLessons) {
    const link = document.createElement('a');
    link.href = `#${next.id}`;
    const title = document.createElement('strong');
    title.textContent = `Continue: ${next.title}`;
    const subtitle = document.createElement('span');
    subtitle.textContent = seriesTitle;
    link.append(title, subtitle);
    continueCards.append(link);
  }

  for (const section of sections) {
    const lessons = assemblies.filter((assembly) => assembly.section === section.id);
    if (!lessons.length) continue;
    const link = document.createElement('a');
    link.href = `#${section.id}`;
    link.className = 'section-card';
    link.style.setProperty('--tile-accent', `var(--accent-${section.id})`);
    link.style.setProperty('--tile-accent-text', `var(--accent-${section.id}-text)`);
    const icon = document.createElement('span');
    icon.className = 'section-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = sectionIcons[section.id] ?? systemsIcon;
    const title = document.createElement('h3');
    title.textContent = section.title;
    const description = document.createElement('p');
    description.textContent = section.description;
    const count = document.createElement('p');
    count.className = 'gallery-category';
    count.textContent = lessonCount(lessons.length);
    const details = document.createElement('div');
    details.className = 'section-card-details';
    details.append(title, description, count);
    link.append(icon, details);
    sectionCards.append(link);
  }
  hero.hidden = featuredSection.hidden = !featured;
  const stopHero = featured && mountHero(hero, featured);
  const featureHost = featuredSection.querySelector('.featured-tile')!;
  if (featured) {
    const link = document.createElement('a');
    link.className = 'gallery-tile';
    link.href = '#' + featured.id;
    link.style.setProperty('--tile-accent', featured.accent);
    const visual = starterArt(featured, 'home-featured').svg;
    visual.classList.add('gallery-preview');
    const details = document.createElement('div');
    details.className = 'gallery-tile-details';
    const title = document.createElement('h3');
    title.textContent = featured.title;
    const meta = document.createElement('span');
    meta.className = 'gallery-category';
    meta.textContent = lessonMeta(featured).join(' · ');
    details.append(title, meta);
    if (completed.has(featured.id)) {
      const check = document.createElement('span');
      check.className = 'gallery-completed';
      check.innerHTML = '<span aria-hidden="true">✓</span><span class="sr-only">Completed</span>';
      details.append(check);
    }
    link.append(visual, details);
    featureHost.append(link);
  }
  return () => {
    stopHero?.();
    featureHost.replaceChildren();
    catalogue.replaceChildren();
    continueCards.replaceChildren();
    sectionCards.replaceChildren();
  };
}
