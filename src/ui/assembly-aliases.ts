export const assemblyAliases = new Map([
  ['asl-fingerspelling-wild', 'asl-fingerspelling-flow'],
]);

export function canonicalAssemblyId(id: string) {
  return assemblyAliases.get(id) ?? id;
}
