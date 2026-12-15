import { aboutReady, sitePages, sitePageMarkup } from './site-pages';
import { findSection, sections } from '../engine/sections';
import { mountProgressBar } from './progress';
import { assemblyAliases, canonicalAssemblyId } from './assembly-aliases';
import { createProgressStore } from './profile-store';
import { connectFeedback } from './feedback';
import { lessonCount, mountHome } from './home';
import { mountSearch } from './search';
import { lessonMeta } from './lesson-meta';
import { applyMetadata, routeMetadata } from './metadata';
import type { Assembly, SnapState } from '../engine/snap';
import { groupSeries, type LessonSeries } from './series-grouping';
import { lessons as assemblies, starter } from 'virtual:lesson-listing';
import type { IndexedLesson } from './catalogue-data';

const title = document.querySelector<HTMLHeadingElement>('#title')!;
const progress = document.querySelector<HTMLParagraphElement>('#progress')!;
const breadcrumb = document.querySelector<HTMLElement>('#tutorial-breadcrumb')!;
const feedback = connectFeedback(document.querySelector<HTMLButtonElement>('#feedback')!);
const publishedSite = document.querySelector<HTMLMetaElement>('meta[name="assemblies:site-url"]')?.content;

function tutorialLink(id: string, label: string) {
  const link = document.createElement('a');
  link.href = `#${encodeURIComponent(id)}`;
  link.textContent = label;
  return link;
}

function renderBreadcrumbs(links: [string, string][]) {
  breadcrumb.replaceChildren();
  breadcrumb.hidden = !links.length;
  for (const [id, label] of links) {
    if (breadcrumb.childElementCount) {
      const separator = document.createElement('span');
      separator.textContent = ' › ';
      separator.setAttribute('aria-hidden', 'true');
      breadcrumb.append(separator);
    }
    breadcrumb.append(tutorialLink(id, label));
  }
}

function populateHeader(assembly: IndexedLesson, series?: LessonSeries) {
  const section = findSection(assembly.section)!;
  const links: [string, string][] = [['', '← All sections'], [section.id, section.title]];
  if (series) links.push([series.id, series.title]);
  renderBreadcrumbs(links);
  const summary = document.querySelector<HTMLElement>('#tutorial-summary')!;
  summary.textContent = assembly.summary ?? '';
  summary.hidden = !assembly.summary;
  const { stepCount, partCount: parts } = assembly;
  const labels = [...lessonMeta(assembly), `${parts} ${parts === 1 ? 'part' : 'parts'}`];
  document.querySelector('#tutorial-chips')!.replaceChildren(...labels.filter(Boolean).map((label) => {
    const chip = document.createElement('span');
    chip.textContent = label!;
    return chip;
  }));
  return mountProgressBar(document.querySelector('#tutorial-progress')!, document.querySelector('#tutorial-progress-text')!, stepCount);
}

function mountRouter() {
  const drafts = new Map<string, SnapState>();
  const modules = import.meta.glob<Assembly>('../../content/assemblies/*.json', { import: 'default' });
  const groups = groupSeries(assemblies);
  const metadata = routeMetadata(assemblies);
  const images: Record<string, string> = JSON.parse(document.querySelector('#social-images')?.textContent ?? '{}');
  const site = new URL(publishedSite ?? './', location.href);
  const byId = new Map(assemblies.map((assembly) => [assembly.id, assembly]));
  const closeSearch = mountSearch([
    ...assemblies.map(({ id, title, summary }) => ({
      id, title, summary, kind: 'Assembly' as const,
      aliases: [...assemblyAliases].filter(([, target]) => target === id).map(([alias]) => alias.replaceAll('-', ' ')),
    })),
    ...[...groups.values()].map(({ id, title }) => ({ id, title, kind: 'Series' as const })),
    ...sections.filter(({ id }) => metadata.has(id)).map(({ id, title }) => ({ id, title, kind: 'Section' as const })),
  ]);
  let storage: Storage | undefined;
  try {
    storage = window.localStorage;
  } catch {
    // Completion memory still works for the current visit.
  }
  const profile = createProgressStore(storage);
  const completed = profile.completed;
  const main = document.querySelector('main')!;
  document.querySelector('.skip-link')!.addEventListener('click', (event) => {
    event.preventDefault();
    main.focus();
  });
  const home = document.querySelector<HTMLElement>('#home')!;
  const homeTitle = document.querySelector<HTMLHeadingElement>('#home-title')!;
  const notFoundPage = document.querySelector<HTMLElement>('#not-found-page')!;
  if (aboutReady && !document.querySelector('footer [data-about]')) {
    const link = document.createElement('a');
    link.href = './about/';
    link.dataset.about = '';
    link.textContent = 'About';
    document.querySelector('footer')!.append(link);
  }
  const sitePage = document.querySelector<HTMLElement>('#site-page')!;
  const profilePage = document.querySelector<HTMLElement>('#profile-page')!;
  const catalogue = document.querySelector<HTMLElement>('#all-assemblies')!;
  const catalogueTitle = document.querySelector<HTMLHeadingElement>('#catalogue-title')!;
  const gallery = document.querySelector<HTMLElement>('#gallery')!;
  const galleryTitle = document.querySelector<HTMLHeadingElement>('#gallery-title')!;
  const galleryDescription = document.querySelector<HTMLElement>('#gallery-description')!;
  const galleryCount = document.querySelector<HTMLElement>('#gallery-count')!;
  const grid = document.querySelector<HTMLElement>('#gallery-grid')!;
  const assemblyPage = document.querySelector<HTMLElement>('#assembly-page')!;
  const roadmap = document.querySelector<HTMLElement>('#roadmap')!;
  const roadmapTitle = document.querySelector<HTMLHeadingElement>('#roadmap-title')!;
  const announcement = document.querySelector<HTMLElement>('#route-announcement')!;
  let keyboardNavigation = false;
  document.addEventListener('keydown', () => { keyboardNavigation = true; });
  document.addEventListener('pointerdown', () => { keyboardNavigation = false; });

  function focusHeading(heading: HTMLHeadingElement) {
    window.scrollTo(0, 0);
    heading.classList.toggle('route-keyboard-focus', keyboardNavigation);
    heading.focus({ preventScroll: true });
    announcement.textContent = heading.textContent;
  }

  const placeholder = document.querySelector('#stage-placeholder')!;
  const initialId = canonicalAssemblyId(location.hash.slice(1).split('/')[0]);
  const initialAssembly = byId.get(initialId);
  const loadLesson = (assembly: (typeof assemblies)[number]) =>
    Promise.all([modules['../../content/assemblies/' + assembly.file](), import('./lesson')]);
  const initialLoad = initialAssembly && loadLesson(initialAssembly);
  let firstNavigation = true;
  let current: string | undefined;
  let dispose: (() => void) | undefined;
  let pending = Promise.resolve();
  function navigate() {
    pending = pending.then(async () => {
      const [requestedId, jump] = location.hash.slice(1).split('/');
      const id = requestedId === 'move' ? 'fitness' : canonicalAssemblyId(requestedId);
      if (id !== requestedId) history.replaceState(history.state, '', '#' + id);
      const assembly = byId.get(id);
      const series = groups.get(id);
      const section = metadata.has(id) ? findSection(id) : undefined;
      const info = Object.hasOwn(sitePages, id);
      const all = id === 'all';
      const missing = (id !== '' || document.documentElement.hasAttribute('data-not-found')) &&
        !(assembly || series || section || all || info || id === 'profile');
      const route = missing ? 'not-found' : id;
      function focusCatalogue() {
        const target = jump && document.getElementById('catalogue-' + jump);
        if (target && catalogue.contains(target)) {
          target.focus({ preventScroll: true });
          target.scrollIntoView();
          announcement.textContent = target.textContent;
        } else focusHeading(catalogueTitle);
      }
      if (route === current) {
        if (all) focusCatalogue();
        return;
      }
      closeSearch();
      dispose?.();
      dispose = undefined;
      current = undefined;
      const routeTitle = (assembly ?? series ?? section)?.title ?? (all ? 'All assemblies' : '');
      let robots = document.querySelector<HTMLMetaElement>('meta[name=robots]');
      if (missing || id === 'profile') {
        if (!robots) {
          robots = document.createElement('meta');
          robots.name = 'robots';
          document.head.append(robots);
        }
        robots.content = 'noindex';
      } else robots?.remove();
      if (missing || id === 'profile') {
        document.title = missing ? 'Page not found · Assemblies' : 'Profile · Assemblies';
        document.querySelector('link[rel=canonical]')?.removeAttribute('href');
      } else applyMetadata(metadata.get(route)!, site, images);
      main.dataset.route = assembly ? 'assembly' : series ? 'series' : section ? 'section' : all ? 'all' : info || missing || id === 'profile' ? 'info' : 'home';
      main.dataset.layout = assembly?.layout ?? '';
      main.dataset.language = assembly?.language ?? '';
      if (!firstNavigation || assembly !== initialAssembly) delete main.dataset.stageShape;
      home.hidden = !!route;
      notFoundPage.hidden = !missing;
      sitePage.hidden = !info;
      profilePage.hidden = id !== 'profile';
      catalogue.hidden = true;
      gallery.hidden = true;
      assemblyPage.hidden = !assembly;
      roadmap.hidden = true;
      renderBreadcrumbs(route && !missing && !info && id !== 'profile' ? [['', '← All sections']] : []);
      if (!firstNavigation || assembly !== initialAssembly) placeholder.replaceChildren();
      firstNavigation = false;
      if (missing) focusHeading(notFoundPage.querySelector('h1')!);
      else if (info) {
        if (sitePage.dataset.page !== id) sitePage.innerHTML = sitePageMarkup(id);
        sitePage.dataset.page = id;
        focusHeading(sitePage.querySelector('h1')!);
      } else if (id === 'profile') {
        const { mountProfile } = await import('./profile');
        dispose = mountProfile(profilePage.querySelector('div')!, profile, assemblies);
        focusHeading(profilePage.querySelector('h1')!);
      } else if (assembly) {
        const lessonSeries = assembly.series ? groups.get(assembly.series.id) : undefined;
        const setProgress = populateHeader(assembly, lessonSeries);
        setProgress(0);
        progress.hidden = false;
        progress.textContent = 'Loading assembly…';
        title.textContent = assembly.title;
        focusHeading(title);
        assemblyPage.dataset.loading = '';
        const [lesson, { start }] = await (assembly === initialAssembly && initialLoad ? initialLoad : loadLesson(assembly));
        if (import.meta.env.DEV || import.meta.env.MODE === 'preview') {
          const [{ validateAssembly }, { validateHandshapeLessons }, { artworkId }, { loadLessonArtwork }] = await Promise.all([
            import('../engine/validate'), import('../engine/handshapes'), import('../engine/artwork'), import('./lesson-artwork'),
          ]);
          const artwork = new Map<string, unknown>();
          if (lesson.artworkRef) artwork.set(artworkId(lesson.artworkRef), await loadLessonArtwork(lesson.artworkRef));
          validateAssembly(lesson, artwork);
          validateHandshapeLessons([lesson], true);
        }
        dispose = await start(lesson, () => {
          profile.complete(assembly.id);
        }, setProgress, feedback, lessonSeries, byId.get(lesson.nextLesson ?? ''),
          lesson.layout === 'exploded' ? drafts : undefined, byId.get(lesson.relatedLesson ?? ''));
        placeholder.replaceChildren();
        delete assemblyPage.dataset.loading;
      } else if (series) {
        const parent = findSection(series.lessons[0].section)!;
        renderBreadcrumbs([['', '← All sections'], [parent.id, `← ${parent.title}`]]);
        roadmapTitle.textContent = series.title;
        const [{ default: previews }, { mountRoadmap }] = await Promise.all([import('virtual:lesson-previews'), import('./series')]);
        const previewSeries = groupSeries(previews).get(series.id)!;
        roadmap.hidden = false;
        dispose = mountRoadmap(roadmap, previewSeries, completed);
        focusHeading(roadmapTitle);
      } else if (all) {
        renderBreadcrumbs([['', 'Home']]);
        const currentPage = document.createElement('span');
        currentPage.textContent = 'All assemblies';
        currentPage.setAttribute('aria-current', 'page');
        const separator = document.createElement('span');
        separator.textContent = '›';
        separator.setAttribute('aria-hidden', 'true');
        breadcrumb.append(separator, currentPage);
        catalogue.querySelector('#catalogue-description')!.textContent = metadata.get('all')!.description;
        const { mountCatalogue } = await import('./catalogue');
        dispose = mountCatalogue(catalogue, assemblies, groups, completed);
        catalogue.hidden = false;
        focusCatalogue();
      } else if (section) {
        const contents = assemblies.filter(({ section: id }) => id === section.id);
        galleryTitle.textContent = routeTitle;
        galleryDescription.textContent = section?.description ?? '';
        galleryDescription.hidden = !section;
        galleryCount.textContent = lessonCount(contents.length);
        gallery.style.setProperty('--section-accent', section ? `var(--accent-${section.id})` : 'var(--ink)');
        const [{ default: previews }, { mountGallery }] = await Promise.all([import('virtual:lesson-previews'), import('./gallery')]);
        gallery.hidden = false;
        dispose = mountGallery(grid, previews.filter(({ section: id }) => id === section.id), completed, groupSeries(previews));
        focusHeading(galleryTitle);
      } else {
        focusHeading(homeTitle);
        dispose = mountHome(home, assemblies, groups, completed, new Set(drafts.keys()), starter);
      }
      current = route;
    }).catch(showLoadError);
  }
  if (import.meta.env.DEV && /^\/(?:fitness|all|profile|faq|privacy|contribute|about)\/?$/.test(location.pathname)) {
    const route = location.pathname.split('/')[1];
    history.replaceState(history.state, '', '/' + location.search + (location.hash || '#' + route));
  }
  window.addEventListener('hashchange', navigate);
  navigate();
}

function showLoadError(error: unknown) {
  console.error(error);
  document.querySelector('#assembly-page')?.removeAttribute('data-loading');
  progress.textContent = 'Reload the page to try opening the assembly again.';
}

try {
  if (import.meta.env.DEV && location.pathname === '/dev/handshapes') {
    void import('./handshape-review').then(({ mountHandshapeReview }) => mountHandshapeReview()).catch(showLoadError);
  } else if (import.meta.env.DEV && location.pathname === '/dev/alphabets') {
    void import('./alphabet-handout').then(({ mountAlphabetHandout }) => mountAlphabetHandout()).catch(showLoadError);
  } else if (import.meta.env.DEV && location.pathname === '/dev/handshape-styles') {
    void import('./handshape-styles').then(({ mountHandshapeStyles }) => mountHandshapeStyles()).catch(showLoadError);
  } else mountRouter();
} catch (error) {
  showLoadError(error);
}
