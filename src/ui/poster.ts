import sizes from 'virtual:poster-sizes';

const pending = new WeakMap<HTMLImageElement, () => void>();
let observer: IntersectionObserver | undefined;

export function posterImage(poster: string) {
  const image = document.createElement('img');
  image.className = 'card-poster';
  image.alt = '';
  image.width = 480;
  image.height = 260;
  image.loading = 'lazy';
  image.decoding = 'async';
  observePoster(image, poster);
  return image;
}

export function observePoster(image: HTMLImageElement, poster: string) {
  if (image.hasAttribute('src')) return;
  // Native lazy loading can fetch images more than a viewport below the fold.
  const load = () => {
    if (image.hasAttribute('src')) return;
    if (sizes[poster]) {
      image.sizes = '(max-width: 480px) calc(100vw - 32px), 360px';
      image.srcset = import.meta.env.BASE_URL + sizes[poster] + ' 320w, ' + import.meta.env.BASE_URL + poster + ' 480w';
    }
    image.src = import.meta.env.BASE_URL + poster;
  };
  if (typeof IntersectionObserver === 'undefined') load();
  else {
    observer ??= new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const target = entry.target as HTMLImageElement;
        if (!entry.isIntersecting && target.isConnected) continue;
        if (target.isConnected) pending.get(target)?.();
        pending.delete(target);
        observer?.unobserve(target);
      }
    }, { rootMargin: '0px' });
    pending.set(image, load);
    observer.observe(image);
  }
}
