const namespace = 'http://www.w3.org/2000/svg';

// One closed line, folded into alternating loops between the rows of dots.
const pathData = `M 28 24
  C 42 8 54 10 66 25 S 90 45 104 25 S 128 7 142 25 S 166 45 180 25
  S 208 11 218 28 C 231 50 209 62 190 56
  C 173 50 162 43 149 57 S 126 78 112 59 S 89 41 75 59 S 51 78 38 60
  C 20 37 5 64 22 81 C 36 94 51 76 66 91
  S 90 112 104 93 S 128 75 142 93 S 166 112 180 93
  C 196 71 225 76 221 102 C 218 122 202 134 184 120
  S 160 103 146 121 S 122 141 108 121 S 84 102 70 121 S 43 139 28 123
  C 6 99 6 48 28 24 Z`;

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
  svg.setAttribute('viewBox', '0 0 236 148');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.classList.add('weave-mark');
  for (const y of [30, 58, 86, 114]) {
    for (const x of [42, 80, 118, 156, 194]) {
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
  line.setAttribute('stroke-width', '4');
  line.setAttribute('stroke-linecap', 'round');
  svg.append(line);
  return { svg, ...bindWeave(svg, line, link) };
}
