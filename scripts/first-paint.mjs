import { sitePages } from '../src/ui/site-pages.ts';
import { storageKeys } from '../src/ui/storage-keys.ts';
import { sections } from '../src/engine/sections.ts';
import { assemblyAliases } from '../src/ui/assembly-aliases.ts';
import { groupSeries } from '../src/ui/series-grouping.ts';
import { lessonMeta } from '../src/ui/lesson-meta.ts';
import { layerRegions } from '../src/renderer/layers.ts';

export function firstPaint(assemblies, posters, escape, json) {
  const sorted = [...assemblies].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.title.localeCompare(b.title));
  const entries = Object.fromEntries(sorted.map((lesson) => {
    const { id, title, summary, layout, language, slots, section } = lesson;
    const chips = [...lessonMeta(lesson), slots.length + (slots.length === 1 ? ' part' : ' parts')];
    const crumbs = [['', '← All sections'], [section, sections.find(({ id }) => id === section).title]];
    if (lesson.series) crumbs.push([lesson.series.id, lesson.series.title]);
    const steps = new Set(slots.map(({ order }) => order)).size;
    return [id, { title, summary, layout, language, chips, crumbs, steps, cook: section === 'cook' && !!lesson.silhouette, tiles: lesson.parts.length, picture: !!lesson.dataPicture, poster: posters[id]?.variants[1].path }];
  }));
  const project = ({ id, title, series }) => ({ id, title, series: series?.id });
  const series = [...groupSeries(sorted).values()].map(({ title, lessons }) => [title, lessons.map(project)]);
  const byId = new Map(sorted.map((lesson) => [lesson.id, lesson]));
  const chains = sorted.flatMap((lesson) => {
    const next = byId.get(lesson.nextLesson);
    if (lesson.series || !next || next.section !== lesson.section ||
        !['systems', 'machines', 'communication'].includes(lesson.section)) return [];
    return [[sections.find(({ id }) => id === lesson.section).title, lesson.id, project(next)]];
  });
  const data = json({ storageKeys, sections: sections.map(({id}) => id), info: Object.keys(sitePages), entries, series, chains, aliases: Object.fromEntries(assemblyAliases) });
  const featured = sorted.find(({ featured }) => featured);
  const cards = sections.map(({ id, title, description }) => {
    const built = sorted.filter(({ section }) => section === id);
    if (!built.length) return '';
    const poster = (posters['section-' + id] ?? posters[built[0].id])?.variants[1].path;
    return '<a class="section-card" href="#' + escape(id) + '" style="--tile-accent:var(--accent-' + escape(id) +
      ');--tile-accent-text:var(--accent-' + escape(id) + '-text)"><img class="card-poster" alt="" width="480" height="260" ' +
      'loading="lazy" decoding="async"' + (poster ? ' data-poster="' + escape(poster) + '"' : '') +
      '><div class="section-card-details"><h3>' + escape(title) +
      '</h3><p>' + escape(description) + '</p><p class="gallery-category">' + built.length +
      (built.length === 1 ? ' lesson' : ' lessons') + '</p></div></a>';
  }).join('');
  function hero() {
    if (!featured?.silhouette) return '';
    const { width, height } = featured.canvas;
    const d = escape(featured.silhouette);
    const regions = layerRegions(featured.slots, { x: 0, y: 0, width, height: height * .7 });
    const fills = regions.map(({ slot, x, y, width, height }) => '<rect x="' + x + '" y="' + y + '" width="' +
      width + '" height="' + height + '" fill="' + escape(featured.parts.find(({ id }) => id === slot.accepts)?.color ?? featured.accent) + '"/>');
    const outline = (path) => '<path d="' + path + '" fill="none" stroke="var(--ink)" stroke-width="6" stroke-opacity=".72" stroke-linecap="round" stroke-linejoin="round"/>';
    return '<svg class="gallery-preview" viewBox="0 0 ' + width + ' ' + height * .7 + '" aria-hidden="true">' +
      '<defs><clipPath id="preview-outline-static"><path d="' + d + '"/></clipPath></defs><g clip-path="url(#preview-outline-static)">' +
      fills.join('') + '</g>' + outline(d) + (featured.silhouetteDetails ? outline(escape(featured.silhouetteDetails)) : '') + '</svg>';
  }

  return {
    prepare(shell) {
      return shell
        .replace('<div id="hero-preview" hidden></div>', featured ? '<div id="hero-preview" style="--tile-accent:' +
          escape(featured.accent) + '">' + hero() + '</div>' : '<div id="hero-preview" hidden></div>')
        .replace('<div id="section-cards" class="tile-grid"></div>', '<div id="section-cards" class="tile-grid">' + cards + '</div>');
    },
    forRoute(shell, id) {
      const lesson = entries[id];
      if (!id) return shell.replace('id="home" aria-labelledby="home-title" hidden', 'id="home" aria-labelledby="home-title"');
      if (!lesson) return shell;
      return shell.replace('id="assembly-page" aria-labelledby="title" hidden', 'id="assembly-page" aria-labelledby="title" data-loading')
        .replace('<div id="stage-placeholder" aria-hidden="true"></div>', '<div id="stage-placeholder" aria-hidden="true">' +
          (lesson.poster ? '<noscript><img alt="" width="480" height="260" src="./' + escape(lesson.poster) + '"></noscript>' : '') +
          '</div>')
        .replace('<h1 id="title" tabindex="-1">Assemblies</h1>',
        '<h1 id="title" tabindex="-1">' + escape(lesson.title) + '</h1>')
        .replace('<p id="tutorial-summary" hidden></p>', '<p id="tutorial-summary"' +
          (lesson.summary ? '' : ' hidden') + '>' + escape(lesson.summary ?? '') + '</p>');
    },
    script: '<script>(' + boot.toString() + ')()</script>',
    catalogue: '<script id="entry-catalogue" type="application/json">' + data + '</script>',
  };
}

function boot() {
  const dataElement = document.getElementById('entry-catalogue');
  const data = JSON.parse(dataElement.textContent);
  dataElement.remove();
  const hash = location.hash.slice(1).split('/')[0];
  const id = Object.hasOwn(data.aliases, hash) ? data.aliases[hash] : hash;
  const lesson = Object.hasOwn(data.entries, id) ? data.entries[id] : undefined;
  const missing = document.documentElement.hasAttribute('data-not-found') ||
    (!!id && !lesson && !['all', 'profile', 'move', ...data.sections, ...data.info].includes(id) &&
      !data.series.some(([, lessons]) => lessons.some(({series}) => series === id)));
  document.getElementById('home').hidden = !!id || missing;
  document.getElementById('not-found-page').hidden = !missing;
  if (missing || id === 'profile' || data.info.includes(id)) document.querySelector('main').dataset.route = 'info';
  document.getElementById('profile-page').hidden = id !== 'profile';
  document.getElementById('assembly-page').hidden = !lesson;
  if (lesson) {
    const main = document.querySelector('main');
    main.dataset.route = 'assembly';
    main.dataset.layout = lesson.layout ?? '';
    main.dataset.language = lesson.language ?? '';
    main.dataset.stageShape = lesson.cook ? 'cook' : lesson.picture ? 'picture' : lesson.layout ?? '';
    main.style.setProperty('--stage-rows', Math.ceil(lesson.tiles / 2));
    document.getElementById('title').textContent = lesson.title;
    const summary = document.getElementById('tutorial-summary');
    summary.hidden = !lesson.summary;
    summary.textContent = lesson.summary ?? '';
    const breadcrumb = document.getElementById('tutorial-breadcrumb');
    lesson.crumbs.forEach(([id, label], index) => {
      if (index) {
        const separator = document.createElement('span');
        separator.textContent = ' › ';
        separator.setAttribute('aria-hidden', 'true');
        breadcrumb.append(separator);
      }
      const link = document.createElement('a');
      link.href = '#' + id;
      link.textContent = label;
      breadcrumb.append(link);
    });
    breadcrumb.hidden = false;
    const progress = document.getElementById('tutorial-progress');
    progress.classList.add('segmented-progress');
    progress.setAttribute('aria-valuemax', lesson.steps);
    progress.setAttribute('aria-valuenow', '0');
    for (let step = 0; step < lesson.steps; step++) progress.append(document.createElement('span'));
    document.getElementById('tutorial-progress-text').textContent = '0 of ' + lesson.steps + ' steps complete';
    const chips = document.getElementById('tutorial-chips');
    for (const label of lesson.chips) {
      const span = document.createElement('span');
      span.textContent = label;
      chips.append(span);
    }
    if (lesson.poster) {
      const image = new Image(480, 260);
      image.alt = '';
      image.decoding = 'async';
      image.fetchPriority = 'low';
      image.src = lesson.poster;
      document.getElementById('stage-placeholder').replaceChildren(image);
    }
    const assembly = document.getElementById('assembly-page');
    assembly.dataset.loading = '';
    assembly.hidden = false;
    return;
  }
  if (id || missing) return;
  let saved = [];
  try {
    const profile = JSON.parse(localStorage.getItem(data.storageKeys.progress));
    const value = profile?.version === 1 && profile.completed && typeof profile.completed === 'object'
      ? Object.keys(profile.completed) : JSON.parse(localStorage.getItem(data.storageKeys.legacyProgress));
    if (Array.isArray(value)) saved = value.filter((id) => typeof id === 'string')
      .map((id) => Object.hasOwn(data.aliases, id) ? data.aliases[id] : id);
  } catch {
    // The home layout has no Continue strip without usable progress.
  }
  const completed = new Set(saved);
  const next = [];
  for (const [group, lessons] of data.series) {
    if (!lessons.some(({ id }) => completed.has(id))) continue;
    const lesson = lessons.find(({ id }) => !completed.has(id));
    if (lesson) next.push([group, lesson]);
    if (next.length === 2) break;
  }
  for (const [group, previous, lesson] of data.chains) {
    if (next.length === 2) break;
    if (completed.has(previous) && !completed.has(lesson.id) && !next.some(([, item]) => item.id === lesson.id)) {
      next.push([group, lesson]);
    }
  }
  const strip = document.getElementById('continue-strip');
  for (const [group, lesson] of next) {
    const link = document.createElement('a');
    link.href = '#' + lesson.id;
    const title = document.createElement('strong');
    title.textContent = 'Continue: ' + lesson.title;
    const subtitle = document.createElement('span');
    subtitle.textContent = group;
    link.append(title, subtitle);
    strip.querySelector('.continue-cards').append(link);
  }
  strip.hidden = !next.length;
  document.getElementById('home').hidden = false;
  const firstPoster = document.querySelector('#section-cards img[data-poster]');
  if (firstPoster && typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver(([entry]) => {
      if (!firstPoster.isConnected || firstPoster.closest('[hidden]')) {
        observer.disconnect();
      } else if (entry.isIntersecting) {
        firstPoster.fetchPriority = 'low';
        firstPoster.src = firstPoster.dataset.poster;
        observer.disconnect();
      }
    });
    observer.observe(firstPoster);
  }
}
