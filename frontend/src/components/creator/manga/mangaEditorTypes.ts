import type { ChapterVisibility, WorkPublicationType } from '../../../types';

export type MangaChapterType =
  | 'REGULAR'
  | 'SPECIAL'
  | 'PROLOGUE'
  | 'DEBUT'
  | 'ONESHOT_CHAPTER';

export const MANGA_PAGE_LIMITS: Record<MangaChapterType, { min: number; max: number }> = {
  REGULAR:         { min: 14, max: 45 },
  DEBUT:           { min: 20, max: 70 },
  SPECIAL:         { min: 8,  max: 60 },
  PROLOGUE:        { min: 1,  max: 30 },
  ONESHOT_CHAPTER: { min: 50, max: 250 },
};

export function availableChapterTypes(publicationType?: WorkPublicationType): MangaChapterType[] {
  if (publicationType === 'ONE_SHOT') return ['ONESHOT_CHAPTER'];
  return ['REGULAR', 'DEBUT', 'SPECIAL', 'PROLOGUE'];
}

export function naturalSort(files: File[]): File[] {
  return [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  );
}

const DEFAULT_MAX_PAGE_FILE_SIZE_MB = 15;

function resolveMaxPageFileSizeBytes(): number {
  const configuredMegabytes = Number(import.meta.env.VITE_STORAGE_MAX_FILE_SIZE_MB);
  const megabytes =
    Number.isFinite(configuredMegabytes) && configuredMegabytes > 0
      ? configuredMegabytes
      : DEFAULT_MAX_PAGE_FILE_SIZE_MB;
  return megabytes * 1024 * 1024;
}

export const MAX_PAGE_FILE_SIZE_BYTES = resolveMaxPageFileSizeBytes();

export interface MangaRecoverableDraft {
  chapterTitle: string;
  releaseDate: string;
  chapterType: MangaChapterType;
  visibility?: ChapterVisibility;
  savedAt: string;
}

export interface PageItem {
  key: string;
  /** Arquivo novo (ainda não enviado). Ausente em página já publicada. */
  file?: File;
  /** URL definitiva da página (no modo de edição, a página já está no storage). */
  url?: string;
  previewUrl: string;
}

export interface ChecklistItem {
  id: number;
  label: string;
  ok: boolean;
}

export const MANGA_WIZARD_STEPS = [
  { id: 1, label: 'Upload' },
  { id: 2, label: 'Organizar páginas' },
  { id: 3, label: 'Capa do capítulo' },
  { id: 4, label: 'Revisar' },
  { id: 5, label: 'Publicar' },
] as const;
