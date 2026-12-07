import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import { createEngine, resetState, type Assembly, type Point, type Slot } from '../engine/snap';
import { validateAssembly, validateSeries } from '../engine/validate';
import { mountCodePanel } from './code-panel';
import { findSection } from '../engine/sections';
import { mountProgressBar } from './progress';
import { sharePage } from './share';
import { groupSeries, mountRoadmap, type LessonSeries } from './series';
import { readCompleted, rememberCompletion, shouldShowFinale } from './completion';
import { createFinale } from './finale';
import { connectFeedback } from './feedback';
import { mountGallery } from './gallery';
import { createRecipePanel } from './recipe';
import { applyTokens } from './tokens';
import './style.css';

const host = document.querySelector<HTMLDivElement>('#scene')!;
const title = document.querySelector<HTMLHeadingElement>('#title')!;
const progress = document.querySelector<HTMLParagraphElement>('#progress')!;
const reason = document.querySelector<HTMLParagraphElement>('#reason')!;
const reset = document.querySelector<HTMLButtonElement>('#reset')!;
const breadcrumb = document.querySelector<HTMLElement>('#tutorial-breadcrumb')!;
const completionPanel = document.querySelector<HTMLElement>('#completion-panel')!;
const sourcesHost = document.querySelector('#assembly-sources')!;
const method = document.querySelector<HTMLElement>('#recipe')!;
applyTokens(document.documentElement.style);
const feedback = connectFeedback(document.querySelector<HTMLButtonElement>('#feedback')!);

function tutorialLink(id: string, label: string) {
  const link = document.createElement('a');
  link.href = `#${encodeURIComponent(id)}`;
  link.textContent = label;
  return link;
}

function populateHeader(assembly: Assembly, series?: LessonSeries) {
  const section = findSection(assembly.section)!;
  breadcrumb.replaceChildren(tutorialLink(section.id, section.title));
  if (series) {
    const separator = document.createElement('span');
    separator.textContent = ' › ';
    separator.setAttribute('aria-hidden', 'true');
    breadcrumb.append(separator, tutorialLink(series.id, series.title));
  }
  const summary = document.querySelector<HTMLElement>('#tutorial-summary')!;
  summary.textContent = assembly.summary ?? '';
  summary.hidden = !assembly.summary;
  const steps = new Set(assembly.slots.map(({ order }) => order)).size;
  const parts = assembly.slots.length;
  const labels = [assembly.level, assembly.minutes ? `${assembly.minutes} min` : '', `${parts} ${parts === 1 ? 'part' : 'parts'}`];
  document.querySelector('#tutorial-chips')!.replaceChildren(...labels.filter(Boolean).map((label) => {
    const chip = document.createElement('span');
    chip.textContent = label!;
    return chip;
  }));
  return mountProgressBar(document.querySelector('#tutorial-progress')!, document.querySelector('#tutorial-progress-text')!, steps);
}

function addSources(sources: NonNullable<Assembly['sources']>, title = 'Recipe sources') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sources-button';
  button.textContent = 'Sources';
  button.setAttribute('aria-haspopup', 'dialog');
  const dialog = document.createElement('dialog');
  dialog.className = 'sources-dialog';
  dialog.setAttribute('aria-labelledby', 'sources-title');
  const heading = document.createElement('h2');
  heading.id = 'sources-title';
  heading.textContent = title;
  const list = document.createElement('ul');
  for (const source of sources) {
    const entry = document.createElement('li');
    const link = document.createElement('a');
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = source.name;
    entry.append(link);
    list.append(entry);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.addEventListener('click', () => dialog.close());
  button.addEventListener('click', () => {
    dialog.showModal();
    list.querySelector('a')?.focus();
  });
  dialog.addEventListener('close', () => button.focus());
  dialog.append(heading, list, close);
  sourcesHost.append(button, dialog);
}

async function start(assembly: Assembly, complete: () => void, series?: LessonSeries) {
  const setProgress = populateHeader(assembly, series);
  setProgress(0);
  const { createScene, stageRatio } = await import('../renderer/scene');
  const { width, height } = assembly.canvas;
  document.documentElement.style.setProperty('--accent', assembly.accent);
  host.style.setProperty('--bench-height', `${100 * (1 - stageRatio) * height / width}%`);
  await document.fonts.load('1rem Manrope');
  const scene = await createScene(host, assembly);
  const finale = await createFinale(host, assembly);
  const recipePanel = createRecipePanel(method, assembly);
  const codeHost = document.querySelector<HTMLElement>('#code-panel')!;
  const codePanel = mountCodePanel(codeHost, assembly);
  const section = findSection(assembly.section)!;
  const next = series?.lessons[series.lessons.findIndex(({ id }) => id === assembly.id) + 1];
  const nextLink = document.querySelector<HTMLAnchorElement>('#completion-next')!;
  nextLink.hidden = !next;
  if (next) {
    nextLink.href = `#${encodeURIComponent(next.id)}`;
    nextLink.textContent = `Next lesson: ${next.title}`;
  }
  const backLink = document.querySelector<HTMLAnchorElement>('#completion-back')!;
  backLink.href = `#${encodeURIComponent(series?.id ?? section.id)}`;
  backLink.textContent = `Back to ${series?.title ?? section.title}`;
  const idea = document.querySelector<HTMLElement>('#completion-idea')!;
  idea.hidden = !assembly.keyIdea;
  idea.querySelector('span')!.textContent = assembly.keyIdea ?? '';
  const completionMessage = document.querySelector<HTMLElement>('#completion-finale')!;
  const share = document.querySelector<HTMLButtonElement>('#share-page')!;
  const shareStatus = document.querySelector<HTMLElement>('#share-status')!;
  let shareTimer: number | undefined;
  let shareRevision = 0;
  function clearShare() {
    shareRevision++;
    clearTimeout(shareTimer);
    shareStatus.textContent = '';
  }
  async function handleShare() {
    clearShare();
    const revision = shareRevision;
    let message = '';
    try {
      if (await sharePage(location.href, assembly.title, navigator) === 'copied') message = 'Link copied';
    } catch {
      message = 'Could not copy the link.';
    }
    if (revision !== shareRevision || !message) return;
    shareStatus.textContent = message;
    shareTimer = window.setTimeout(clearShare, 2000);
  }
  share.addEventListener('click', handleShare);
  if (assembly.sources?.length) addSources(assembly.sources,
    assembly.language ? 'Learning sources' : assembly.layout === 'timeline' ? 'Training sources' : undefined);
  const { canvas, parts, size } = scene;
  const engine = createEngine(assembly);
  let state = resetState();
  let selected: string | undefined;
  let placementInfo = '';
  let lastSlot: Slot | undefined;
  let settling = false;
  const dragPoint = { x: 0, y: 0 };
  let gesture: {
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    lift: number;
    partId?: string;
    slot?: Slot;
    moved: boolean;
  } | undefined;

  function positionTarget(button: HTMLButtonElement, { x, y }: Point, target: { width: number; height: number }) {
    button.style.left = `${100 * x / width}%`;
    button.style.top = `${100 * y / height}%`;
    button.style.width = `${100 * target.width / width}%`;
    button.style.height = `${100 * target.height / height}%`;
  }

  function addTarget(label: string, point: Point, target: { width: number; height: number }, action: () => void) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'scene-target';
    button.setAttribute('aria-label', label);
    positionTarget(button, point, target);
    button.addEventListener('click', action);
    host.append(button);
    return button;
  }

  const partButtons = new Map(assembly.parts.map((part) => [
    part.id,
    addTarget(part.label, parts.get(part.id)!.home, { width: size, height: size }, () => select(part.id)),
  ]));
  const slotButtons = new Map(assembly.slots.map((slot) => {
    const location = scene.slotLocation(slot.id);
    const part = assembly.parts.find(({ id }) => id === slot.accepts)!;
    const day = slot.label ? `, ${slot.label}` : '';
    return [slot.id, addTarget(
      `Step ${slot.order} slot for ${part.label}${day}`,
      location,
      location,
      () => placeSelection(slot, true),
    )];
  }));
  scene.onLayout(() => {
    for (const [id, button] of slotButtons) {
      const location = scene.slotLocation(id);
      positionTarget(button, location, location);
    }
  });

  function updateBench() {
    for (const [partId, button] of partButtons) {
      const remaining = engine.remainingCopies(state, partId);
      button.hidden = remaining === 0;
      if (assembly.layout === 'timeline' || (assembly.parts.find(({ id }) => id === partId)?.copies ?? 1) > 1) {
        button.setAttribute('aria-description', `${remaining} ${remaining === 1 ? 'copy' : 'copies'} remaining`);
      }
    }
  }

  function setSelected(partId?: string) {
    selected = partId;
    for (const [id, button] of partButtons) button.setAttribute('aria-pressed', String(id === selected));
  }

  function select(partId: string) {
    if (settling || gesture || partButtons.get(partId)!.hidden) return;
    setSelected(selected === partId ? undefined : partId);
    reason.textContent = '';
  }

  function updateProgress() {
    const step = engine.currentStep(state);
    const info = placementInfo ? ` ${placementInfo}` : '';
    recipePanel.show(state, step);
    setProgress(step === null ? engine.totalSteps : step - 1);
    progress.hidden = step === null;
    completionPanel.hidden = step !== null;
    if (step === null) {
      completionMessage.textContent = placementInfo;
      completionMessage.hidden = !shouldShowFinale(placementInfo, assembly.keyIdea);
      for (const button of partButtons.values()) button.hidden = true;
      for (const button of slotButtons.values()) button.hidden = true;
      return;
    }
    const current = assembly.slots.filter((slot) => slot.order === step);
    const instruction = current.length > 1
      ? assembly.groups?.[step]?.instruction ?? 'Place the parts in any order.'
      : current[0].whyHere + (lastSlot?.recipe ? '' : info);
    progress.textContent = `Step ${step} of ${engine.totalSteps} · ${instruction}`;
  }

  function attempt(partId: string, slot?: Slot, focusNext = false) {
    const part = parts.get(partId)!;
    const result = engine.trySnap(state, partId, slot?.id ?? '');
    const matching = slot && slot.accepts !== partId
      ? assembly.slots.find((candidate) => candidate.accepts === partId && candidate.order === slot.order)
        ?? (assembly.language ? assembly.slots.find((candidate) => candidate.accepts === partId) : undefined)
      : undefined;
    const hint = matching?.whyHere;
    reason.textContent = result.ok ? '' : hint ?? result.reason;
    if (!result.ok) feedback.placement(false);
    settling = true;
    scene.raise(part.view);
    if (result.ok) setSelected();
    scene.settle(partId, result.ok ? scene.slotLocation(slot!.id) : part.home, result.ok, () => {
      settling = false;
      if (!result.ok) return;

      scene.place(partId, slot!.id, engine.remainingCopies(state, partId));
      feedback.placement(true);
      lastSlot = slot;
      placementInfo = assembly.parts.find(({ id }) => id === partId)!.info;
      updateBench();
      updateProgress();
      codePanel?.update(state, engine.isComplete(state), slot!.id);
      if (engine.isComplete(state)) {
        complete();
        feedback.complete();
        host.classList.add('scene-complete');
        scene.complete((reduce) => {
          if (!finale) return;
          finale.show(reduce);
          scene.fadeSilhouette(reduce);
        });
      }
      if (focusNext) {
        if (engine.isComplete(state)) reset.focus();
        else {
          const next = assembly.slots.find((item) =>
            item.order === engine.currentStep(state) && !Object.hasOwn(state.placed, item.id),
          );
          if (next) partButtons.get(next.accepts)?.focus();
        }
      }
    });
  }

  function placeSelection(slot: Slot, focusNext = false) {
    if (settling || gesture || engine.isComplete(state)) return;
    if (selected) attempt(selected, slot, focusNext);
    else reason.textContent = 'Select a part from the bench first.';
  }

  function slotAt(point: Point) {
    let closest: Slot | undefined;
    let minDistance = Infinity;
    for (const slot of assembly.slots) {
      const location = scene.slotLocation(slot.id);
      if (!scene.contains(location, point, location.width, location.height)) continue;
      const distance = Math.hypot(location.x - point.x, location.y - point.y);
      if (distance < minDistance) {
        closest = slot;
        minDistance = distance;
      }
    }
    return closest;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || gesture || settling || engine.isComplete(state)) return;
    const point = scene.toScenePoint(event);
    const part = assembly.parts.find(({ id }) =>
      !partButtons.get(id)!.hidden && scene.contains(parts.get(id)!.home, point),
    );
    const slot = part ? undefined : slotAt(point);
    if (!part && !slot) return;

    const home = part ? parts.get(part.id)!.home : point;
    gesture = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: home.x - point.x,
      offsetY: home.y - point.y,
      lift: event.pointerType === 'touch' ? scene.cssToScene(24) : 0,
      partId: part?.id,
      slot,
      moved: false,
    };
    canvas.setPointerCapture(event.pointerId);
  });

  function move(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    if (!gesture.moved) {
      if (Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) < 4) return;
      gesture.moved = true;
      if (gesture.partId) {
        setSelected();
        reason.textContent = '';
        scene.raise(parts.get(gesture.partId)!.view);
        scene.pickUp(gesture.partId);
      }
    }
    if (!gesture.partId) return;

    const part = parts.get(gesture.partId)!;
    const point = scene.toScenePoint(event);
    dragPoint.x = point.x + gesture.offsetX;
    dragPoint.y = point.y + gesture.offsetY;
    part.view.position.set(dragPoint.x, dragPoint.y - gesture.lift);
    scene.highlight(dragPoint);
  }

  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', (event) => {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    move(event);
    const { partId, slot, moved } = gesture;
    gesture = undefined;
    scene.highlight();
    if (partId) {
      if (moved) attempt(partId, slotAt(dragPoint));
      else select(partId);
    } else if (!moved && slot && slotAt(scene.toScenePoint(event)) === slot) {
      placeSelection(slot);
    }
  });

  function cancel(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const { partId, moved } = gesture;
    gesture = undefined;
    scene.highlight();
    if (partId && moved) {
      const part = parts.get(partId)!;
      settling = true;
      scene.settle(partId, part.home, false, () => { settling = false; }, true);
    }
  }

  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);

  function restart() {
    state = resetState();
    placementInfo = '';
    lastSlot = undefined;
    setSelected();
    reason.textContent = '';
    clearShare();
    host.classList.remove('scene-complete');
    scene.reset();
    finale?.reset();
    recipePanel.reset();
    codePanel?.update(state, false);
    updateBench();
    for (const button of slotButtons.values()) button.hidden = false;
    updateProgress();
    partButtons.values().next().value?.focus();
  }

  reset.addEventListener('click', restart);
  setSelected();
  updateBench();
  updateProgress();
  codePanel?.update(state, false);

  return () => {
    reset.removeEventListener('click', restart);
    share.removeEventListener('click', handleShare);
    clearShare();
    recipePanel.reset();
    finale?.reset();
    scene.destroy();
    host.replaceChildren();
    host.classList.remove('scene-complete');
    method.querySelector('ol')!.replaceChildren();
    method.hidden = true;
    codeHost.replaceChildren();
    codeHost.hidden = true;
    sourcesHost.replaceChildren();
    completionPanel.hidden = true;
    reason.textContent = '';
  };
}

function mountRouter() {
  const modules = import.meta.glob<unknown>('../../content/assemblies/*.json', {
    eager: true,
    import: 'default',
  });
  const assemblies = Object.values(modules).map(validateAssembly).sort((a, b) =>
    (a.order ?? Infinity) - (b.order ?? Infinity) || a.title.localeCompare(b.title),
  );
  if (!assemblies.length) throw new Error('No assemblies found.');
  validateSeries(assemblies);
  const groups = groupSeries(assemblies);
  let storage: Storage | undefined;
  try {
    storage = window.localStorage;
  } catch {
    // Completion memory still works for the current visit.
  }
  const completed = readCompleted(storage);
  const main = document.querySelector('main')!;
  const gallery = document.querySelector<HTMLElement>('#gallery')!;
  const galleryTitle = document.querySelector<HTMLHeadingElement>('#gallery-title')!;
  const grid = document.querySelector<HTMLElement>('#gallery-grid')!;
  const filters = document.querySelector<HTMLElement>('#gallery-filters')!;
  const filterState: { category: string | null } = { category: null };
  const assemblyPage = document.querySelector<HTMLElement>('#assembly-page')!;
  const roadmap = document.querySelector<HTMLElement>('#roadmap')!;
  const roadmapTitle = document.querySelector<HTMLHeadingElement>('#roadmap-title')!;
  const back = document.querySelector<HTMLAnchorElement>('#gallery-back')!;
  const announcement = document.querySelector<HTMLElement>('#route-announcement')!;

  function focusHeading(heading: HTMLHeadingElement) {
    window.scrollTo(0, 0);
    heading.focus({ preventScroll: true });
    announcement.textContent = heading.textContent;
  }

  let current: Assembly | LessonSeries | null | undefined;
  let dispose: (() => void) | undefined;
  let pending = Promise.resolve();
  function navigate() {
    pending = pending.then(async () => {
      const assembly = assemblies.find(({ id }) => `#${encodeURIComponent(id)}` === location.hash) ?? null;
      const series = assembly ? undefined :
        [...groups.values()].find(({ id }) => `#${encodeURIComponent(id)}` === location.hash);
      const route = assembly ?? series ?? null;
      if (route === current) return;
      dispose?.();
      dispose = undefined;
      current = undefined;
      document.title = route ? `${route.title} · Assemblies` : 'Assemblies';
      main.dataset.route = assembly ? 'assembly' : series ? 'series' : 'gallery';
      main.dataset.layout = assembly?.layout ?? '';
      main.dataset.language = assembly?.language ?? '';
      gallery.hidden = route !== null;
      assemblyPage.hidden = assembly === null;
      roadmap.hidden = !series;
      back.hidden = !series;
      breadcrumb.hidden = !assembly;
      if (assembly) {
        progress.hidden = false;
        progress.textContent = 'Loading assembly…';
        title.textContent = assembly.title;
        focusHeading(title);
        dispose = await start(assembly, () => {
          completed.add(assembly.id);
          rememberCompletion(storage, assembly.id);
        }, assembly.series ? groups.get(assembly.series.id) : undefined);
      } else if (series) {
        roadmapTitle.textContent = series.title;
        focusHeading(roadmapTitle);
        dispose = mountRoadmap(roadmap, series, completed);
      } else {
        focusHeading(galleryTitle);
        dispose = mountGallery(grid, filters, assemblies, completed, filterState, groups);
      }
      current = route;
    }).catch(showLoadError);
  }
  window.addEventListener('hashchange', navigate);
  navigate();
}

function showLoadError(error: unknown) {
  console.error(error);
  progress.textContent = 'Reload the page to try opening the assembly again.';
}

try {
  mountRouter();
} catch (error) {
  showLoadError(error);
}
