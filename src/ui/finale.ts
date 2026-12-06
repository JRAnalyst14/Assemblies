import { gsap } from 'gsap';
import type { Assembly } from '../engine/snap';
import { motion } from './tokens';

const images = import.meta.glob<string>('../assets/finales/*', {
  eager: true, query: '?url', import: 'default',
});

export async function createFinale(host: HTMLElement, assembly: Assembly) {
  const metadata = assembly.finaleImage;
  if (!metadata) return;
  const src = images[`../assets/finales/${metadata.src}`];
  if (!src) return;

  const frame = document.createElement('figure');
  frame.className = 'finale-image';
  frame.hidden = true;
  const image = new Image();
  image.alt = `Finished ${assembly.title}`;
  image.src = src;
  try {
    await image.decode();
  } catch {
    return;
  }

  frame.append(image);
  if (!metadata.placeholder && metadata.credit) {
    const credit = document.createElement('figcaption');
    credit.textContent = metadata.credit;
    frame.append(credit);
  }
  host.append(frame);

  return {
    show(reduce: boolean) {
      frame.hidden = false;
      if (reduce) frame.style.opacity = '1';
      else gsap.fromTo(frame, { opacity: 0 }, { opacity: 1, duration: motion.crossfade, ease: 'power1.inOut' });
    },
    reset() {
      gsap.killTweensOf(frame);
      frame.hidden = true;
      frame.style.opacity = '';
    },
  };
}
