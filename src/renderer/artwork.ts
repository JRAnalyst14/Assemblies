import type { Artwork } from '../engine/artwork';

const namespace = 'http://www.w3.org/2000/svg';

export function createArtwork(artwork: Artwork) {
  function element<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number>) {
    const node = document.createElementNS(namespace, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
    return node;
  }
  const svg = element('svg', { viewBox: artwork.viewBox.join(' '), 'aria-hidden': 'true' });
  const groups = new Map(artwork.layers.map((layer) => {
    const group = element('g', { 'data-layer': layer.id, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    group.setAttribute('fill', layer.fill ?? (layer.kind === 'dots' ? 'var(--ink)' : 'none'));
    if (layer.stroke) {
      group.setAttribute('stroke', layer.stroke);
      group.setAttribute('stroke-width', layer.kind === 'lines' ? '1' : '3');
    }
    if (layer.dash) group.setAttribute('stroke-dasharray', layer.dash.join(' '));
    if (layer.fillOpacity !== undefined) group.setAttribute('fill-opacity', String(layer.fillOpacity));
    const shapes = layer.kind === 'lines'
      ? layer.elements.map(([x1, y1, x2, y2]) => element('line', { x1, y1, x2, y2 }))
      : layer.kind === 'dots'
        ? layer.elements.map(([cx, cy, r]) => element('circle', { cx, cy, r }))
        : layer.elements.map((d) => element('path', { d }));
    group.append(...shapes, ...(layer.labels ?? []).map(({ x, y, text, align = 'start' }) => {
      const label = element('text', {
        x, y, 'text-anchor': align, 'dominant-baseline': 'middle',
        fill: 'var(--ink)', 'fill-opacity': 1, stroke: 'none', 'font-family': 'Manrope, sans-serif',
        'font-size': artwork.labelSize ?? 24,
      });
      label.textContent = text;
      return label;
    }));
    svg.append(group);
    return [layer.id, { group, opacity: layer.opacity ?? 1 }];
  }));
  return { svg, groups };
}
