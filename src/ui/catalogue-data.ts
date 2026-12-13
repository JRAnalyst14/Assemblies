import type { Assembly, Part, Slot, Variant } from '../engine/snap.ts';

export type LessonListing = Pick<Assembly,
  'id' | 'title' | 'section' | 'summary' | 'level' | 'minutes' | 'order' | 'featured' | 'series' |
  'accent' | 'layout' | 'language' | 'nextLesson' | 'relatedLesson' | 'timelineStyle' | 'handshapeLanguage'>;

export type IndexedLesson = LessonListing & { partCount: number; stepCount: number };
export type PosterLesson = IndexedLesson & { poster: string };

export type PreviewAssembly = LessonListing & Pick<Assembly,
  'canvas' | 'artworkRef' | 'dataPicture' | 'silhouette' | 'silhouetteDetails' | 'links' | 'finale' | 'diagram'> & {
  parts: Pick<Part, 'id' | 'label' | 'color' | 'icon'>[];
  slots: Pick<Slot, 'id' | 'accepts' | 'x' | 'y' | 'order' | 'label' | 'reveal'>[];
  variants?: Pick<Variant, 'show'>[];
  exploded?: {
    outline: string;
    machineCycle?: { kind: NonNullable<NonNullable<Assembly['exploded']>['machineCycle']>['kind'] };
    parts: Record<string, Pick<NonNullable<Assembly['exploded']>['parts'][string], 'assembled' | 'shape'>>;
  };
};

export function lessonListing({ id, title, section, summary, level, minutes, order, featured, series,
  accent, layout, language, nextLesson, relatedLesson, timelineStyle, handshapeLanguage, slots }: Assembly): IndexedLesson {
  return { id, title, section, summary, level, minutes, order, featured, series,
    accent, layout, language, nextLesson, relatedLesson, timelineStyle, handshapeLanguage,
    partCount: slots.length, stepCount: new Set(slots.map((slot) => slot.order)).size };
}

export function lessonPreview(lesson: Assembly): PreviewAssembly {
  const { canvas, artworkRef, dataPicture, silhouette, silhouetteDetails, links, finale, diagram, exploded } = lesson;
  return {
    ...lessonListing(lesson), canvas, artworkRef, dataPicture, silhouette, silhouetteDetails, links, finale, diagram,
    parts: lesson.parts.map(({ id, label, color, icon }) => ({ id, label, color, icon })),
    slots: lesson.slots.map(({ id, accepts, x, y, order, label, reveal }) => ({ id, accepts, x, y, order, label, reveal })),
    variants: lesson.variants?.map(({ show }) => ({ show })),
    exploded: exploded ? {
      outline: exploded.outline,
      machineCycle: exploded.machineCycle && { kind: exploded.machineCycle.kind },
      parts: Object.fromEntries(Object.entries(exploded.parts).map(([id, { assembled, shape }]) => [id, { assembled, shape }])),
    } : undefined,
  };
}
