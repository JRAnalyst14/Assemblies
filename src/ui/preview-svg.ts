import type { PreviewAssembly } from './catalogue-data';
import { layerRegions } from '../renderer/layers';

const namespace = 'http://www.w3.org/2000/svg';

export function svgElement<Tag extends keyof SVGElementTagNameMap>(
  tag: Tag, attributes: Record<string, string | number>,
): SVGElementTagNameMap[Tag] {
  const element = document.createElementNS(namespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

export function addSilhouette(svg: SVGElement, assembly: PreviewAssembly, key: string,
  add: (parent: SVGElement, shape: SVGElement, order: number) => void,
) {
  const { width, height } = assembly.canvas;
  const stageHeight = height * 0.7;
  const clipId = `preview-outline-${key}`;
  const defs = svgElement('defs', {});
  const clip = svgElement('clipPath', { id: clipId });
  const outline = svgElement('path', { d: assembly.silhouette ?? '' });
  clip.append(outline);
  defs.append(clip);
  const parts = new Map(assembly.parts.map((part) => [part.id, part]));
  const fills = svgElement('g', { 'clip-path': `url(#${clipId})` });
  for (const region of layerRegions(assembly.slots, { x: 0, y: 0, width, height: stageHeight })) {
    const { slot, ...bounds } = region;
    const fill = parts.get(slot.accepts)?.color ?? assembly.accent;
    add(fills, svgElement('rect', { ...bounds, fill }), slot.order);
  }
  svg.append(defs, fills, svgElement('path', {
    d: assembly.silhouette ?? '',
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
}
