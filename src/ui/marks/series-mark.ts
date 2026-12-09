import { createWeave } from './weave';

export function createSeriesMark(mark: 'weave' | 'data-boxes' | undefined, accent: string, link?: HTMLAnchorElement) {
  if (!mark) return;
  if (mark === 'weave') return createWeave(accent, link);
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 320 170');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('data-boxes-mark');
  for (const [index, text] of ['A', '2', '✓'].entries()) {
    const rect = document.createElementNS(namespace, 'rect');
    rect.setAttribute('x', String(69 + index * 63));
    rect.setAttribute('y', '58');
    rect.setAttribute('width', '55');
    rect.setAttribute('height', '54');
    rect.setAttribute('rx', '5');
    rect.setAttribute('fill', index === 2 ? accent : 'none');
    rect.setAttribute('stroke', accent);
    rect.setAttribute('stroke-width', '3');
    const label = document.createElementNS(namespace, 'text');
    label.setAttribute('x', String(96 + index * 63));
    label.setAttribute('y', '95');
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('font-size', '27');
    label.setAttribute('fill', index === 2 ? 'var(--paper)' : accent);
    label.textContent = text;
    svg.append(rect, label);
  }
  return { svg, stop() {}, replay() {}, dispose() {} };
}
