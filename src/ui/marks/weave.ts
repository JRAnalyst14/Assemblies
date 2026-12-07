const namespace = 'http://www.w3.org/2000/svg';

// Alternate above and below each dot, with the return curve outside the row turns.
const pathData = `M 88 30
  C 102 30 110 50 124 50 S 146 30 160 30 S 182 50 196 50 S 218 30 232 30
  C 247 30 270 34 270 51 C 270 69 248 80 232 80
  C 218 80 210 60 196 60 S 174 80 160 80 S 138 60 124 60 S 102 80 88 80
  C 76 80 64 80 64 90 C 64 100 76 110 88 110
  C 102 110 110 90 124 90 S 146 110 160 110 S 182 90 196 90 S 218 110 232 110
  C 246 110 258 108 258 121 C 258 134 247 140 232 140
  C 218 140 210 120 196 120 S 174 140 160 140 S 138 120 124 120 S 102 140 88 140
  C 58 140 50 121 50 85 C 50 52 62 30 88 30 Z`;

export function bindWeave(svg: SVGSVGElement, line: SVGPathElement, link?: HTMLAnchorElement) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let animation: Animation | undefined;
  const stop = () => {
    animation?.cancel();
    animation = undefined;
  };
  const replay = () => {
    if (motion.matches) return;
    observer?.disconnect();
    stop();
    const length = `${line.getTotalLength()}px`;
    animation = line.animate([
      { strokeDasharray: length, strokeDashoffset: length },
      { strokeDasharray: length, strokeDashoffset: '0px' },
    ], {
      duration: 3000, easing: 'ease-in-out',
    });
  };
  const observer = typeof IntersectionObserver === 'undefined' ? undefined :
    new IntersectionObserver((entries) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) {
        observer?.disconnect();
        replay();
      }
    });
  if (!motion.matches) observer?.observe(svg);
  const hover = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') replay();
  };
  const focus = () => {
    if (link?.matches(':focus-visible')) replay();
  };
  link?.addEventListener('pointerenter', hover);
  link?.addEventListener('focus', focus);
  motion.addEventListener('change', stop);
  return {
    stop,
    dispose() {
      stop();
      observer?.disconnect();
      motion.removeEventListener('change', stop);
      link?.removeEventListener('pointerenter', hover);
      link?.removeEventListener('focus', focus);
    },
  };
}

export function createWeave(accent: string, link?: HTMLAnchorElement) {
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 320 170');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.classList.add('weave-mark');
  for (const y of [40, 70, 100, 130]) {
    for (const x of [88, 124, 160, 196, 232]) {
      const dot = document.createElementNS(namespace, 'circle');
      dot.setAttribute('cx', String(x));
      dot.setAttribute('cy', String(y));
      dot.setAttribute('r', '2.3');
      dot.setAttribute('fill', 'var(--mutedInk)');
      svg.append(dot);
    }
  }
  const line = document.createElementNS(namespace, 'path');
  line.setAttribute('d', pathData);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', accent);
  line.setAttribute('stroke-width', '3');
  line.setAttribute('stroke-linecap', 'round');
  svg.append(line);
  return { svg, ...bindWeave(svg, line, link) };
}
