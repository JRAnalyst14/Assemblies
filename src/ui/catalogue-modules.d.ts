declare module 'virtual:lesson-listing' {
  export const lessons: (import('./catalogue-data').PosterLesson & { file: string })[];
  export const starter: import('./catalogue-data').PreviewAssembly | null;
  export const sectionPosters: Partial<Record<string, string>>;
  export const seriesPosters: Partial<Record<string, string>>;
}
declare module 'virtual:lesson-previews' {
  const previews: import('./catalogue-data').PreviewAssembly[];
  export default previews;
}

declare module 'virtual:poster-sizes' {
  const sizes: Readonly<Record<string, string>>;
  export default sizes;
}
