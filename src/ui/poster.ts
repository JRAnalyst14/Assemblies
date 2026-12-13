export function posterImage(poster: string) {
  const image = document.createElement('img');
  image.className = 'card-poster';
  image.alt = '';
  image.width = 480;
  image.height = 260;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.src = import.meta.env.BASE_URL + poster;
  return image;
}
