import { expect, it } from 'vitest';
import type { Assembly } from '../engine/snap';
import { sitePages } from './site-pages';
import { routeImage, routeMetadata, routeUrl } from './metadata';

const content = import.meta.glob<Assembly>('../../content/assemblies/*.json', { eager: true, import: 'default' });
const base = new URL('https://example.com/Assemblies/');

it('includes each built route and gives it a unique title, description and social card', () => {
  const lessons = Object.values(content);
  const expected = new Set(['', 'all', 'profile', ...Object.keys(sitePages), ...lessons.flatMap(({ id, section, series }) =>
    series ? [id, section, series.id] : [id, section])]);
  const routes = routeMetadata(lessons);
  expect(new Set(routes.keys())).toEqual(expected);
  const entries = [...routes.values()];
  expect(new Set(entries.map(({ title }) => title)).size).toBe(expected.size);
  expect(new Set(entries.map(({ description }) => description)).size).toBe(expected.size);
  expect(new Set(entries.map(({ image }) => routeImage(base, image).href)).size).toBe(expected.size);
  expect(entries.every(({ id }) => routeUrl(base, id).pathname.startsWith('/Assemblies/'))).toBe(true);
});
