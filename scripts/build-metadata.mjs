import { aboutReady, sitePageMarkup, sitePages } from '../src/ui/site-pages.ts';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { firstPaint } from './first-paint.mjs';
import { hashedAsset } from './build-images.mjs';
import { routeMetadata, routeUrl } from '../src/ui/metadata.ts';

const dist = resolve(process.argv[2] ?? 'dist');
const base = new URL(process.env.VITE_SHARE_PAGE_URL ?? 'https://jranalyst14.github.io/Assemblies/');
if (process.env.ASSEMBLIES_BASE_PATH) base.pathname = process.env.ASSEMBLIES_BASE_PATH;
if (!base.pathname.endsWith('/')) base.pathname += '/';
const content = 'content/assemblies';
const assemblies = await Promise.all((await readdir(content)).filter((path) => path.endsWith('.json'))
  .map(async (path) => JSON.parse(await readFile(join(content, path), 'utf8'))));
const routes = routeMetadata(assemblies);
if (!aboutReady) console.warn('About is unpublished until content/about.json is complete.');
let shell = await readFile(join(dist, 'index.html'), 'utf8');
const tokens = await readFile('src/ui/design-tokens.css', 'utf8');
const color = (name) => tokens.match(new RegExp('--' + name + ':\\s*(#[\\da-f]{6})', 'i'))?.[1];
const paper = color('paper');
const paper2 = color('paper-2');
const ink = color('ink');
const escape = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function metadata(route) {
  if (route.id === 'profile') return '<title>' + escape(route.title) + '</title>' +
    '<meta name="description" content="' + escape(route.description) + '">' +
    '<meta name="robots" content="noindex"><meta name="assemblies:site-url" content="' + escape(base.href) + '">';

  const image = new URL(socialImages[route.image], base).href;
  const canonical = routeUrl(base, route.id).href;
  const social = { title: route.title, description: route.description, image, 'image:alt': route.title };
  return '<title>' + escape(route.title) + '</title>\n' +
    '<link rel="canonical" href="' + escape(canonical) + '">\n' +
    '<meta name="assemblies:site-url" content="' + escape(base.href) + '">\n' +
    '<meta name="description" content="' + escape(route.description) + '">\n' +
    '<meta property="og:type" content="website"><meta property="og:url" content="' + escape(canonical) + '">\n' +
    '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    Object.entries(social).flatMap(([key, value]) => [
      '<meta property="og:' + key + '" content="' + escape(value) + '">',
      '<meta name="twitter:' + key + '" content="' + escape(value) + '">',
    ]).join('\n');
}

function ogImage(route) {
  const words = route.title.replace(/ · Assemblies$/, '').split(' ');
  const lines = [];
  for (const word of words) {
    if (!lines.length || (lines.at(-1).length + word.length > 25 && lines.length < 3)) lines.push(word);
    else lines[lines.length - 1] += ' ' + word;
  }
  const size = Math.min(72, Math.floor(970 / (Math.max(...lines.map((line) => line.length)) * .68)));
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">' +
    '<rect width="1200" height="630" fill="' + paper + '"/>' +
    '<rect x="92" y="93" width="1030" height="456" rx="28" fill="' + route.accent + '"/>' +
    '<rect x="78" y="78" width="1030" height="456" rx="28" fill="' + paper2 + '" stroke="' + ink + '" stroke-width="4"/>' +
    '<text x="130" y="175" fill="' + ink + '" font-family="sans-serif" font-weight="bold" font-size="32">Assemblies</text>' +
    '<path d="M130 207h112" stroke="' + route.accent + '" stroke-width="8"/>' +
    lines.map((line, i) => '<text x="130" y="' + (300 + i * (size + 8)) + '" fill="' + ink +
      '" font-family="sans-serif" font-weight="bold" font-size="' + size + '">' + escape(line) + '</text>').join('') + '</svg>';
}

async function emit(name, extension, bytes) {
  const path = hashedAsset(name, extension, bytes);
  await writeFile(join(dist, path), bytes);
  return path;
}

const socialImages = Object.fromEntries(await Promise.all([...routes.values()].filter(({ id }) => id !== 'profile').map(async (route) => [
  route.image, await emit('og-' + route.image, 'png', new Resvg(ogImage(route)).render().asPng()),
])));
const icon = await readFile(join(dist, 'favicon.svg'), 'utf8');
const icons = Object.fromEntries(await Promise.all([['favicon-32', 32], ['apple-touch-icon', 180],
  ['icon-192', 192], ['icon-512', 512]].map(async ([name, size]) => [name,
  await emit(name, 'png', new Resvg(icon, { fitTo: { mode: 'width', value: size } }).render().asPng()),
])));
icons.favicon = await emit('favicon', 'svg', icon);
const manifest = await emit('manifest', 'webmanifest', JSON.stringify({
  name: 'Assemblies', short_name: 'Assemblies', start_url: '../', scope: '../', display: 'standalone',
  theme_color: paper, background_color: paper,
  icons: [192, 512].map((size) => ({ src: icons['icon-' + size].split('/').at(-1),
    sizes: size + 'x' + size, type: 'image/png' })),
}));
for (const [name, path] of Object.entries({
  'favicon.svg': icons.favicon, 'favicon-32.png': icons['favicon-32'],
  'apple-touch-icon.png': icons['apple-touch-icon'], 'manifest.webmanifest': manifest,
})) {
  shell = shell.replace('./' + name, './' + path);
}
const json = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');
const readManifest = (name) => readFile(join(dist, '.vite', name), 'utf8').then(JSON.parse);
const paint = firstPaint(assemblies, await readManifest('posters.json'), escape, json);
const fonts = (await readdir(join(dist, 'assets'))).filter((file) => /^manrope-latin-(400|700)-normal-.*\.woff2$/.test(file));
const fontPreloads = fonts.map((font) => '<link rel="preload" href="./assets/' + font +
  '" as="font" type="font/woff2" crossorigin fetchpriority="low">').join('');
// The shell CSS is small once compressed. Inline it so the route bootstrap can
// paint without waiting for a separate render-blocking transfer.
const stylesheet = shell.match(/<link rel="stylesheet"[^>]* href="\.\/(assets\/[^"]+\.css)">/);
if (!stylesheet) throw new Error('Built shell stylesheet is missing');
const css = await readFile(join(dist, stylesheet[1]), 'utf8');
shell = shell.replace(stylesheet[0], () => '<style>' + css.replace(/url\((["']?)\.\//g, 'url($1./assets/') + '</style>');
shell = shell.replace('<script type="module" crossorigin ', '<script type="module" crossorigin fetchpriority="low" ');
shell = shell.replace('<!-- about-link -->', aboutReady ? '<a href="./about/" data-about>About</a>' : '');
shell = paint.prepare(shell).replace('<!-- first-paint -->', () => paint.script);
const socialIndex = '<script type="application/json" id="social-images">' + json(socialImages) + '</script>';
await Promise.all([...routes.values()].map(async (route) => {
  const folder = join(dist, route.id);
  await mkdir(folder, { recursive: true });
  let html = paint.forRoute(shell, route.id).replace(/<!-- route-metadata -->[\s\S]*?<!-- \/route-metadata -->/, () => metadata(route) + socialIndex + fontPreloads + paint.catalogue);
  if (Object.hasOwn(sitePages, route.id) || route.id === 'profile') {
    html = html.replace('<main id="main-content"', '<main data-route="info" id="main-content"');
  }
  if (Object.hasOwn(sitePages, route.id)) html = html.replace('<section id="site-page" class="site-page" hidden></section>',
    () => '<section id="site-page" class="site-page" data-page="' + route.id + '">' + sitePageMarkup(route.id) + '</section>');
  if (route.id === 'profile') html = html.replace('id="profile-page" class="site-page" hidden', 'id="profile-page" class="site-page"');
  if (route.id) {
    const enter = 'const root = new URL("../", location.href); root.search = location.search;' +
      'document.querySelector("base").href = root.href;' +
      'root.hash = location.hash || ' + json(route.id) + '; history.replaceState(history.state, "", root);';
    html = html.replace('<title>', '<base href="../"><script>' + enter + '</script><title>');
  }
  await writeFile(join(folder, 'index.html'), html);
}));
const missingHtml = shell
  .replace('<html lang="en">', '<html lang="en" data-not-found>')
  .replace('<main id="main-content"', '<main data-route="info" id="main-content"')
  .replace(/<!-- route-metadata -->[\s\S]*?<!-- \/route-metadata -->/, () =>
    '<base href="' + escape(base.pathname) + '"><meta name="robots" content="noindex">' +
    '<title>Page not found · Assemblies</title><meta name="description" content="Find another Assemblies lesson.">' +
    socialIndex + fontPreloads + paint.catalogue)
  .replace('id="not-found-page" class="site-page" hidden', 'id="not-found-page" class="site-page"');
await writeFile(join(dist, '404.html'), missingHtml);
await writeFile(join(dist, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  [...routes.keys()].filter((id) => id !== 'profile').map((id) => '<url><loc>' + escape(routeUrl(base, id).href) + '</loc></url>').join('') + '</urlset>\n');
await writeFile(join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: ' + new URL('sitemap.xml', base) + '\n');
if (routes.has('fitness')) {
  const legacy = join(dist, 'move');
  await mkdir(legacy, { recursive: true });
  await writeFile(join(legacy, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8">' +
    '<title>Fitness · Assemblies</title><meta name="robots" content="noindex">' +
    '<link rel="canonical" href="' + escape(routeUrl(base, 'fitness').href) + '">' +
    '<script>const target = new URL("../fitness/", location.href); target.search = location.search;' +
    'target.hash = location.hash; location.replace(target);</script><a href="../fitness/">Fitness</a></html>');
}
// Development originals are copied by Vite and replaced by hashed production assets.
await Promise.all(['posters', 'favicon.svg', 'og-image.png'].map((path) =>
  rm(join(dist, path), { recursive: true, force: true })));

const roots = [...new Set(['/', base.pathname])];
const cacheRules = roots.flatMap((root) => [
  [root + 'assets/*', 'public, max-age=31536000, immutable'],
  ...['', '*.html', '*/index.html', 'sitemap.xml', 'robots.txt', ...[...routes.keys()].filter(Boolean).map((id) => id + '/')]
    .map((path) => [root + path, 'no-cache']),
]);
await writeFile(join(dist, '_headers'), cacheRules.map(([path, value]) => path + '\n  Cache-Control: ' + value).join('\n\n') + '\n');
await rm(join(dist, '.vite'), { recursive: true, force: true });
