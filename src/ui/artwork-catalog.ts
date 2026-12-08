import { artworkId } from '../engine/artwork';

export const artworks = new Map(Object.entries(import.meta.glob<unknown>('../../content/artwork/*.json', {
  eager: true, import: 'default',
})).map(([path, value]) => [artworkId(path.split('/').at(-1)!), value]));
