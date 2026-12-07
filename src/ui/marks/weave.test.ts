import { afterEach, expect, it, vi } from 'vitest';
import { bindWeave } from './weave';

afterEach(() => vi.unstubAllGlobals());

it('keeps the line fully drawn in reduced motion, including on link focus', () => {
  const motion = Object.assign(new EventTarget(), { matches: true });
  const observe = vi.fn();
  vi.stubGlobal('matchMedia', () => motion);
  vi.stubGlobal('IntersectionObserver', class {
    observe = observe;
    disconnect = vi.fn();
  });
  const link = Object.assign(new EventTarget(), { matches: () => true });
  const line = { animate: vi.fn() };
  const mark = bindWeave({} as SVGSVGElement, line as unknown as SVGPathElement,
    link as unknown as HTMLAnchorElement);
  link.dispatchEvent(new Event('focus'));
  expect(observe).not.toHaveBeenCalled();
  expect(line.animate).not.toHaveBeenCalled();
  mark.dispose();
});
