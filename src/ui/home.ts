import type { Assembly } from '../engine/snap';
import { sections } from '../engine/sections';
import { selectContinuations } from './discovery';
import { createPreview, mountGallery } from './gallery';
import type { LessonSeries } from './series';
import cookIcon from '../assets/icons/kettle.svg?raw';
import moveIcon from '../assets/icons/move-run.svg?raw';
import codeIcon from '../assets/icons/system-browser.svg?raw';
import systemsIcon from '../assets/icons/system-server.svg?raw';
import machinesIcon from '../assets/icons/gear.svg?raw';
import communicationIcon from '../assets/icons/sign-face.svg?raw';

const sectionIcons: Partial<Record<string, string>> = {
  cook: cookIcon, move: moveIcon, code: codeIcon, systems: systemsIcon,
  machines: machinesIcon, communication: communicationIcon,
};

export function lessonCount(count: number) {
  return `${count} ${count === 1 ? 'lesson' : 'lessons'}`;
}

function mountHero(host: HTMLElement, assembly: Assembly) {
  const preview = createPreview(assembly, 'hero');
  host.style.setProperty('--tile-accent', assembly.accent);
  host.append(preview.svg);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const resize = new ResizeObserver(preview.fitLabels);
  resize.observe(preview.svg);
  void document.fonts.ready.then(() => {
    if (preview.svg.isConnected) preview.fitLabels();
  });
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
    resize.disconnect();
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
    host.replaceChildren();
  };
}

export function mountHome(
  home: HTMLElement, assemblies: Assembly[], groups: ReadonlyMap<string, LessonSeries>, completed: ReadonlySet<string>,
  drafts: ReadonlySet<string>,
) {
  const continuations = home.querySelector<HTMLElement>('#continue-strip')!;
  const continueCards = continuations.querySelector('.continue-cards')!;
  const sectionCards = home.querySelector('#section-cards')!;
  const hero = home.querySelector<HTMLElement>('#hero-preview')!;
  const featuredSection = home.querySelector<HTMLElement>('#home-featured')!;
  const featured = assemblies.find(({ featured }) => featured);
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
  const stopFeature = featured && mountGallery(featuredSection.querySelector('.featured-tile')!, [featured],
    completed, new Map(), 'h3');
  return () => {
    stopHero?.();
    stopFeature?.();
    catalogue.replaceChildren();
    continueCards.replaceChildren();
    sectionCards.replaceChildren();
  };
}
