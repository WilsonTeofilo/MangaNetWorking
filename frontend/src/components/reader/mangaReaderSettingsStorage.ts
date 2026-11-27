import { MangaFitMode, MangaReadingDirection, MangaSpreadMode } from './readerTypes';

export const DIRECTION_STORAGE_KEY = 'mn:manga-direction';
export const FIT_STORAGE_KEY = 'mn:manga-fit';
export const SPREAD_STORAGE_KEY = 'mn:manga-spread';

export function loadMangaDirection(): MangaReadingDirection {
  try {
    return window.localStorage.getItem(DIRECTION_STORAGE_KEY) === 'ltr' ? 'ltr' : 'rtl';
  } catch {
    return 'rtl';
  }
}

export function saveMangaDirection(direction: MangaReadingDirection): void {
  try {
    window.localStorage.setItem(DIRECTION_STORAGE_KEY, direction);
  } catch {
    // ignore storage errors
  }
}

export function loadMangaFitMode(): MangaFitMode {
  try {
    const saved = window.localStorage.getItem(FIT_STORAGE_KEY);
    if (saved === 'fit-width' || saved === 'original') return saved;
    return 'fit-height';
  } catch {
    return 'fit-height';
  }
}

export function saveMangaFitMode(fit: MangaFitMode): void {
  try {
    window.localStorage.setItem(FIT_STORAGE_KEY, fit);
  } catch {
    // ignore storage errors
  }
}

export function loadMangaSpreadMode(): MangaSpreadMode {
  try {
    return window.localStorage.getItem(SPREAD_STORAGE_KEY) === 'double' ? 'double' : 'single';
  } catch {
    return 'single';
  }
}

export function saveMangaSpreadMode(spread: MangaSpreadMode): void {
  try {
    window.localStorage.setItem(SPREAD_STORAGE_KEY, spread);
  } catch {
    // ignore storage errors
  }
}
