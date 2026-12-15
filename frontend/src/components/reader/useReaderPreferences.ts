import { useState } from 'react';
import type { MangaFitMode, MangaReadingDirection, ProseSettings, ReadingMode } from './readerTypes';
import { loadProseSettings, saveProseSettings } from './proseSettingsStorage';
import {
  loadMangaDirection,
  loadMangaFitMode,
  saveMangaDirection,
  saveMangaFitMode,
} from './mangaReaderSettingsStorage';

export function useReaderPreferences() {
  const [readingMode, setReadingMode] = useState<ReadingMode>(() => {
    try {
      return window.localStorage.getItem('mn-reader-mode') === 'vertical' ? 'vertical' : 'paginated';
    } catch {
      return 'paginated';
    }
  });

  const [mangaDirection, setMangaDirection] = useState<MangaReadingDirection>(loadMangaDirection);

  const [mangaFitMode, setMangaFitMode] = useState<MangaFitMode>(loadMangaFitMode);

  const [proseSettings, setProseSettings] = useState<ProseSettings>(loadProseSettings);

  const updateProseSettings = (patch: Partial<ProseSettings>) => {
    setProseSettings((cur) => {
      const next = { ...cur, ...patch };
      saveProseSettings(next);
      return next;
    });
  };

  const changeReadingMode = (mode: ReadingMode) => {
    setReadingMode(mode);
    try {
      window.localStorage.setItem('mn-reader-mode', mode);
    } catch {}
    window.scrollTo({ top: 0 });
  };

  const changeMangaDirection = (direction: MangaReadingDirection) => {
    setMangaDirection(direction);
    saveMangaDirection(direction);
  };

  const changeMangaFitMode = (fit: MangaFitMode) => {
    setMangaFitMode(fit);
    saveMangaFitMode(fit);
  };

  return {
    readingMode,
    changeReadingMode,
    mangaDirection,
    changeMangaDirection,
    mangaFitMode,
    changeMangaFitMode,
    proseSettings,
    updateProseSettings,
  };
}
