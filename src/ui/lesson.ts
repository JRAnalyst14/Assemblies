import { islNoteId, islPracticeId, isIslLesson } from '../engine/isl-orientation';
import { createPracticeChecklist } from './practice-checklist';
import { addSources } from './sources';
import { createEngine, resetState, type Assembly, type Point, type Slot, type SnapState } from '../engine/snap';
import { mountLearningAid } from './learning-aid';
import { mountCodePanel } from './code-panel';
import { findSection } from '../engine/sections';
import { validateArtwork } from '../engine/artwork';
import { loadLessonArtwork } from './lesson-artwork';
import { createStack } from '../renderer/stack';
import { createExploded } from '../renderer/exploded';
import { createCookTray } from './cook-tray';
import { mountVariants } from './variants';
import { sharePage } from './share';
import { shouldShowFinale } from './completion';
import { createFinale } from './finale';
import type { connectFeedback } from './feedback';
import { createRecipePanel } from './recipe';
import type { LessonListing } from './catalogue-data';
import type { LessonSeries } from './series-grouping';
import { routeUrl } from './metadata';

const host = document.querySelector<HTMLDivElement>('#scene')!;
const progress = document.querySelector<HTMLParagraphElement>('#progress')!;
const reason = document.querySelector<HTMLParagraphElement>('#reason')!;
const reset = document.querySelector<HTMLButtonElement>('#reset')!;
const completionPanel = document.querySelector<HTMLElement>('#completion-panel')!;
const sourcesHost = document.querySelector('#assembly-sources')!;
const method = document.querySelector<HTMLElement>('#recipe')!;
const publishedSite = document.querySelector<HTMLMetaElement>('meta[name="assemblies:site-url"]')?.content;

function fitStage({ width, height }: Assembly['canvas']) {
  const card = host.closest<HTMLElement>('.stage-card')!;
  function update() {
    const style = getComputedStyle(card);
    const vertical = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) +
      parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    const horizontal = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) +
      parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
    const top = card.getBoundingClientRect().top + window.scrollY;
    const available = Math.max(0, window.innerHeight - top - vertical);
    card.style.setProperty('--stage-max-width', `${Math.floor(available * width / height + horizontal)}px`);
  }
  const observer = new ResizeObserver(update);
  observer.observe(document.querySelector('.page-header')!);
  observer.observe(document.querySelector('#tutorial-header')!);
  window.addEventListener('resize', update);
  update();
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', update);
    card.style.removeProperty('--stage-max-width');
  };
}

export async function start(assembly: Assembly, complete: () => void, setProgress: (step: number) => void,
  feedback: ReturnType<typeof connectFeedback>, series?: LessonSeries, linkedNext?: LessonListing,
  drafts?: Map<string, SnapState>, related?: LessonListing) {
  const { width, height } = assembly.canvas;
  document.documentElement.style.setProperty('--accent', assembly.accent);
  const stack = assembly.layout === 'exploded' ? createExploded(host, assembly, select, placeSelection, attempt) :
    assembly.layout === 'stack' || assembly.layout === 'handshape' || assembly.timelineStyle ? createStack(host, assembly,
    assembly.artworkRef ? validateArtwork(await loadLessonArtwork(assembly.artworkRef)) : undefined,
    select, placeSelection, attempt) : undefined;
  // Two frames give the title and static poster a paint opportunity before canvas work.
  if (!stack && document.visibilityState === 'visible') {
    await new Promise<void>((resolve) => {
      const timeout = window.setTimeout(resolve, 100);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        clearTimeout(timeout);
        resolve();
      }));
    });
  }
  const renderer = stack ? undefined : await import('../renderer/scene');
  if (renderer) host.style.setProperty('--bench-height', `${100 * (1 - renderer.stageRatio) * height / width}%`);
  const surface = assembly.diagram ? document.createElement('div') : host;
  if (assembly.diagram) {
    const lanes = document.createElement('div');
    lanes.className = 'diagram-lanes';
    for (const name of assembly.diagram.lanes) {
      const lane = document.createElement('span');
      lane.textContent = name;
      lanes.append(lane);
    }
    surface.className = 'diagram-surface';
    surface.classList.toggle('message-surface', !!assembly.diagram.messages);
    host.append(lanes, surface);
  }
  const scene = await renderer?.createScene(surface, assembly);
  const externalTray = !!scene && (!!assembly.diagram || (assembly.section === 'cook' && !!assembly.silhouette));
  document.querySelector('main')!.dataset.externalTray = String(externalTray);
  host.classList.toggle('cook-scene', externalTray);
  host.classList.toggle('diagram-scene', !!assembly.diagram);
  const finale = scene ? await createFinale(host, assembly) : undefined;
  const recipePanel = createRecipePanel(method, assembly);
  const codeHost = document.querySelector<HTMLElement>('#code-panel')!;
  const codePanel = mountCodePanel(codeHost, assembly, related);
  const stopFittingStage = scene && fitStage(assembly.canvas);
  const section = findSection(assembly.section)!;
  const next = linkedNext ?? series?.lessons[series.lessons.findIndex(({ id }) => id === assembly.id) + 1];
  const nextLink = document.querySelector<HTMLAnchorElement>('#completion-next')!;
  const nextSection = assembly.id === islPracticeId ? section : undefined;
  nextLink.hidden = !next && !nextSection;
  if (next) {
    const nextSeries = linkedNext?.series && assembly.series?.id !== linkedNext.series.id ? linkedNext.series : undefined;
    nextLink.href = `#${encodeURIComponent(nextSeries?.id ?? next.id)}`;
    nextLink.textContent = nextSeries ? `Next series: ${nextSeries.title}` : `Next lesson: ${next.title}`;
  }
  if (!next && nextSection) {
    nextLink.href = `#${encodeURIComponent(nextSection.id)}`;
    nextLink.textContent = 'Back to ' + nextSection.title;
  }
  const backLink = document.querySelector<HTMLAnchorElement>('#completion-back')!;
  backLink.href = `#${encodeURIComponent(series?.id ?? section.id)}`;
  backLink.textContent = `Back to ${series?.title ?? section.title}`;
  const idea = document.querySelector<HTMLElement>('#completion-idea')!;
  idea.hidden = !assembly.keyIdea;
  idea.querySelector('span')!.textContent = assembly.keyIdea ?? '';
  const practice = assembly.id === islPracticeId ? createPracticeChecklist(assembly) : undefined;
  if (practice) completionPanel.after(practice);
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
      const url = publishedSite ? routeUrl(new URL(publishedSite), assembly.id).href : location.href;
      if (await sharePage(url, assembly.title, navigator) === 'copied') message = 'Link copied';
    } catch {
      message = 'Could not copy the link.';
    }
    if (revision !== shareRevision || !message) return;
    shareStatus.textContent = message;
    shareTimer = window.setTimeout(clearShare, 2000);
  }
  share.addEventListener('click', handleShare);
  if (assembly.sources?.length) addSources(sourcesHost, assembly.sources,
    assembly.language || assembly.learningAid || assembly.section === 'systems' || assembly.layout === 'exploded' ? 'Learning sources' :
      assembly.layout === 'timeline' ? 'Training sources' : undefined, assembly.id === islNoteId);
  if (assembly.learningAid) mountLearningAid(sourcesHost, assembly);
  const engine = createEngine(assembly);
  let state = drafts?.get(assembly.id) ?? resetState();
  if (stack && drafts) {
    for (const slot of assembly.slots) {
      if (state.placed[slot.id]) stack.place(slot, slot.accepts, state, 0);
    }
  }
  const variantPanel = mountVariants(document.querySelector('#variants-panel')!, assembly.variants ?? [], (variant) => {
    if (!engine.isComplete(state)) return;
    completionMessage.hidden = !!variant || !shouldShowFinale(assembly.completionText ?? placementInfo, assembly.keyIdea);
    codePanel?.update(state, true, undefined, variant);
    stack?.displayVariant(variant);
  });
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
    if (externalTray) {
      const scaleX = scene!.canvas.clientWidth / width;
      const scaleY = scene!.canvas.clientHeight / height;
      button.style.left = `${x * scaleX}px`;
      button.style.top = `${y * scaleY}px`;
      button.style.width = `${target.width * scaleX}px`;
      button.style.height = `${target.height * scaleY}px`;
      return;
    }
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
    surface.append(button);
    return button;
  }

  const partButtons = stack?.partButtons ?? (externalTray ? createCookTray(host, assembly.parts, select) : new Map(assembly.parts.map((part) => [
    part.id,
    addTarget(part.label, scene!.parts.get(part.id)!.home, { width: scene!.size, height: scene!.size }, () => select(part.id)),
  ])));
  const slotButtons = stack?.slotButtons ?? new Map(assembly.slots.map((slot) => {
    const location = scene!.slotLocation(slot.id);
    const part = assembly.parts.find(({ id }) => id === slot.accepts)!;
    const day = slot.label ? `, ${slot.label}` : '';
    const button = addTarget(
      `Step ${slot.order} slot for ${part.label}${day}`,
      location,
      location,
      () => placeSelection(slot, true),
    );
    if (assembly.diagram) {
      button.textContent = String(slot.order);
      const lane = Math.min(assembly.diagram.lanes.length - 1,
        Math.floor(slot.x / width * assembly.diagram.lanes.length));
      button.setAttribute('aria-description', assembly.diagram.lanes[lane]);
    }
    return [slot.id, button];
  }));
  scene?.onLayout(() => {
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
    if (stack && 'selectCopies' in stack) stack.selectCopies(selected);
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
    if (practice) practice.hidden = step !== null;
    variantPanel.show(step === null);
    if (step === null) {
      completionMessage.textContent = assembly.completionText ?? placementInfo;
      completionMessage.hidden = !shouldShowFinale(completionMessage.textContent, assembly.keyIdea);
      for (const button of partButtons.values()) button.hidden = true;
      if (scene && !assembly.diagram) for (const button of slotButtons.values()) button.hidden = true;
      return;
    }
    const current = assembly.slots.filter((slot) => slot.order === step);
    const instruction = current.length > 1
      ? assembly.groups?.[step]?.instruction ?? 'Place the parts in any order.'
      : assembly.exploded
        ? `Fit the ${assembly.parts.find(({ id }) => id === current[0].accepts)!.label.toLowerCase()}.`
      : current[0].whyHere + (lastSlot?.recipe ? '' : info);
    progress.textContent = `Step ${step} of ${engine.totalSteps} · ${instruction}`;
  }

  function attempt(partId: string, slot?: Slot, focusNext = false) {
    const result = engine.trySnap(state, partId, slot?.id ?? '');
    const matching = slot && slot.accepts !== partId
      ? assembly.slots.find((candidate) => candidate.accepts === partId && candidate.order === slot.order)
        ?? (assembly.language ? assembly.slots.find((candidate) => candidate.accepts === partId) : undefined)
      : undefined;
    const hint = matching?.whyHere;
    const pendingOrder = engine.currentStep(state);
    const nextAssemblyHint = (assembly.exploded?.machineCycle || isIslLesson(assembly.id)) &&
      slot && pendingOrder !== null && slot.order !== pendingOrder
      ? assembly.slots.find(({ order }) => order === pendingOrder)?.whyHere : undefined;
    reason.textContent = result.ok ? '' : nextAssemblyHint ?? hint ?? result.reason;
    if (!result.ok) feedback.placement(false);
    settling = true;
    if (result.ok) {
      delete document.querySelector('main')!.dataset.stageShape;
      setSelected();
    }
    function settled() {
      settling = false;
      if (externalTray) scene!.parts.get(partId)!.view.visible = false;
      if (!result.ok) return;

      const remaining = engine.remainingCopies(state, partId);
      scene?.place(partId, slot!.id, remaining);
      if (assembly.diagram) {
        const target = slotButtons.get(slot!.id)!;
        const part = assembly.parts.find(({ id }) => id === partId)!;
        target.textContent = part.tagline ?? part.label;
        target.disabled = true;
      }
      stack?.place(slot!, partId, state, remaining);
      feedback.placement(true);
      lastSlot = slot;
      placementInfo = assembly.parts.find(({ id }) => id === partId)!.info;
      updateBench();
      updateProgress();
      codePanel?.update(state, engine.isComplete(state), slot!.id);
      if (engine.isComplete(state)) {
        drafts?.delete(assembly.id);
        complete();
        feedback.complete();
        stack?.complete();
        if (scene) host.classList.add('scene-complete');
        scene?.complete((reduce) => {
          if (!finale) return;
          finale.show(reduce);
          scene.fadeSilhouette(reduce);
        });
      } else drafts?.set(assembly.id, state);
      if (focusNext) {
        if (engine.isComplete(state)) reset.focus();
        else {
          const next = assembly.slots.find((item) =>
            item.order === engine.currentStep(state) && !Object.hasOwn(state.placed, item.id),
          );
          if (next) partButtons.get(next.accepts)?.focus();
        }
      }
    }
    if (scene) {
      const part = scene.parts.get(partId)!;
      scene.raise(part.view);
      scene.settle(partId, result.ok ? scene.slotLocation(slot!.id) : part.home, result.ok, settled);
    } else settled();
  }

  function placeSelection(slot: Slot, focusNext = false) {
    if (settling || gesture || engine.isComplete(state)) return;
    if (selected) attempt(selected, slot, focusNext);
    else reason.textContent = 'Select a part from the bench first.';
  }

  type CanvasScene = NonNullable<typeof scene>;
  function bindCanvasInteractions(scene: CanvasScene) {
    const { canvas, parts } = scene;
    const surface: HTMLElement = externalTray ? host : canvas;
    const controller = new AbortController();
    const listener = { signal: controller.signal };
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

    surface.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || gesture || settling || engine.isComplete(state)) return;
      const point = scene.toScenePoint(event);
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-cook-part]') : null;
      const part = assembly.parts.find(({ id }) => !partButtons.get(id)!.hidden &&
        (externalTray ? target?.dataset.cookPart === id : scene.contains(parts.get(id)!.home, point)));
      if (externalTray && !part && event.target !== canvas) return;
      const slot = part ? undefined : slotAt(point);
      if (!part && !slot) return;

      const home = part && !externalTray ? parts.get(part.id)!.home : point;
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
      surface.setPointerCapture(event.pointerId);
    }, listener);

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

    surface.addEventListener('pointermove', move, listener);
    surface.addEventListener('pointerup', (event) => {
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
    }, listener);

    function cancel(event: PointerEvent) {
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      const { partId, moved } = gesture;
      gesture = undefined;
      scene.highlight();
      if (partId && moved) {
        const part = parts.get(partId)!;
        settling = true;
        scene.settle(partId, part.home, false, () => {
          settling = false;
          if (externalTray) part.view.visible = false;
        }, true);
      }
    }

    surface.addEventListener('pointercancel', cancel, listener);
    surface.addEventListener('lostpointercapture', cancel, listener);
    return () => controller.abort();
  }
  const unbindCanvas = scene && bindCanvasInteractions(scene);

  function restart() {
    drafts?.delete(assembly.id);
    state = resetState();
    placementInfo = '';
    lastSlot = undefined;
    variantPanel.reset();
    setSelected();
    reason.textContent = '';
    clearShare();
    host.classList.remove('scene-complete');
    scene?.reset();
    stack?.reset();
    finale?.reset();
    recipePanel.reset();
    codePanel?.update(state, false);
    updateBench();
    for (const button of slotButtons.values()) button.hidden = false;
    if (assembly.diagram) {
      for (const slot of assembly.slots) {
        const target = slotButtons.get(slot.id)!;
        target.textContent = String(slot.order);
        target.disabled = false;
      }
    }
    updateProgress();
    partButtons.values().next().value?.focus();
  }

  reset.addEventListener('click', restart);
  setSelected();
  updateBench();
  updateProgress();
  codePanel?.update(state, false);

  return () => {
    unbindCanvas?.();
    host.classList.remove('cook-scene', 'diagram-scene');
    delete document.querySelector('main')!.dataset.externalTray;
    variantPanel.destroy();
    practice?.remove();
    stopFittingStage?.();
    reset.removeEventListener('click', restart);
    share.removeEventListener('click', handleShare);
    clearShare();
    recipePanel.reset();
    finale?.reset();
    scene?.destroy();
    stack?.destroy();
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
