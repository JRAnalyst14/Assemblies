import { artworkId } from '../engine/artwork';

const artworkModules = import.meta.glob<string>('../../content/artwork/*.json', {
  import: 'default', query: '?raw',
});
const byId = new Map(Object.entries(artworkModules)
  .map(([path, load]) => [artworkId(path.split('/').at(-1)!), load]));

export async function loadLessonArtwork(reference: string) {
  const file = await byId.get(artworkId(reference))?.();
  return file === undefined ? undefined : JSON.parse(file) as unknown;
}
