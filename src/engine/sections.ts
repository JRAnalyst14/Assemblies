import catalog from '../../content/sections.json' with { type: 'json' };

export const sections = catalog;
const byId = new Map(sections.map((section) => [section.id, section]));

export function findSection(id: string) {
  return byId.get(id);
}
