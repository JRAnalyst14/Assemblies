declare module 'virtual:lesson-listing' {
  export const lessons: (import('./catalogue-data').IndexedLesson & { file: string })[];
  export const starter: import('./catalogue-data').PreviewAssembly | null;
}
declare module 'virtual:lesson-previews' {
  const previews: import('./catalogue-data').PreviewAssembly[];
  export default previews;
}
