import type { ChapterVisibility, WorkPublicationType } from '../../../types';
import {
  MangaChapterType,
  MangaRecoverableDraft,
  availableChapterTypes,
} from './mangaEditorTypes';

const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

export function loadStoredMangaDraft(
  draftKey: string,
  publicationType?: WorkPublicationType
): MangaRecoverableDraft | null {
  try {
    const stored = localStorage.getItem(draftKey);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object') return null;

    const savedTime = new Date(parsed.savedAt).getTime();
    const now = Date.now();
    const isRecent = !isNaN(savedTime) && savedTime <= now && now - savedTime < DRAFT_TTL_MS;
    if (!isRecent || typeof parsed.chapterTitle !== 'string') return null;

    const allowed = availableChapterTypes(publicationType);
    const type: MangaChapterType =
      publicationType === 'ONE_SHOT'
        ? 'ONESHOT_CHAPTER'
        : allowed.includes(parsed.chapterType as MangaChapterType)
          ? (parsed.chapterType as MangaChapterType)
          : 'REGULAR';

    return {
      chapterTitle: parsed.chapterTitle,
      releaseDate: typeof parsed.releaseDate === 'string' ? parsed.releaseDate : '',
      chapterType: type,
      visibility: parsed.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLISHED',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveStoredMangaDraft(
  draftKey: string,
  payload: {
    chapterTitle: string;
    releaseDate: string;
    chapterType: MangaChapterType;
    visibility: ChapterVisibility;
  }
): Date | null {
  try {
    const record: MangaRecoverableDraft = {
      ...payload,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(draftKey, JSON.stringify(record));
    return new Date();
  } catch {
    return null;
  }
}

export function clearStoredMangaDraft(draftKey: string): void {
  try {
    localStorage.removeItem(draftKey);
  } catch {
    // ignore
  }
}
