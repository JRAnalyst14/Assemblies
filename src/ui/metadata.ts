import { sitePages } from './site-pages.ts';
import type { LessonListing } from './catalogue-data.ts';
import { sections } from '../engine/sections.ts';

export const homeDescription = 'Step-by-step tutorials you build with your hands.';

interface RouteMetadata {
  id: string;
  title: string;
  description: string;
  image: string;
  accent: string;
}

export function routeMetadata(assemblies: readonly LessonListing[]) {
  const routes = new Map<string, RouteMetadata>([
    ['', { id: '', title: 'Assemblies', description: homeDescription, image: 'home', accent: '#AD4938' }],
    ['profile', { id: 'profile', title: 'Profile · Assemblies', description: 'Manage your local profile and lesson progress.', image: 'profile', accent: '#403586' }],
    ['all', { id: 'all', title: 'All assemblies · Assemblies',
      description: 'Browse every hands-on lesson in Assemblies, grouped by section.', image: 'all', accent: '#403586' }],
  ]);
  for (const [id, page] of Object.entries(sitePages)) {
    routes.set(id, { id, title: page.title + ' · Assemblies', description: page.description, image: id, accent: '#403586' });
  }
  for (const section of sections) {
    if (!assemblies.some(({ section: id }) => id === section.id)) continue;
    routes.set(section.id, { ...section, title: section.title + ' · Assemblies', image: section.id });
  }
  for (const { series, id, title, summary, accent } of assemblies) {
    if (series && (!routes.has(series.id) || series.description)) {
      routes.set(series.id, { id: series.id, title: series.title + ' · Assemblies', accent, image: series.id,
        description: series.description ?? 'Explore the lessons in ' + series.title + '.' });
    }
    routes.set(id, { id, title: title + ' · Assemblies', image: id, accent,
      description: summary ?? 'Build ' + title + ' in a step-by-step lesson.' });
  }
  return routes;
}

export function routeUrl(base: URL, id: string) {
  return new URL(id ? encodeURIComponent(id) + '/' : './', base);
}

export function routeImage(base: URL, image: string) {
  return new URL('og/' + encodeURIComponent(image) + '.png', base);
}

export function applyMetadata(route: RouteMetadata, base: URL, images: Readonly<Record<string, string>>) {
  document.title = route.title;
  const url = routeUrl(base, route.id).href;
  const image = images[route.image] ? new URL(images[route.image], base).href : routeImage(base, route.image).href;
  document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.setAttribute('href', url);
  for (const [key, value] of Object.entries({
    description: route.description, 'og:title': route.title, 'og:description': route.description,
    'og:url': url, 'og:image': image, 'og:image:alt': route.title,
    'twitter:title': route.title, 'twitter:description': route.description,
    'twitter:image': image, 'twitter:image:alt': route.title,
  })) {
    document.querySelector('meta[name="' + key + '"], meta[property="' + key + '"]')?.setAttribute('content', value);
  }
}
