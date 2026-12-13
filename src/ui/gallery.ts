import { isIslLesson } from '../engine/isl-orientation';
import type { Assembly } from '../engine/snap';
import { layerRegions } from '../renderer/layers';
import type { LessonSeries } from './series';
import { createSeriesMark } from './marks/series-mark';
import { artworkId, validateArtwork, variantOnlyLayers } from '../engine/artwork';
import { createArtwork } from '../renderer/artwork';
import { artworks } from './artwork-catalog';

const namespace = 'http://www.w3.org/2000/svg';
const previewDuration = 1200;
const minimumLabelPixels = 9;
const icons = import.meta.glob<string>('../assets/icons/*.{svg,png}', {
  eager: true, query: '?inline', import: 'default',
});

function svgElement<Tag extends keyof SVGElementTagNameMap>(
  tag: Tag, attributes: Record<string, string | number>,
): SVGElementTagNameMap[Tag] {
  const element = document.createElementNS(namespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

export function createPreview(assembly: Assembly, key: string) {
  if (assembly.layout === 'handshape') {
    const svg = svgElement('svg', { viewBox: '0 0 320 170', 'aria-hidden': 'true' });
    if (assembly.handshapeLanguage !== 'isl') svg.append(svgElement('path', {
      d: 'M150 48V31q0-7 6-7t6 7v-8q0-7 6-7t6 7v8-4q0-7 6-7t6 7v9-4q0-6 5-6t5 6v18q0 18-18 18h-10q-9 0-16-7l-12-11q-5-5-1-9t9 0l7 6',
      transform: 'translate(-9 0)', fill: 'none', stroke: assembly.accent,
      'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    }));
    for (const [index, slot] of assembly.slots.toSorted((a, b) => a.order - b.order).entries()) {
      const x = 40 + index * 62;
      const label = svgElement('text', { x: x + 27, y: 122, 'text-anchor': 'middle', 'font-size': 23, fill: 'var(--ink)' });
      label.textContent = assembly.parts.find(({ id }) => id === slot.accepts)!.label;
      svg.append(svgElement('rect', { x, y: 87, width: 54, height: 54, rx: 8, fill: 'var(--paper)',
        stroke: assembly.accent, 'stroke-width': 2, 'stroke-dasharray': '5 4' }), label);
    }
    return { svg, stop() {}, replay() {}, fitLabels() {} };
  }
  if (isIslLesson(assembly.id)) {
    const svg = svgElement('svg', { viewBox: '0 0 320 170', 'aria-hidden': 'true' });
    for (const [index, part] of assembly.parts.entries()) {
      const x = 63 + index % 3 * 68;
      const y = 24 + Math.floor(index / 3) * 68;
      svg.append(svgElement('rect', { x, y, width: 58, height: 54, rx: 8,
        fill: 'var(--paper)', stroke: assembly.accent, 'stroke-width': 2 }));
      if (part.icon) svg.append(svgElement('image', { x: x + 14, y: y + 12, width: 30, height: 30,
        href: icons['../assets/icons/' + part.icon + '.svg'] }));
    }
    return { svg, stop() {}, replay() {}, fitLabels() {} };
  }
  if (assembly.section === 'communication') {
    const svg = svgElement('svg', { viewBox: '0 0 320 170', 'aria-hidden': 'true' });
    svg.append(svgElement('path', {
      d: 'M79 93V62q0-11 9-11t9 11V44q0-11 9-11t9 11v18-11q0-11 9-11t9 11v19-9q0-11 9-11t9 11v40q0 34-31 34-17 0-29-14l-20-23q-8-10 1-17 7-5 15 4l9 9',
      fill: 'none', stroke: assembly.accent, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    }), svgElement('path', {
      d: 'M178 43h77q15 0 15 15v33q0 15-15 15h-31l-20 16v-16h-26q-15 0-15-15V58q0-15 15-15ZM188 70h55m-55 17h39',
      fill: 'none', stroke: assembly.accent, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    }));
    return { svg, stop() {}, replay() {}, fitLabels() {} };
  }
  if (assembly.dataPicture) {
    const { svg, stop } = createSeriesMark('data-boxes', assembly.accent)!;
    return { svg, stop, replay() {}, fitLabels() {} };
  }
  const { width, height } = assembly.canvas;
  const stageHeight = height * 0.7;
  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${stageHeight}`,
    'aria-hidden': 'true',
    focusable: 'false',
    class: 'gallery-preview',
  });
  const parts = new Map(assembly.parts.map((part) => [part.id, part]));
  const slots = new Map(assembly.slots.map((slot) => [slot.id, slot]));
  const items: { shape: SVGElement; order: number }[] = [];
  const labels: { text: SVGTextElement; maxWidth: number; icon?: SVGImageElement }[] = [];
  const add = (parent: SVGElement, shape: SVGElement, order: number) => {
    parent.append(shape);
    items.push({ shape, order });
  };

  if (assembly.exploded) {
    svg.setAttribute('viewBox', '0 32 360 538');
    svg.append(svgElement('path', { d: assembly.exploded.outline, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 3 }));
    const kind = assembly.exploded.machineCycle?.kind;
    for (const slot of assembly.slots) {
      const tubing = kind === 'refrigerator' && slot.accepts === 'tubing';
      const { assembled, shape } = assembly.exploded.parts[slot.accepts];
      add(svg, svgElement('path', { d: shape, transform: `translate(${assembled.x} ${assembled.y})`,
        fill: tubing ? 'none' : 'var(--paper)', stroke: tubing ? 'var(--ink)' : assembly.accent,
          'fill-rule': kind === 'motor' && slot.accepts === 'coil' ? 'evenodd' : 'nonzero', 'stroke-width': 3, 'stroke-linejoin': 'round' }), slot.order);
    }
  } else if (assembly.artworkRef) {
    const artwork = validateArtwork(artworks.get(artworkId(assembly.artworkRef)));
    const drawing = createArtwork(artwork);
    const alternatives = variantOnlyLayers(assembly);
    svg.setAttribute('viewBox', artwork.viewBox.join(' '));
    const orders = new Map(assembly.slots.flatMap(({ order, reveal }) =>
      (reveal ?? []).map((id) => [id, order] as const)));
    const last = Math.max(...assembly.slots.map(({ order }) => order));
    if (assembly.finale?.type === 'draw') {
      assembly.finale.layers.forEach((id, index) => orders.set(id, last + index + 1));
    }
    for (const [id, { group, opacity }] of drawing.groups) {
      if (alternatives.has(id)) continue;
      group.style.opacity = String(opacity);
      add(svg, group, orders.get(id) ?? 1);
    }
  } else if (assembly.silhouette) {
    const clipId = `preview-outline-${key}`;
    const defs = svgElement('defs', {});
    const clip = svgElement('clipPath', { id: clipId });
    const outline = svgElement('path', { d: assembly.silhouette });
    clip.append(outline);
    defs.append(clip);
    const fills = svgElement('g', { 'clip-path': `url(#${clipId})` });
    for (const region of layerRegions(assembly.slots, { x: 0, y: 0, width, height: stageHeight })) {
      const { slot, ...bounds } = region;
      const fill = parts.get(slot.accepts)?.color ?? assembly.accent;
      add(fills, svgElement('rect', { ...bounds, fill }), slot.order);
    }
    svg.append(defs, fills, svgElement('path', {
      d: assembly.silhouette,
      fill: 'none',
      stroke: 'var(--ink)',
      'stroke-width': 6,
      'stroke-opacity': 0.72,
    }));
    if (assembly.silhouetteDetails) {
      svg.append(svgElement('path', {
        d: assembly.silhouetteDetails, fill: 'none', stroke: 'var(--ink)',
        'stroke-width': 6, 'stroke-opacity': 0.72, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      }));
    }
  } else {
    const messages = assembly.diagram?.messages;
    const defence = assembly.section === 'systems' && assembly.layout === 'stack';
    const links = messages ? assembly.slots.map(({ id }) => ({ from: id, to: id })) : assembly.links ?? [];
    for (const { from, to } of links) {
      const a = slots.get(from)!;
      const b = slots.get(to)!;
      add(svg, svgElement('line', {
        x1: a.x, y1: a.y, x2: messages ? width - a.x : b.x, y2: b.y,
        stroke: assembly.accent, 'stroke-width': 7, 'stroke-linecap': 'round',
      }), Math.max(a.order, b.order));
    }
    const timeline = assembly.layout === 'timeline';
    for (const slot of assembly.slots) {
      const size = defence ? 356 - slot.order * 26 : messages ? 350 : 118;
      const tileHeight = defence || messages ? 48 : size;
      const group = svgElement('g', {});
      group.append(svgElement('rect', {
        x: slot.x - size / 2, y: slot.y - tileHeight / 2, width: size, height: tileHeight, rx: 18,
        fill: 'var(--paper)', stroke: assembly.accent, 'stroke-width': 6,
      }));
      const part = parts.get(slot.accepts);
      const name = part?.label ?? '';
      const label = svgElement('text', {
        x: slot.x, y: slot.y, 'text-anchor': 'middle', 'dominant-baseline': 'central',
        fill: 'var(--ink)', 'font-size': Math.min(30, (size - 28) / Math.max(name.length, 1)),
        'font-weight': 700,
      });
      label.textContent = name;
      group.append(label);
      const iconName = part?.icon === 'milk' ? 'milk-3d.png' : `${part?.icon}.svg`;
      const image = icons[`../assets/icons/${iconName}`];
      const iconSize = Math.min(size, tileHeight) * 0.68;
      const icon = image ? svgElement('image', {
        href: image,
        x: slot.x - iconSize / 2,
        y: slot.y - iconSize / 2,
        width: iconSize,
        height: iconSize,
        visibility: 'hidden',
      }) : undefined;
      if (icon) group.append(icon);
      labels.push({ text: label, maxWidth: size - 28, icon });
      if (timeline && slot.label) {
        const day = svgElement('text', {
          x: slot.x, y: slot.y - size / 2 - 22, 'text-anchor': 'middle',
          fill: 'var(--ink)', 'font-size': 24,
        });
        day.textContent = slot.label;
        group.append(day);
        labels.push({ text: day, maxWidth: size - 20 });
      }
      add(svg, group, slot.order);
    }
  }

  const orders = [...new Set(items.map(({ order }) => order))].sort((a, b) => a - b);
  let animations: Animation[] = [];
  function stop() {
    for (const animation of animations) animation.cancel();
    animations = [];
  }

  return {
    svg,
    stop,
    fitLabels() {
      if (!svg.getClientRects().length) return;
      const transform = svg.getScreenCTM();
      const scale = transform ? Math.hypot(transform.c, transform.d) : 0;
      if (!scale) return;
      for (const { text, maxWidth, icon } of labels) {
        text.setAttribute('font-size', '30');
        const measured = text.getComputedTextLength();
        const fontSize = measured > maxWidth ? 30 * maxWidth / measured : 30;
        text.setAttribute('font-size', String(fontSize));
        if (icon) {
          const useIcon = fontSize * scale < minimumLabelPixels;
          text.setAttribute('visibility', useIcon ? 'hidden' : 'visible');
          icon.setAttribute('visibility', useIcon ? 'visible' : 'hidden');
        }
      }
    },
    replay(duration = previewDuration) {
      stop();
      const interval = duration / Math.max(orders.length, 1);
      animations = items.map(({ shape, order }) => shape.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { delay: orders.indexOf(order) * interval, duration: interval, easing: 'ease-out', fill: 'backwards' },
      ));
    },
  };
}

export function mountGallery(
  grid: HTMLElement, assemblies: Assembly[], completed: ReadonlySet<string>,
  series: ReadonlyMap<string, LessonSeries>,
  heading: 'h2' | 'h3' = 'h2',
) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let navigationTimer: number | undefined;
  const labelLayouts = new Map<Element, () => void>();
  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) labelLayouts.get(target)?.();
  });
  const seen = new Set<string>();
  const previews = assemblies.flatMap((lesson, index) => {
    const membership = lesson.series ? series.get(lesson.series.id) : undefined;
    const group = membership && membership.lessons.length > 1 ? membership : undefined;
    if (group && seen.has(group.id)) return [];
    if (group) seen.add(group.id);
    const assembly = group?.lessons[0] ?? lesson;
    const link = document.createElement('a');
    link.className = 'gallery-tile';
    link.href = `#${encodeURIComponent(group?.id ?? assembly.id)}`;
    link.style.setProperty('--tile-accent', assembly.accent);
    const mark = createSeriesMark(group?.mark, assembly.accent, link);
    const preview = mark ? undefined : createPreview(assembly, `gallery-${index}`);
    const visual = mark?.svg ?? preview!.svg;
    visual.classList.add('gallery-preview');
    const details = document.createElement('div');
    details.className = 'gallery-tile-details';
    const title = document.createElement(heading);
    title.textContent = group?.title ?? assembly.title;
    const category = document.createElement('span');
    category.className = 'gallery-category';
    category.textContent = group
      ? `${group.lessons.length} ${group.lessons.length === 1 ? 'lesson' : 'lessons'}`
      : [assembly.level, assembly.minutes ? `${assembly.minutes} min` : ''].filter(Boolean).join(' - ');
    details.append(title);
    if (category.textContent) details.append(category);
    const summary = group ? group.description : assembly.summary;
    if (summary) {
      const description = document.createElement('span');
      description.id = `gallery-summary-${index}`;
      description.hidden = true;
      description.textContent = summary;
      link.setAttribute('aria-describedby', description.id);
      details.append(description);
    }
    if (group ? group.lessons.every(({ id }) => completed.has(id)) : completed.has(assembly.id)) {
      const check = document.createElement('span');
      check.className = 'gallery-completed';
      check.innerHTML = '<span aria-hidden="true">✓</span><span class="sr-only">Completed</span>';
      details.append(check);
    }
    link.append(visual, details);
    grid.append(link);
    if (preview) {
      labelLayouts.set(visual, preview.fitLabels);
      observer.observe(visual);
      preview.fitLabels();
      void document.fonts.ready.then(() => {
        if (link.isConnected) preview.fitLabels();
      });
    }

    function replay() {
      if (!motion.matches) preview?.replay();
    }

    let touch = false;
    link.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') replay();
    });
    link.addEventListener('focus', replay);
    link.addEventListener('pointerdown', (event) => { touch = event.pointerType === 'touch'; });
    link.addEventListener('pointercancel', () => { touch = false; });
    link.addEventListener('click', (event) => {
      const tapped = touch && event.detail > 0;
      touch = false;
      if (!preview || !tapped || motion.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      replay();
      clearTimeout(navigationTimer);
      navigationTimer = window.setTimeout(() => { location.hash = link.hash; }, previewDuration);
    });
    return [{ preview: mark ?? preview!, mark }];
  });

  function stop() {
    for (const { preview } of previews) preview.stop();
  }
  motion.addEventListener('change', stop);
  return () => {
    clearTimeout(navigationTimer);
    observer.disconnect();
    motion.removeEventListener('change', stop);
    for (const { mark } of previews) mark?.dispose();
    stop();
    grid.replaceChildren();
  };
}
